/**
 * Hardened `.zip` save/restore codec with streaming anti-zip-bomb caps,
 * null-prototype extraction maps, strict `estado.json` schema validation,
 * and deterministic Web Crypto SHA-256 tamper verification.
 */

import {
  Unzip,
  UnzipInflate,
  UnzipPassThrough,
  zipSync,
  type Zippable,
} from "fflate";
import {
  LEVELS,
  WORLDS,
  normalizeSelectedWorlds,
} from "../../../shared/curriculumManifest";
import { formatDeliveryReport, formatSqlHistoryLog } from "./reportFormatter";
import { buildSaveZipFilename } from "./studentIdentity";
import type {
  LevelAttemptRecord,
  LevelId,
  LevelProgressState,
  ParsedSaveZip,
  ResumedSessionSpan,
  SavedDbStateJson,
  SessionPinAuth,
  SessionTelemetry,
  StudentProfile,
  SupportedLang,
  WorldChainRef,
  WorldId,
} from "./types";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8");

export const MAX_SAVE_ZIP_BYTES = 16 * 1024 * 1024;
export const MAX_ZIP_ENTRIES = 1000;
export const MAX_ZIP_ENTRY_BYTES = 32 * 1024 * 1024;
export const MAX_ZIP_UNCOMPRESSED_BYTES = 64 * 1024 * 1024;
export const MAX_ROOT_REPORT_BYTES = 4 * 1024 * 1024;

export type SaveZipErrorCode =
  | "zip_err_too_large"
  | "zip_err_invalid_zip"
  | "zip_err_missing_state"
  | "zip_err_corrupt_state"
  | "zip_err_incompatible_format"
  | "zip_err_invalid_path"
  | "zip_err_missing_snapshot"
  | "zip_err_sha_mismatch";

export class SaveZipError extends Error {
  constructor(
    public readonly code: SaveZipErrorCode,
    defaultMessage: string,
    public readonly vars?: Record<string, string | number>,
  ) {
    super(defaultMessage);
    this.name = "SaveZipError";
  }
}

