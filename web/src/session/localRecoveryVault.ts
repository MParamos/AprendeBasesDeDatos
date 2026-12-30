/**
 * Encrypted temporary local recovery vault stored in IndexedDB.
 *
 * Uses Web Crypto PBKDF2-SHA256 (120,000 iterations) to derive a non-extractable
 * AES-GCM 256-bit key from the student's normalized identity (first name, last
 * name, optional group) plus their unique one-time 6-digit PIN. Only minimal
 * non-PII metadata (uppercase initials, whether group was set, timestamp, salt)
 * is stored unencrypted so the recovery screen can prompt safely without
 * auto-resuming or exposing previous students' data on shared classroom PCs.
 */

import {
  buildIdentityPassphrase,
  buildStudentInitials,
  verifySessionPin,
} from "../domain/sessionPin";
import type {
  AttemptMode,
  LevelId,
  LevelProgressState,
  ResumedSessionSpan,
  SessionPinAuth,
  SessionTelemetry,
  SqlPasteMeta,
  StudentProfile,
  SupportedLang,
  WorldId,
} from "../domain/types";

export const RECOVERY_DB_NAME = "aprende_bd_recovery_v1";
export const RECOVERY_STORE_NAME = "vault";
export const RECOVERY_RECORD_KEY = "active_session";
export const RECOVERY_TTL_MS = 90 * 60 * 1000;
const PBKDF2_ITERATIONS = 120_000;
const BASE64_CHUNK_SIZE = 0x8000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface RecoveryVaultSessionKey {
  readonly cryptoKey: CryptoKey;
  readonly kdfSaltHex: string;
}

export interface RecoveryVaultMetadata {
  readonly version: 1;
  readonly initials: string;
  readonly hasGroup: boolean;
  readonly savedAtMs: number;
  readonly savedDateKey: string;
  readonly kdfSaltHex: string;
}

export interface EncryptedVaultRecord {
  readonly meta: RecoveryVaultMetadata;
  readonly ivHex: string;
  readonly ciphertextBase64: string;
}

export interface SerializedWorld1Draft {
  readonly levelId: LevelId;
  readonly startedAtMs: number;
  readonly stepper: {
    readonly currentStepIdx: number;
    readonly visitedStepIds: readonly string[];
    readonly guideCompleted: boolean;
    readonly locatorResult: { readonly mode: "raw" | "indexed"; readonly checks: number } | null;
    readonly syncedField: "player" | "score" | "team";
    readonly n07Tab: "anatomy" | "btree" | "crud";
    readonly btreeTargetId: number;
    readonly scanChecks: number | null;
    readonly btreeChecks: number | null;
  };
  readonly taskStates: Readonly<
    Record<string, { readonly selectedOptionId: string | null; readonly hintShown: boolean }>
  >;
  readonly selectedAnomalyCells: readonly string[];
  readonly practiceOrder: readonly string[];
  readonly bonusOrder: readonly string[];
  readonly optionOrderByTask: Readonly<Record<string, readonly string[]>>;
  readonly attemptIndex: number;
  readonly hintsUsed: number;
}

export interface SerializedSqlReplayCommand {
  readonly sql: string;
  readonly ts: string;
  readonly pasteMeta?: SqlPasteMeta;
}

export interface SerializedSqlInProgress {
  readonly levelId: LevelId;
  readonly startedAtMs: number;
  readonly draftSql: string;
  readonly effectiveMode: AttemptMode;
  readonly replayUndoGroups: readonly (readonly SerializedSqlReplayCommand[])[];
  readonly hintsUsed: number;
  readonly revealedHintsCount: number;
  readonly typedSqlChars: number;
  readonly externalPasteEvents: number;
  readonly externalPasteChars: number;
  readonly internalPasteEvents: number;
  readonly internalCopiedTexts: readonly string[];
  readonly introStepIdx: number;
  readonly introExpanded: boolean;
}

