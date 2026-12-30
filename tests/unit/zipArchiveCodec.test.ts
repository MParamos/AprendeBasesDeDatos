/**
 * Unit tests for `web/src/domain/zipArchiveCodec.ts`.
 *
 * Covers roundtrip integrity, 1-byte tamper detection across `estado.json`,
 * `historial_sql.log`, and snapshots, plus anti-zip-bomb, path traversal,
 * invalid signature, corrupt JSON, schema mismatch, and null-prototype hardening.
 */

import { describe, expect, test } from "bun:test";
import { unzipSync, zipSync } from "fflate";
import { LEVELS, WORLDS } from "../../shared/curriculumManifest";
import {
  MAX_SAVE_ZIP_BYTES,
  SaveZipError,
  buildSaveZip,
  inspectSaveZipForGrading,
  isSafeArchiveRelPath,
  parseSaveZip,
  safeUnzipSaveEntries,
} from "../../web/src/domain/zipArchiveCodec";
import type { LevelId, LevelProgressState, WorldChainRef, WorldId } from "../../web/src/domain/types";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function makeSampleBuildParams() {
  const levels = {} as Record<LevelId, LevelProgressState>;
  for (const level of LEVELS) {
    levels[level.id] = {
      levelId: level.id,
      unlocked: level.order <= 10,
      bestStars: level.id === "N09" ? 2 : 0,
      attempts: [],
    };
  }
  levels.N09 = {
    levelId: "N09",
    unlocked: true,
    bestStars: 3,
    attempts: [
      {
        attemptNumber: 1,
        mode: "initial",
        startedAtIso: "2026-12-30T10:00:00.000Z",
        finishedAtIso: "2026-12-30T10:01:00.000Z",
        durationSeconds: 60,
        stars: 2,
        completedMissions: ["insert_1"],
        bonusCompleted: false,
        milestonesState: {},
        hintsUsed: 1,
        revealedSolution: false,
        criticalErrors: [],
        sqlEntries: [
          { ts: "2026-12-30T10:00:10.000Z", sql: "INSERT INTO videojuegos VALUES (1, 'Pong')", ok: true, rowsAffected: 1 },
        ],
      },
      {
        attemptNumber: 2,
        mode: "improve",
        startedAtIso: "2026-12-30T10:05:00.000Z",
        finishedAtIso: "2026-12-30T10:06:00.000Z",
        durationSeconds: 60,
        stars: 3,
        completedMissions: ["insert_1", "bonus"],
        bonusCompleted: true,
        milestonesState: {},
        hintsUsed: 0,
        revealedSolution: false,
        criticalErrors: [],
        sqlEntries: [],
      },
    ],
  };

  const worldChains = {} as Record<WorldId, WorldChainRef>;
  for (const world of WORLDS) {
    worldChains[world.id] = {
      activeLevelId: world.id === "M2" ? "N09" : null,
      snapshotRefs: world.id === "M2" ? ["N09_exit.sqlite"] : [],
    };
  }

  return {
    student: { firstName: "Lola", lastName: "Mento", group: "4º ESO" },
    lang: "es" as const,
    filePrefix: "Aprende_BD",
    sessionStartedAtIso: "2026-12-30T09:50:00.000Z",
    savedAtIso: "2026-12-30T10:07:00.000Z",
    resumedSessions: [],
    currentWorldId: "M2" as const,
    currentLevelId: "N09" as const,
    worldChains,
    levels,
    telemetry: {
      totalSqlCommands: 1,
      externalPasteEvents: 0,
      externalPasteChars: 0,
      internalPasteEvents: 0,
      totalTypedSqlChars: 42,
    },
    snapshotsByName: {
      "N09_exit.sqlite": new Uint8Array([83, 81, 76, 105, 116, 101, 32, 102, 111, 114, 109, 97, 116, 32, 51, 0]),
    },
  };
}

