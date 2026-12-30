/**
 * Unit tests for per-session PIN generation/verification, Web Crypto AES-GCM
 * temporary recovery vault roundtrips, expiry rules, and `pinAuth` persistence
 * inside SHA-256-signed `.zip` archives.
 */

import { describe, expect, test } from "bun:test";
import { unzipSync, zipSync } from "fflate";
import { LEVELS, WORLDS, type LevelId, type WorldId } from "../../shared/curriculumManifest";
import {
  buildStudentInitials,
  formatPinDisplay,
  generateSessionPin,
  normalizePinInput,
  verifySessionPin,
} from "../../web/src/domain/sessionPin";
import type { LevelProgressState, WorldChainRef } from "../../web/src/domain/types";
import { buildSaveZip, parseSaveZip } from "../../web/src/domain/zipArchiveCodec";
import {
  RECOVERY_TTL_MS,
  decryptRecoveryPayload,
  deriveRecoveryKey,
  encryptRecoveryPayload,
  isRecoveryMetadataExpired,
  type LocalRecoveryPayload,
} from "../../web/src/session/localRecoveryVault";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function makeEmptyLevels(): Record<LevelId, LevelProgressState> {
  const levels = {} as Record<LevelId, LevelProgressState>;
  for (const level of LEVELS) {
    levels[level.id] = {
      levelId: level.id,
      unlocked: level.id === "N01",
      bestStars: 0,
      attempts: [],
    };
  }
  return levels;
}

function makeEmptyChains(): Record<WorldId, WorldChainRef> {
  const chains = {} as Record<WorldId, WorldChainRef>;
  for (const world of WORLDS) {
    chains[world.id] = { activeLevelId: null, snapshotRefs: [] };
  }
  return chains;
}