export interface LocalRecoveryPayload {
  readonly version: 1;
  readonly savedAtIso: string;
  readonly session: {
    readonly student: StudentProfile;
    readonly pinAuth: SessionPinAuth;
    readonly lang: SupportedLang;
    readonly sessionStartedAtIso: string;
    readonly resumedSessions: readonly ResumedSessionSpan[];
    readonly currentWorldId: WorldId;
    readonly currentLevelId: LevelId;
    readonly selectedMapWorldId: WorldId;
    readonly selectedWorlds: readonly WorldId[];
    readonly activeAttemptMode: AttemptMode;
    readonly levels: Readonly<Record<LevelId, LevelProgressState>>;
    readonly telemetry: SessionTelemetry;
    readonly audioMuted: boolean;
  };
  readonly snapshotsBase64: Readonly<Record<string, string>>;
  readonly draftSqlByLevel: Readonly<Record<string, string>>;
  readonly activeWorld1: SerializedWorld1Draft | null;
  readonly activeSql: SerializedSqlInProgress | null;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    throw new Error("Invalid hex encoding.");
  }
  const buffer = new ArrayBuffer(hex.length / 2);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function generateRandomHex(byteLength: number): string {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK_SIZE) {
    const slice = bytes.subarray(i, i + BASE64_CHUNK_SIZE);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(""));
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Returns local calendar date key `YYYY-MM-DD` so temporary classroom
 * recovery records expire automatically at the turn of the day.
 */
export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isRecoveryMetadataExpired(
  meta: RecoveryVaultMetadata,
  nowMs: number = Date.now(),
): boolean {
  if (meta.version !== 1) return true;
  if (typeof meta.savedAtMs !== "number" || !Number.isFinite(meta.savedAtMs)) return true;
  if (nowMs - meta.savedAtMs > RECOVERY_TTL_MS) return true;
  if (nowMs + 5 * 60 * 1000 < meta.savedAtMs) return true;
  if (meta.savedDateKey !== getLocalDateKey(nowMs)) return true;
  return false;
}

/**
 * Derives a non-extractable AES-GCM 256-bit key from student identity + PIN.
 */
export async function deriveRecoveryKey(
  student: StudentProfile,
  rawPin: string,
  existingKdfSaltHex?: string,
): Promise<RecoveryVaultSessionKey> {
  const kdfSaltHex = existingKdfSaltHex ?? generateRandomHex(16);
  const saltBytes = hexToBytes(kdfSaltHex);
  const passphraseBytes = encoder.encode(buildIdentityPassphrase(student, rawPin));

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    passphraseBytes,
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  const cryptoKey = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );

  return { cryptoKey, kdfSaltHex };
}

/**
 * Encrypts a recovery payload with a fresh 96-bit random IV per write.
 */
export async function encryptRecoveryPayload(
  payload: LocalRecoveryPayload,
  vaultKey: RecoveryVaultSessionKey,
  nowMs: number = Date.now(),
): Promise<EncryptedVaultRecord> {
  const ivBytes = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(ivBytes);
  const plaintextBytes = encoder.encode(JSON.stringify(payload));
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: ivBytes },
    vaultKey.cryptoKey,
    plaintextBytes,
  );

  const meta: RecoveryVaultMetadata = {
    version: 1,
    initials: buildStudentInitials(payload.session.student),
    hasGroup: payload.session.student.group.trim().length > 0,
    savedAtMs: nowMs,
    savedDateKey: getLocalDateKey(nowMs),
    kdfSaltHex: vaultKey.kdfSaltHex,
  };

  return {
    meta,
    ivHex: bytesToHex(ivBytes),
    ciphertextBase64: uint8ArrayToBase64(new Uint8Array(encryptedBuffer)),
  };
}

/**
 * Decrypts and authenticates an encrypted vault record using student identity + PIN.
 * Throws if identity fields, PIN, or ciphertext do not match.
 */