describe("zipArchiveCodec", () => {
  test("roundtrips signed zip preserving attempts, SQL log, report, and snapshot bytes", async () => {
    const params = makeSampleBuildParams();
    const built = await buildSaveZip(params);
    expect(built.filename).toBe("Aprende_BD_Mento_Lola.zip");
    expect(built.reportFilename).toBe("Aprende_BD_Mento_Lola.txt");

    const parsed = await parseSaveZip(built.zipBytes);
    expect(parsed.integrityValid).toBe(true);
    expect(parsed.zipSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(parsed.state.student).toEqual(params.student);
    expect(parsed.state.levels.N09.attempts.length).toBe(2);
    expect(parsed.sqlLogText).toContain("INSERT INTO videojuegos VALUES (1, 'Pong')");
    expect(parsed.embeddedReportText).toContain("Lola Mento");
    expect(parsed.snapshotsByName["N09_exit.sqlite"]).toEqual(params.snapshotsByName["N09_exit.sqlite"]);
  });

  test("detects 1-byte tampering in estado.json, historial_sql.log, and snapshot files", async () => {
    const built = await buildSaveZip(makeSampleBuildParams());
    const entries = unzipSync(built.zipBytes);

    // Tamper 1: modify estado.json
    const tamperedState = { ...entries };
    const stateText = decoder.decode(entries["partida/estado.json"]!).replace('"4º ESO"', '"4º B"');
    tamperedState["partida/estado.json"] = encoder.encode(stateText);
    const badZip1 = zipSync(tamperedState);
    await expect(parseSaveZip(badZip1)).rejects.toMatchObject({ code: "zip_err_sha_mismatch" });
    expect((await inspectSaveZipForGrading(badZip1)).integrityValid).toBe(false);

    // Tamper 2: flip 1 byte in historial_sql.log
    const tamperedLog = { ...entries };
    const logCopy = entries["partida/historial_sql.log"]!.slice();
    logCopy[0] = logCopy[0]! ^ 0x01;
    tamperedLog["partida/historial_sql.log"] = logCopy;
    const badZip2 = zipSync(tamperedLog);
    await expect(parseSaveZip(badZip2)).rejects.toMatchObject({ code: "zip_err_sha_mismatch" });
    expect((await inspectSaveZipForGrading(badZip2)).integrityValid).toBe(false);

    // Tamper 3: flip 1 byte in snapshot binary
    const tamperedSnap = { ...entries };
    const snapCopy = entries["partida/snapshots/N09_exit.sqlite"]!.slice();
    snapCopy[snapCopy.length - 1] = snapCopy[snapCopy.length - 1]! ^ 0xff;
    tamperedSnap["partida/snapshots/N09_exit.sqlite"] = snapCopy;
    const badZip3 = zipSync(tamperedSnap);
    await expect(parseSaveZip(badZip3)).rejects.toMatchObject({ code: "zip_err_sha_mismatch" });
    expect((await inspectSaveZipForGrading(badZip3)).integrityValid).toBe(false);
  });

  test("enforces anti-zip-bomb caps, null prototype, PK signature, traversal, and schema validation", async () => {
    expect(isSafeArchiveRelPath("partida/estado.json")).toBe(true);
    expect(isSafeArchiveRelPath("../secret")).toBe(false);
    expect(isSafeArchiveRelPath("partida/../evil.txt")).toBe(false);
    expect(isSafeArchiveRelPath("/etc/passwd")).toBe(false);
    expect(isSafeArchiveRelPath("partida\\estado.json")).toBe(false);

    // Oversized zip buffer preflight
    expect(() => safeUnzipSaveEntries(new Uint8Array(MAX_SAVE_ZIP_BYTES + 1))).toThrow(SaveZipError);
    try {
      safeUnzipSaveEntries(new Uint8Array(MAX_SAVE_ZIP_BYTES + 1));
    } catch (err) {
      expect((err as SaveZipError).code).toBe("zip_err_too_large");
    }

    // Non-PK bytes
    await expect(parseSaveZip(new Uint8Array(64).fill(0x41))).rejects.toMatchObject({
      code: "zip_err_invalid_zip",
    });

    // Path traversal entries
    const traversalZip = zipSync({ "partida/../evil.txt": encoder.encode("bad") });
    await expect(parseSaveZip(traversalZip)).rejects.toMatchObject({
      code: "zip_err_invalid_path",
    });

    const deepTraversalZip = zipSync({ "partida/snapshots/../../evil.sqlite": encoder.encode("bad") });
    await expect(parseSaveZip(deepTraversalZip)).rejects.toMatchObject({
      code: "zip_err_invalid_path",
    });

    // Missing estado.json
    const missingStateZip = zipSync({ "partida/historial_sql.log": encoder.encode("") });
    await expect(parseSaveZip(missingStateZip)).rejects.toMatchObject({
      code: "zip_err_missing_state",
    });

    // Corrupt JSON
    const corruptJsonZip = zipSync({ "partida/estado.json": encoder.encode("{broken") });
    await expect(parseSaveZip(corruptJsonZip)).rejects.toMatchObject({
      code: "zip_err_corrupt_state",
    });

    // Incompatible schema
    const badSchemaZip = zipSync({
      "partida/estado.json": encoder.encode(JSON.stringify({ formatVersion: 1, app: "Other" })),
    });
    await expect(parseSaveZip(badSchemaZip)).rejects.toMatchObject({
      code: "zip_err_incompatible_format",
    });

    // Null-prototype map check
    const valid = await buildSaveZip(makeSampleBuildParams());
    const extracted = safeUnzipSaveEntries(valid.zipBytes, { includeRootReport: true });
    expect(Object.getPrototypeOf(extracted)).toBeNull();

    // Simulated zip-bomb: 33 MiB of zeros deflates to a tiny zip (< 40 KiB)
    const bombPayload = new Uint8Array(33 * 1024 * 1024);
    const bombZip = zipSync({ "partida/snapshots/bomb.sqlite": bombPayload }, { level: 9 });
    expect(bombZip.byteLength).toBeLessThan(1024 * 1024);
    await expect(parseSaveZip(bombZip)).rejects.toMatchObject({ code: "zip_err_too_large" });
  });

  test("persists and validates selectedWorlds across roundtrip", async () => {
    const built = await buildSaveZip({
      ...makeSampleBuildParams(),
      selectedWorlds: ["M3", "M1"],
    });
    const parsed = await parseSaveZip(built.zipBytes);
    expect(parsed.state.selectedWorlds).toEqual(["M1", "M3"]);
    expect(parsed.embeddedReportText).toContain("Mundo 1");
    expect(parsed.embeddedReportText).toContain("Mundo 3");

    const invalidZip = zipSync({
      "partida/estado.json": encoder.encode(
        JSON.stringify({ ...parsed.state, selectedWorlds: [] }),
      ),
    });
    await expect(parseSaveZip(invalidZip)).rejects.toMatchObject({
      code: "zip_err_incompatible_format",
    });

    const dupWorldZip = zipSync({
      "partida/estado.json": encoder.encode(
        JSON.stringify({ ...parsed.state, selectedWorlds: ["M1", "M1"] }),
      ),
    });
    await expect(parseSaveZip(dupWorldZip)).rejects.toMatchObject({
      code: "zip_err_incompatible_format",
    });
  });
});