const VALID_WORLD_IDS = new Set<string>(WORLDS.map((w) => w.id));
const VALID_LEVEL_IDS = new Set<string>(LEVELS.map((l) => l.id));
const SHA256_HEX_RE = /^[a-f0-9]{64}$/;
const SNAPSHOT_NAME_RE = /^[A-Za-z0-9_-]+\.sqlite$/;
const ZIP_STATE_PATH = "partida/estado.json";
const ZIP_SQL_LOG_PATH = "partida/historial_sql.log";
const ZIP_SNAPSHOTS_PREFIX = "partida/snapshots/";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function concatChunks(chunks: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const totalLen = chunks.reduce((acc, c) => acc + c.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function sha256Hex(chunks: readonly Uint8Array[]): Promise<string> {
  const merged = concatChunks(chunks);
  const digest = await crypto.subtle.digest("SHA-256", merged);
  return toHex(new Uint8Array(digest));
}

function hasPkZipSignature(zipBytes: Uint8Array): boolean {
  return (
    zipBytes.byteLength >= 22 &&
    zipBytes[0] === 0x50 &&
    zipBytes[1] === 0x4b &&
    ((zipBytes[2] === 0x03 && zipBytes[3] === 0x04) ||
      (zipBytes[2] === 0x05 && zipBytes[3] === 0x06) ||
      (zipBytes[2] === 0x07 && zipBytes[3] === 0x08))
  );
}

/** Rejects absolute paths, backslashes, NUL bytes, empty segments, `.`, and `..`. */
export function isSafeArchiveRelPath(relPath: string): boolean {
  if (!relPath || relPath.startsWith("/") || relPath.includes("\\") || relPath.includes("\0")) {
    return false;
  }
  const segments = relPath.split("/");
  return segments.every((seg) => seg.length > 0 && seg !== "." && seg !== "..");
}

/** Restricts SQLite snapshot filenames to safe alphanumeric/underscore/hyphen stems. */
export function isSafeSnapshotName(name: string): boolean {
  return SNAPSHOT_NAME_RE.test(name);
}

function isRootReportFilename(name: string): boolean {
  return (
    name.length > 4 &&
    name.endsWith(".txt") &&
    !name.includes("/") &&
    !name.includes("\\") &&
    !name.includes("\0")
  );
}

/**
 * Computes the deterministic SHA-256 integrity hash covering:
 * 1. Canonical UTF-8 JSON of `stateWithoutHash`
 * 2. `\n--SQL-LOG--\n` + `sqlLogBytes`
 * 3. Every snapshot sorted lexicographically as `\n--SNAP:<name>--\n` + bytes
 */
export async function computeSaveIntegrityHash(params: {
  readonly stateWithoutHash: Omit<SavedDbStateJson, "integritySha256">;
  readonly sqlLogBytes: Uint8Array;
  readonly snapshotsByName: Readonly<Record<string, Uint8Array>>;
}): Promise<string> {
  const parts: Uint8Array[] = [
    encoder.encode(JSON.stringify(params.stateWithoutHash)),
    encoder.encode("\n--SQL-LOG--\n"),
    params.sqlLogBytes,
  ];
  const sortedNames = Object.keys(params.snapshotsByName).sort();
  for (const name of sortedNames) {
    parts.push(encoder.encode(`\n--SNAP:${name}--\n`));
    parts.push(params.snapshotsByName[name]!);
  }
  return sha256Hex(parts);
}

/**
 * Streams and decompresses `partida/*` entries (and optionally the root `.txt` report)
 * while enforcing strict anti-zip-bomb caps and returning a null-prototype map.
 */
export function safeUnzipSaveEntries(
  zipBytes: Uint8Array,
  options: { readonly includeRootReport?: boolean } = {},
): Record<string, Uint8Array> {
  const maxZipMb = Math.round(MAX_SAVE_ZIP_BYTES / (1024 * 1024));
  if (zipBytes.byteLength > MAX_SAVE_ZIP_BYTES) {
    throw new SaveZipError(
      "zip_err_too_large",
      `Archive exceeds the maximum allowed size (${maxZipMb} MiB).`,
      { maxMb: maxZipMb },
    );
  }
  if (!hasPkZipSignature(zipBytes)) {
    throw new SaveZipError("zip_err_invalid_zip", "Selected file is not a valid .zip archive.");
  }

  const extracted = Object.create(null) as Record<string, Uint8Array>;
  let entryCount = 0;
  let totalUncompressedBytes = 0;
  let rootReportExtracted = false;
  let abortedError: SaveZipError | null = null;

  const unzipper = new Unzip();
  unzipper.register(UnzipPassThrough);
  unzipper.register(UnzipInflate);

  unzipper.onfile = (file) => {
    if (abortedError) return;
    entryCount++;
    if (entryCount > MAX_ZIP_ENTRIES) {
      const maxTotalMb = Math.round(MAX_ZIP_UNCOMPRESSED_BYTES / (1024 * 1024));
      abortedError = new SaveZipError(
        "zip_err_too_large",
        `Archive exceeds maximum entry count (${MAX_ZIP_ENTRIES}).`,
        { maxMb: maxTotalMb },
      );
      return;
    }

    const rawName = file.name;
    const isDirEntry = rawName.endsWith("/");
    const checkName = isDirEntry ? rawName.slice(0, -1) : rawName;
    if (checkName.length > 0 && !isSafeArchiveRelPath(checkName)) {
      abortedError = new SaveZipError(
        "zip_err_invalid_path",
        `Unsafe archive entry path rejected: ${rawName}`,
        { path: rawName },
      );
      return;
    }

    const isPartidaEntry = rawName.startsWith("partida/") && !isDirEntry;
    const isRootReport =
      Boolean(options.includeRootReport) && !rootReportExtracted && isRootReportFilename(rawName);
    if (!isPartidaEntry && !isRootReport) {
      return;
    }

    if (isRootReport) {
      rootReportExtracted = true;
    }

    const entryLimit = isRootReport ? MAX_ROOT_REPORT_BYTES : MAX_ZIP_ENTRY_BYTES;
    if (file.originalSize !== undefined && file.originalSize > entryLimit) {
      const maxMb = Math.round(entryLimit / (1024 * 1024));
      abortedError = new SaveZipError(
        "zip_err_too_large",
        `Archive entry exceeds the safe uncompressed limit (${maxMb} MiB).`,
        { maxMb },
      );
      return;
    }

    if (file.compression !== 0 && file.compression !== 8) {
      abortedError = new SaveZipError(
        "zip_err_invalid_zip",
        "Unsupported .zip compression method.",
      );
      return;
    }

    const chunks: Uint8Array[] = [];
    let entryBytes = 0;
    file.ondata = (err, chunk, final) => {
      if (abortedError) return;
      if (err) {
        abortedError = new SaveZipError(
          "zip_err_invalid_zip",
          "Corrupt .zip data stream encountered.",
        );
        return;
      }
      if (chunk && chunk.byteLength > 0) {
        entryBytes += chunk.byteLength;
        totalUncompressedBytes += chunk.byteLength;
        if (entryBytes > entryLimit || totalUncompressedBytes > MAX_ZIP_UNCOMPRESSED_BYTES) {
          file.terminate();
          const maxMb = Math.round(
            (entryBytes > entryLimit ? entryLimit : MAX_ZIP_UNCOMPRESSED_BYTES) / (1024 * 1024),
          );
          abortedError = new SaveZipError(
            "zip_err_too_large",
            `Archive exceeds the safe uncompressed budget (${maxMb} MiB).`,
            { maxMb },
          );
          return;
        }
        chunks.push(chunk);
      }
      if (final) {
        extracted[rawName] = concatChunks(chunks);
      }
    };
    file.start();
  };

  const STREAM_STEP = 65_536;
  try {
    for (let offset = 0; offset < zipBytes.byteLength; offset += STREAM_STEP) {
      if (abortedError) break;
      const end = Math.min(offset + STREAM_STEP, zipBytes.byteLength);
      unzipper.push(zipBytes.subarray(offset, end), end === zipBytes.byteLength);
    }
  } catch {
    if (!abortedError) {
      throw new SaveZipError("zip_err_invalid_zip", "Selected file is not a valid .zip archive.");
    }
  }

  if (abortedError) {
    throw abortedError;
  }

  return extracted;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidSqlLogEntry(raw: unknown): boolean {
  if (!isPlainRecord(raw)) return false;
  if (typeof raw.ts !== "string" || typeof raw.sql !== "string") return false;
  if (typeof raw.ok !== "boolean") return false;
  if (typeof raw.rowsAffected !== "number" || !Number.isFinite(raw.rowsAffected)) return false;
  if (raw.errorCode !== undefined && typeof raw.errorCode !== "string") return false;
  if (raw.pasteMeta !== undefined) {
    if (!isPlainRecord(raw.pasteMeta)) return false;
    if (typeof raw.pasteMeta.isExternal !== "boolean") return false;
    if (typeof raw.pasteMeta.pastedChars !== "number" || raw.pasteMeta.pastedChars < 0) return false;
  }
  return true;
}

function isValidAttempt(raw: unknown): raw is LevelAttemptRecord {
  if (!isPlainRecord(raw)) return false;
  if (typeof raw.attemptNumber !== "number" || !Number.isInteger(raw.attemptNumber) || raw.attemptNumber < 1) {
    return false;
  }
  if (raw.mode !== "initial" && raw.mode !== "improve" && raw.mode !== "branch_reset") {
    return false;
  }
  if (typeof raw.startedAtIso !== "string" || typeof raw.finishedAtIso !== "string") return false;
  if (typeof raw.durationSeconds !== "number" || !Number.isFinite(raw.durationSeconds) || raw.durationSeconds < 0) {
    return false;
  }
  if (raw.stars !== 0 && raw.stars !== 1 && raw.stars !== 2 && raw.stars !== 3) return false;
  if (!Array.isArray(raw.completedMissions) || !raw.completedMissions.every((x) => typeof x === "string")) {
    return false;
  }
  if (typeof raw.bonusCompleted !== "boolean") return false;
  if (!isPlainRecord(raw.milestonesState)) return false;
  if (!Object.values(raw.milestonesState).every((v) => typeof v === "boolean")) return false;
  if (typeof raw.hintsUsed !== "number" || !Number.isInteger(raw.hintsUsed) || raw.hintsUsed < 0) {
    return false;
  }
  if (typeof raw.revealedSolution !== "boolean") return false;
  if (!Array.isArray(raw.criticalErrors) || !raw.criticalErrors.every((x) => typeof x === "string")) {
    return false;
  }
  if (!Array.isArray(raw.sqlEntries) || !raw.sqlEntries.every(isValidSqlLogEntry)) return false;
  if (
    raw.customDataSample !== undefined &&
    (!Array.isArray(raw.customDataSample) || !raw.customDataSample.every((x) => typeof x === "string"))
  ) {
    return false;
  }
  if (raw.finalSnapshotHash !== undefined && typeof raw.finalSnapshotHash !== "string") {
    return false;
  }
  return true;
}

/**
 * Strict runtime schema guard validating `partida/estado.json`.
 */
export function isValidSavedDbStateJson(raw: unknown): raw is SavedDbStateJson {
  if (!isPlainRecord(raw)) return false;
  if (raw.formatVersion !== 1 || raw.app !== "Aprende Bases de Datos") return false;
  if (raw.lang !== "es" && raw.lang !== "en" && raw.lang !== "fr") return false;

  if (!isPlainRecord(raw.student)) return false;
  if (typeof raw.student.firstName !== "string" || raw.student.firstName.trim().length === 0) return false;
  if (typeof raw.student.lastName !== "string" || raw.student.lastName.trim().length === 0) return false;
  if (typeof raw.student.group !== "string") return false;

  if (raw.pinAuth !== undefined) {
    if (!isPlainRecord(raw.pinAuth)) return false;
    if (typeof raw.pinAuth.pinSalt !== "string" || !/^[0-9a-f]{16,64}$/.test(raw.pinAuth.pinSalt)) {
      return false;
    }
    if (typeof raw.pinAuth.pinHash !== "string" || !SHA256_HEX_RE.test(raw.pinAuth.pinHash)) {
      return false;
    }
  }

  if (typeof raw.sessionStartedAtIso !== "string" || typeof raw.savedAtIso !== "string") return false;
  if (!Array.isArray(raw.resumedSessions)) return false;
  for (const span of raw.resumedSessions) {
    if (!isPlainRecord(span) || typeof span.resumedAtIso !== "string" || typeof span.savedAtIso !== "string") {
      return false;
    }
  }

  if (typeof raw.currentWorldId !== "string" || !VALID_WORLD_IDS.has(raw.currentWorldId)) return false;
  if (typeof raw.currentLevelId !== "string" || !VALID_LEVEL_IDS.has(raw.currentLevelId)) return false;

  if (raw.selectedWorlds !== undefined) {
    if (!Array.isArray(raw.selectedWorlds) || raw.selectedWorlds.length === 0) return false;
    const seenWorlds = new Set<string>();
    for (const w of raw.selectedWorlds) {
      if (typeof w !== "string" || !VALID_WORLD_IDS.has(w) || seenWorlds.has(w)) return false;
      seenWorlds.add(w);
    }
  }

  if (!isPlainRecord(raw.worldChains)) return false;
  for (const world of WORLDS) {
    const chain = raw.worldChains[world.id];
    if (!isPlainRecord(chain)) return false;
    if (chain.activeLevelId !== null && (typeof chain.activeLevelId !== "string" || !VALID_LEVEL_IDS.has(chain.activeLevelId))) {
      return false;
    }
    if (!Array.isArray(chain.snapshotRefs) || !chain.snapshotRefs.every((r) => typeof r === "string" && isSafeSnapshotName(r))) {
      return false;
    }
  }

  if (!isPlainRecord(raw.levels)) return false;
  for (const level of LEVELS) {
    const lvl = raw.levels[level.id];
    if (!isPlainRecord(lvl)) return false;
    if (lvl.levelId !== level.id) return false;
    if (typeof lvl.unlocked !== "boolean") return false;
    if (lvl.bestStars !== 0 && lvl.bestStars !== 1 && lvl.bestStars !== 2 && lvl.bestStars !== 3) {
      return false;
    }
    if (!Array.isArray(lvl.attempts) || !lvl.attempts.every(isValidAttempt)) return false;
  }

  if (!isPlainRecord(raw.telemetry)) return false;
  const telKeys = [
    "totalSqlCommands",
    "externalPasteEvents",
    "externalPasteChars",
    "internalPasteEvents",
    "totalTypedSqlChars",
  ] as const;
  for (const k of telKeys) {
    const val = raw.telemetry[k];
    if (typeof val !== "number" || !Number.isFinite(val) || val < 0) return false;
  }

  if (typeof raw.integritySha256 !== "string" || !SHA256_HEX_RE.test(raw.integritySha256)) {
    return false;
  }

  return true;
}

export interface BuildSaveZipParams {
  readonly student: StudentProfile;
  readonly pinAuth?: SessionPinAuth;
  readonly lang: SupportedLang;
  readonly filePrefix?: string;
  readonly sessionStartedAtIso: string;
  readonly savedAtIso: string;
  readonly resumedSessions: readonly ResumedSessionSpan[];
  readonly currentWorldId: WorldId;
  readonly currentLevelId: LevelId;
  readonly selectedWorlds?: readonly WorldId[];
  readonly worldChains: Readonly<Record<WorldId, WorldChainRef>>;
  readonly levels: Readonly<Record<LevelId, LevelProgressState>>;
  readonly telemetry: SessionTelemetry;
  readonly snapshotsByName: Readonly<Record<string, Uint8Array>>;
}

export interface BuiltSaveZip {
  readonly filename: string;
  readonly reportFilename: string;
  readonly reportText: string;
  readonly zipBytes: Uint8Array;
  readonly state: SavedDbStateJson;
}

/**
 * Packages the student's progress, SQL log, human-readable report, and SQLite snapshots
 * into a SHA-256-signed portable `.zip` archive in memory.
 */
export async function buildSaveZip(params: BuildSaveZipParams): Promise<BuiltSaveZip> {
  const filename = buildSaveZipFilename(params.student, params.filePrefix ?? "Aprende_BD");
  const reportFilename = filename.replace(/\.zip$/i, ".txt");

  const sqlLogText = formatSqlHistoryLog(params.levels);
  const sqlLogBytes = encoder.encode(sqlLogText);

  const normalizedWorlds = normalizeSelectedWorlds(params.selectedWorlds);

  const reportText = formatDeliveryReport({
    student: params.student,
    lang: params.lang,
    sessionStartedAtIso: params.sessionStartedAtIso,
    savedAtIso: params.savedAtIso,
    resumedSessions: params.resumedSessions,
    levels: params.levels,
    telemetry: params.telemetry,
    selectedWorlds: normalizedWorlds,
  });

  const cleanSnapshots = Object.create(null) as Record<string, Uint8Array>;
  for (const [name, bytes] of Object.entries(params.snapshotsByName)) {
    if (!isSafeSnapshotName(name)) {
      throw new SaveZipError(
        "zip_err_invalid_path",
        `Invalid snapshot filename: ${name}`,
        { path: name },
      );
    }
    cleanSnapshots[name] = bytes.slice();
  }

  const stateWithoutHash: Omit<SavedDbStateJson, "integritySha256"> = {
    formatVersion: 1,
    app: "Aprende Bases de Datos",
    lang: params.lang,
    student: params.student,
    ...(params.pinAuth ? { pinAuth: params.pinAuth } : {}),
    sessionStartedAtIso: params.sessionStartedAtIso,
    savedAtIso: params.savedAtIso,
    resumedSessions: params.resumedSessions,
    currentWorldId: params.currentWorldId,
    currentLevelId: params.currentLevelId,
    selectedWorlds: normalizedWorlds,
    worldChains: params.worldChains,
    levels: params.levels,
    telemetry: params.telemetry,
  };

  const integritySha256 = await computeSaveIntegrityHash({
    stateWithoutHash,
    sqlLogBytes,
    snapshotsByName: cleanSnapshots,
  });

  const state: SavedDbStateJson = { ...stateWithoutHash, integritySha256 };

  const zipEntries: Zippable = {};
  zipEntries[reportFilename] = encoder.encode(reportText);
  zipEntries[ZIP_STATE_PATH] = encoder.encode(`${JSON.stringify(state, null, 2)}\n`);
  zipEntries[ZIP_SQL_LOG_PATH] = sqlLogBytes;
  for (const [name, bytes] of Object.entries(cleanSnapshots)) {
    zipEntries[`${ZIP_SNAPSHOTS_PREFIX}${name}`] = bytes;
  }

  const zipBytes = zipSync(zipEntries, { level: 6 });
  return { filename, reportFilename, reportText, zipBytes, state };
}

async function decodeSaveZipInternal(
  zipBytes: Uint8Array,
  strictIntegrity: boolean,
): Promise<ParsedSaveZip> {
  const zipSha256 = await sha256Hex([zipBytes]);
  const extracted = safeUnzipSaveEntries(zipBytes, { includeRootReport: true });

  const stateBytes = extracted[ZIP_STATE_PATH];
  if (!stateBytes) {
    throw new SaveZipError(
      "zip_err_missing_state",
      "Missing partida/estado.json in the selected .zip archive.",
    );
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(decoder.decode(stateBytes));
  } catch {
    throw new SaveZipError(
      "zip_err_corrupt_state",
      "Corrupt or malformed JSON inside partida/estado.json.",
    );
  }

  if (!isValidSavedDbStateJson(parsedRaw)) {
    throw new SaveZipError(
      "zip_err_incompatible_format",
      "Incompatible or invalid save state schema.",
    );
  }

  const state = parsedRaw;
  const sqlLogBytes = extracted[ZIP_SQL_LOG_PATH] ?? new Uint8Array(0);
  const snapshotsByName = Object.create(null) as Record<string, Uint8Array>;
  let embeddedReportText: string | null = null;

  for (const [entryPath, bytes] of Object.entries(extracted)) {
    if (entryPath.startsWith(ZIP_SNAPSHOTS_PREFIX)) {
      const snapName = entryPath.slice(ZIP_SNAPSHOTS_PREFIX.length);
      if (!isSafeSnapshotName(snapName)) {
        throw new SaveZipError(
          "zip_err_invalid_path",
          `Invalid snapshot filename in archive: ${snapName}`,
          { path: snapName },
        );
      }
      snapshotsByName[snapName] = bytes;
    } else if (isRootReportFilename(entryPath)) {
      embeddedReportText = decoder.decode(bytes);
    }
  }

  for (const world of WORLDS) {
    for (const ref of state.worldChains[world.id].snapshotRefs) {
      if (!snapshotsByName[ref]) {
        throw new SaveZipError(
          "zip_err_missing_snapshot",
          `Referenced snapshot missing from archive: ${ref}`,
          { path: ref },
        );
      }
    }
  }

  const { integritySha256, ...stateWithoutHash } = state;
  const expectedSha = await computeSaveIntegrityHash({
    stateWithoutHash,
    sqlLogBytes,
    snapshotsByName,
  });
  const integrityValid = expectedSha === integritySha256;

  if (!integrityValid && strictIntegrity) {
    throw new SaveZipError(
      "zip_err_sha_mismatch",
      "SHA-256 integrity verification failed: the .zip file was modified or corrupted.",
    );
  }

  return {
    state,
    sqlLogText: decoder.decode(sqlLogBytes),
    snapshotsByName,
    embeddedReportText,
    integrityValid,
    zipSha256,
  };
}

/** Strict loader for student session resume — rejects tampered archives. */
export function parseSaveZip(zipBytes: Uint8Array): Promise<ParsedSaveZip> {
  return decodeSaveZipInternal(zipBytes, true);
}

/** Lenient loader for `/corrector` batch inspection — surfaces tampered archives as flagged submissions. */
export function inspectSaveZipForGrading(zipBytes: Uint8Array): Promise<ParsedSaveZip> {
  return decodeSaveZipInternal(zipBytes, false);
}