export async function decryptRecoveryPayload(
  record: EncryptedVaultRecord,
  student: StudentProfile,
  rawPin: string,
): Promise<{ readonly payload: LocalRecoveryPayload; readonly vaultKey: RecoveryVaultSessionKey }> {
  const vaultKey = await deriveRecoveryKey(student, rawPin, record.meta.kdfSaltHex);
  const ivBytes = hexToBytes(record.ivHex);
  const rawCipher = base64ToUint8Array(record.ciphertextBase64);
  const cipherBuffer = new ArrayBuffer(rawCipher.byteLength);
  new Uint8Array(cipherBuffer).set(rawCipher);

  const plaintextBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: ivBytes },
    vaultKey.cryptoKey,
    cipherBuffer,
  );

  const parsed = JSON.parse(decoder.decode(plaintextBuffer)) as LocalRecoveryPayload;
  if (!parsed || parsed.version !== 1 || !parsed.session?.student || !parsed.session?.pinAuth) {
    throw new Error("Invalid recovery payload structure.");
  }
  if (!verifySessionPin(parsed.session.student, rawPin, parsed.session.pinAuth)) {
    throw new Error("PIN mismatch inside decrypted recovery payload.");
  }
  return { payload: parsed, vaultKey };
}

function openVaultDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(RECOVERY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(RECOVERY_STORE_NAME)) {
          db.createObjectStore(RECOVERY_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readRawRecord(): Promise<EncryptedVaultRecord | null> {
  const db = await openVaultDb();
  if (!db) return null;
  try {
    return await new Promise<EncryptedVaultRecord | null>((resolve) => {
      try {
        const tx = db.transaction(RECOVERY_STORE_NAME, "readonly");
        const store = tx.objectStore(RECOVERY_STORE_NAME);
        const req = store.get(RECOVERY_RECORD_KEY);
        req.onsuccess = () => {
          const val = req.result as EncryptedVaultRecord | undefined;
          if (!val || !val.meta || typeof val.ivHex !== "string" || typeof val.ciphertextBase64 !== "string") {
            resolve(null);
            return;
          }
          resolve(val);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  } finally {
    db.close();
  }
}

let vaultOpQueue: Promise<unknown> = Promise.resolve();

function enqueueVaultOp<T>(fn: () => Promise<T>): Promise<T> {
  const next = vaultOpQueue.then(fn, fn);
  vaultOpQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function clearLocalRecoveryVaultUnsafe(): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(RECOVERY_STORE_NAME, "readwrite");
        tx.objectStore(RECOVERY_STORE_NAME).delete(RECOVERY_RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  } finally {
    db.close();
  }
}

export function saveLocalRecoveryVault(
  payload: LocalRecoveryPayload,
  vaultKey: RecoveryVaultSessionKey,
): Promise<boolean> {
  return enqueueVaultOp(async () => {
    if (typeof indexedDB === "undefined" || typeof crypto?.subtle === "undefined") {
      return false;
    }
    try {
      const record = await encryptRecoveryPayload(payload, vaultKey);
      const db = await openVaultDb();
      if (!db) return false;
      try {
        return await new Promise<boolean>((resolve) => {
          try {
            const tx = db.transaction(RECOVERY_STORE_NAME, "readwrite");
            tx.objectStore(RECOVERY_STORE_NAME).put(record, RECOVERY_RECORD_KEY);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
            tx.onabort = () => resolve(false);
          } catch {
            resolve(false);
          }
        });
      } finally {
        db.close();
      }
    } catch {
      return false;
    }
  });
}

export function clearLocalRecoveryVault(): Promise<void> {
  return enqueueVaultOp(() => clearLocalRecoveryVaultUnsafe());
}

export function readRecoveryMetadata(
  nowMs: number = Date.now(),
): Promise<RecoveryVaultMetadata | null> {
  return enqueueVaultOp(async () => {
    const record = await readRawRecord();
    if (!record) return null;
    if (isRecoveryMetadataExpired(record.meta, nowMs)) {
      await clearLocalRecoveryVaultUnsafe();
      return null;
    }
    return record.meta;
  });
}

export function unlockLocalRecoveryVault(
  student: StudentProfile,
  rawPin: string,
  nowMs: number = Date.now(),
): Promise<{ readonly payload: LocalRecoveryPayload; readonly vaultKey: RecoveryVaultSessionKey } | null> {
  return enqueueVaultOp(async () => {
    const record = await readRawRecord();
    if (!record) return null;
    if (isRecoveryMetadataExpired(record.meta, nowMs)) {
      await clearLocalRecoveryVaultUnsafe();
      return null;
    }
    try {
      return await decryptRecoveryPayload(record, student, rawPin);
    } catch {
      return null;
    }
  });
}