describe("sessionPin and encrypted local recovery vault", () => {
  test("generateSessionPin produces 6-digit PINs unique per entropy and verifies accurately", () => {
    const student = { firstName: "Zoila", lastName: "Guerra", group: "2º ASIR" };
    const a = generateSessionPin(student, "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
    const b = generateSessionPin(student, "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb");

    expect(a.pin).toMatch(/^[1-9]\d{5}$/);
    expect(b.pin).toMatch(/^[1-9]\d{5}$/);
    expect(a.pin).not.toBe(b.pin);
    expect(formatPinDisplay(a.pin)).toMatch(/^\d{3} \d{3}$/);
    expect(normalizePinInput(` ${a.pin.slice(0, 3)}-${a.pin.slice(3)} `)).toBe(a.pin);
    expect(buildStudentInitials(student)).toBe("Z. G.");

    expect(verifySessionPin(student, a.pin, a.pinAuth)).toBe(true);
    expect(verifySessionPin({ firstName: "zoila", lastName: "GUERRA", group: "2º asir" }, formatPinDisplay(a.pin), a.pinAuth)).toBe(true);
    expect(verifySessionPin(student, "000000", a.pinAuth)).toBe(false);
    expect(verifySessionPin({ ...student, group: "1º DAW" }, a.pin, a.pinAuth)).toBe(false);
    expect(verifySessionPin({ ...student, lastName: "Otro" }, a.pin, a.pinAuth)).toBe(false);
  });

  test("Web Crypto AES-GCM encrypt/decrypt roundtrips drafts and SQL replay, rejecting wrong identity/PIN or tamper", async () => {
    const student = { firstName: "Aitor", lastName: "Mentas", group: "1º DAW" };
    const { pin, pinAuth } = generateSessionPin(student, "1234567890abcdef1234567890abcdef");
    const vaultKey = await deriveRecoveryKey(student, pin);

    const payload: LocalRecoveryPayload = {
      version: 1,
      savedAtIso: "2026-12-30T10:00:00.000Z",
      session: {
        student,
        pinAuth,
        lang: "es",
        sessionStartedAtIso: "2026-12-30T09:50:00.000Z",
        resumedSessions: [],
        currentWorldId: "M2",
        currentLevelId: "N08",
        selectedMapWorldId: "M2",
        selectedWorlds: ["M2"],
        activeAttemptMode: "initial",
        levels: makeEmptyLevels(),
        telemetry: {
          totalSqlCommands: 2,
          externalPasteEvents: 0,
          externalPasteChars: 0,
          internalPasteEvents: 0,
          totalTypedSqlChars: 42,
        },
        audioMuted: false,
      },
      snapshotsBase64: { "N08_entry.sqlite": "AQID" },
      draftSqlByLevel: { N08: "SELECT * FROM videoj" },
      activeWorld1: null,
      activeSql: {
        levelId: "N08",
        startedAtMs: 1700000000000,
        draftSql: "SELECT * FROM videoj",
        effectiveMode: "initial",
        replayUndoGroups: [[{ sql: "CREATE TABLE t (id INTEGER);", ts: "2026-12-30T09:55:00.000Z" }]],
        hintsUsed: 0,
        revealedHintsCount: 0,
        typedSqlChars: 42,
        externalPasteEvents: 0,
        externalPasteChars: 0,
        internalPasteEvents: 0,
        internalCopiedTexts: ["CREATE TABLE t (id INTEGER);"],
        introStepIdx: 0,
        introExpanded: true,
      },
    };

    const record = await encryptRecoveryPayload(payload, vaultKey, Date.UTC(2026, 11, 30, 10, 0, 0));
    expect(record.meta.initials).toBe("A. M.");
    expect(record.meta.hasGroup).toBe(true);
    expect(record.ciphertextBase64).not.toContain("Aitor");
    expect(record.ciphertextBase64).not.toContain("SELECT");

    const unlocked = await decryptRecoveryPayload(record, student, pin);
    expect(unlocked.payload.activeSql?.draftSql).toBe("SELECT * FROM videoj");
    expect(unlocked.payload.activeSql?.replayUndoGroups[0]?.[0]?.sql).toBe("CREATE TABLE t (id INTEGER);");

    await expect(decryptRecoveryPayload(record, student, "999999")).rejects.toThrow();
    await expect(decryptRecoveryPayload(record, { ...student, firstName: "Lola" }, pin)).rejects.toThrow();
    await expect(decryptRecoveryPayload(record, { ...student, lastName: "Mento" }, pin)).rejects.toThrow();
    await expect(decryptRecoveryPayload(record, { ...student, group: "2º DAW" }, pin)).rejects.toThrow();

    const tampered = {
      ...record,
      ciphertextBase64:
        record.ciphertextBase64.slice(0, -2) +
        (record.ciphertextBase64.endsWith("AA") ? "BB" : "AA"),
    };
    await expect(decryptRecoveryPayload(tampered, student, pin)).rejects.toThrow();
  });

  test("isRecoveryMetadataExpired enforces 90-minute TTL and local calendar-day rollover", () => {
    const baseMs = new Date(2026, 11, 30, 10, 0, 0).getTime();
    const meta = {
      version: 1 as const,
      initials: "E. C.",
      hasGroup: false,
      savedAtMs: baseMs,
      savedDateKey: "2026-12-30",
      kdfSaltHex: "00112233445566778899aabbccddeeff",
    };

    expect(isRecoveryMetadataExpired(meta, baseMs + 10 * 60_000)).toBe(false);
    expect(isRecoveryMetadataExpired(meta, baseMs + RECOVERY_TTL_MS + 1000)).toBe(true);
    expect(isRecoveryMetadataExpired(meta, new Date(2026, 11, 31, 0, 5, 0).getTime())).toBe(true);
  });

  test("buildSaveZip/parseSaveZip persists pinAuth and detects 1-byte pinAuth tampering", async () => {
    const student = { firstName: "Esther", lastName: "Colero", group: "1º DAW" };
    const { pin, pinAuth } = generateSessionPin(student, "fedcba0987654321fedcba0987654321");
    const built = await buildSaveZip({
      student,
      pinAuth,
      lang: "es",
      sessionStartedAtIso: "2026-12-30T10:00:00.000Z",
      savedAtIso: "2026-12-30T10:15:00.000Z",
      resumedSessions: [],
      currentWorldId: "M1",
      currentLevelId: "N01",
      worldChains: makeEmptyChains(),
      levels: makeEmptyLevels(),
      telemetry: {
        totalSqlCommands: 0,
        externalPasteEvents: 0,
        externalPasteChars: 0,
        internalPasteEvents: 0,
        totalTypedSqlChars: 0,
      },
      snapshotsByName: {},
    });

    const parsed = await parseSaveZip(built.zipBytes);
    expect(parsed.state.pinAuth).toEqual(pinAuth);
    expect(verifySessionPin(student, pin, parsed.state.pinAuth!)).toBe(true);

    const entries = unzipSync(built.zipBytes);
    const tamperedState = decoder
      .decode(entries["partida/estado.json"]!)
      .replace(pinAuth.pinHash, "0".repeat(64));
    entries["partida/estado.json"] = encoder.encode(tamperedState);
    await expect(parseSaveZip(zipSync(entries))).rejects.toThrow();
  });
});
