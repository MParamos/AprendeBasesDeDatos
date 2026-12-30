/**
 * Unit tests for `batchGrader.ts` (all 5 local forensic warnings, all 3
 * cross-student forensic checks, oversized preflight, corrupt ZIP handling)
 * and `correctorI18n.ts` ES/EN/FR key parity.
 */

import { describe, expect, test } from "bun:test";
import { unzipSync, zipSync } from "fflate";
import { LEVELS, WORLDS, type LevelId, type WorldId } from "../../shared/curriculumManifest";
import {
  CORRECTOR_TRANSLATIONS,
  buildCorrectorExportLabels,
  type CorrectorTranslationKey,
} from "../../web/src/corrector/correctorI18n";
import {
  allWarnings,
  analyzeBatchForensics,
  createOversizedSubmissionError,
  getFilterCounts,
  gradeSubmissionZip,
  summarizeBatch,
} from "../../web/src/domain/batchGrader";
import { loadSqlJs } from "../../web/src/engine/sqlJsRuntime";
import { verifySqliteSnapshotBytes } from "../../web/src/engine/sqliteSnapshotVerifier";
import type {
  LevelProgressState,
  SessionTelemetry,
  StudentProfile,
  WorldChainRef,
} from "../../web/src/domain/types";
import { MAX_SAVE_ZIP_BYTES, buildSaveZip } from "../../web/src/domain/zipArchiveCodec";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function makeMilestones(count: number, prefix: string): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (let i = 1; i <= count; i++) out[`${prefix}_m${i}`] = true;
  return out;
}

async function buildRealSqliteBytes(sqlStatements: string[]): Promise<Uint8Array> {
  const SQL = await loadSqlJs();
  const db = new SQL.Database();
  try {
    for (const stmt of sqlStatements) db.exec(stmt);
    return db.export();
  } finally {
    db.close();
  }
}

async function createArchive(opts: {
  student: StudentProfile;
  masterAll?: boolean;
  clearedSqlLevels?: number;
  startIso?: string;
  savedIso?: string;
  sqlLines?: readonly string[];
  customDataSample?: readonly string[];
  telemetry?: Partial<SessionTelemetry>;
  skipSqlEntries?: boolean;
  snapshotsByName?: Record<string, Uint8Array>;
  conceptAttemptsForN01?: number;
  conceptDurationSeconds?: number;
  sqlHintsUsed?: number;
  selectedWorlds?: readonly WorldId[];
}): Promise<Uint8Array> {
  const startIso = opts.startIso ?? "2026-12-30T10:00:00.000Z";
  const savedIso = opts.savedIso ?? "2026-12-30T10:45:00.000Z";
  const levels = {} as Record<LevelId, LevelProgressState>;
  const sqlList = opts.sqlLines ?? [];
  let sqlCleared = 0;

  for (const meta of LEVELS) {
    const isConcept = meta.kind === "concept";
    const cleared = opts.masterAll
      ? true
      : isConcept
        ? false
        : sqlCleared < (opts.clearedSqlLevels ?? 0);
    if (cleared && !isConcept) sqlCleared++;

    const attachSql = !opts.skipSqlEntries && meta.id === "N09";
    const attemptCount =
      meta.id === "N01" && opts.conceptAttemptsForN01 ? opts.conceptAttemptsForN01 : cleared ? 1 : 0;
    levels[meta.id] = {
      levelId: meta.id,
      unlocked: true,
      bestStars: cleared ? 3 : 0,
      attempts: Array.from({ length: attemptCount }, (_, idx) => ({
        attemptNumber: idx + 1,
        mode: idx === 0 ? ("initial" as const) : ("improve" as const),
        startedAtIso: startIso,
        finishedAtIso: savedIso,
        durationSeconds: isConcept ? (opts.conceptDurationSeconds ?? 120) : 120,
        stars: (cleared ? 3 : 0) as 0 | 1 | 2 | 3,
        completedMissions: ["core", "bonus"],
        bonusCompleted: true,
        milestonesState:
          meta.milestoneCount > 0 ? makeMilestones(meta.milestoneCount, meta.id) : {},
        hintsUsed: !isConcept ? (opts.sqlHintsUsed ?? 0) : 0,
        revealedSolution: false,
        criticalErrors: [],
        sqlEntries: attachSql
          ? sqlList.map((sql) => ({
              ts: savedIso,
              sql,
              ok: true,
              rowsAffected: 1,
            }))
          : [],
        ...(opts.customDataSample && (meta.id === "N09" || meta.id === "N15")
          ? { customDataSample: opts.customDataSample }
          : {}),
      })),
    };
  }

  const snaps = opts.snapshotsByName ?? {};
  const worldChains = {} as Record<WorldId, WorldChainRef>;
  for (const w of WORLDS) {
    const levelSet = new Set<string>(w.levelIds);
    worldChains[w.id] = {
      activeLevelId: null,
      snapshotRefs: Object.keys(snaps).filter((name) => levelSet.has(name.slice(0, 3))),
    };
  }

  const built = await buildSaveZip({
    student: opts.student,
    lang: "es",
    filePrefix: "Aprende_BD",
    sessionStartedAtIso: startIso,
    savedAtIso: savedIso,
    resumedSessions: [],
    currentWorldId: "M5",
    currentLevelId: "N28",
    ...(opts.selectedWorlds ? { selectedWorlds: opts.selectedWorlds } : {}),
    worldChains,
    levels,
    telemetry: {
      totalSqlCommands: opts.telemetry?.totalSqlCommands ?? (opts.skipSqlEntries ? 0 : sqlList.length),
      externalPasteEvents: opts.telemetry?.externalPasteEvents ?? 0,
      externalPasteChars: opts.telemetry?.externalPasteChars ?? 0,
      internalPasteEvents: opts.telemetry?.internalPasteEvents ?? 0,
      totalTypedSqlChars: opts.telemetry?.totalTypedSqlChars ?? 200,
    },
    snapshotsByName: snaps,
  });
  return built.zipBytes;
}

describe("batchGrader forensic analysis", () => {
  test("grades clean 84/84 submission as 10.00/10 with zero warnings", async () => {
    const validSnap = await buildRealSqliteBytes([
      "CREATE TABLE productos (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL);",
      "INSERT INTO productos VALUES (1, 'Edicion Esther Colero');",
    ]);
    const zip = await createArchive({
      student: { firstName: "Esther", lastName: "Colero", group: "1º DAW" },
      masterAll: true,
      sqlLines: [
        "CREATE TABLE videojuegos (id INTEGER PRIMARY KEY, titulo TEXT);",
        "INSERT INTO videojuegos VALUES (1, 'Pixel Hero');",
        "SELECT * FROM videojuegos;",
        "SELECT titulo FROM videojuegos WHERE id = 1;",
      ],
      customDataSample: ["Esther Colero", "Pixel Hero", "Turbo Kart"],
      telemetry: { totalSqlCommands: 55, totalTypedSqlChars: 600 },
      snapshotsByName: { "N15_final.sqlite": validSnap },
      sqlHintsUsed: 1,
    });

    const graded = await gradeSubmissionZip("esther.zip", zip, 1, {
      inspectSnapshot: verifySqliteSnapshotBytes,
    });
    expect(graded.status).toBe("ok");
    if (graded.status !== "ok") return;
    expect(graded.totalStars).toBe(84);
    expect(graded.totalChallengeMilestones).toBe(38);
    expect(graded.scoreOutOf10).toBe(10);
    expect(allWarnings(graded).length).toBe(0);
  });

  test("flags snapshot_mismatch, excessive_retries, fast_concept_completion, and suspiciously_perfect_sql", async () => {
    // Corrupt .sqlite + excessive_retries + fast_concept_completion + suspiciously_perfect_sql
    const corruptZip = await createArchive({
      student: { firstName: "Zoila", lastName: "Guerra", group: "1º DAW" },
      masterAll: true,
      startIso: "2026-12-30T10:00:00.000Z",
      savedIso: "2026-12-30T10:10:00.000Z", // 10 min (<20 min) with 0 errors, 0 hints, 0 retries
      sqlLines: [
        "CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT);",
        "INSERT INTO items VALUES (1, 'Zoila Guerra');",
        "SELECT * FROM items;",
        "SELECT name FROM items WHERE id = 1;",
      ],
      customDataSample: ["Zoila Guerra", "Item One", "Item Two"],
      telemetry: { totalSqlCommands: 48, totalTypedSqlChars: 600 },
      snapshotsByName: { "N15_final.sqlite": new Uint8Array([1, 2, 3, 4, 5]) },
      conceptAttemptsForN01: 6,
      conceptDurationSeconds: 3,
    });
    const gradedCorrupt = await gradeSubmissionZip("zoila_corrupt.zip", corruptZip, 1, {
      inspectSnapshot: verifySqliteSnapshotBytes,
    });
    const corruptCodes = allWarnings(gradedCorrupt).map((w) => w.code);
    expect(corruptCodes).toContain("snapshot_mismatch");
    expect(corruptCodes).toContain("excessive_retries");
    expect(corruptCodes).toContain("fast_concept_completion");
    expect(corruptCodes).toContain("suspiciously_perfect_sql");

    // Valid empty SQLite DB (0 tables) -> snapshot_mismatch
    const emptySnap = await buildRealSqliteBytes([]);
    const emptySnapZip = await createArchive({
      student: { firstName: "Aitor", lastName: "Mentas", group: "1º DAW" },
      clearedSqlLevels: 6,
      sqlLines: ["SELECT 1;"],
      snapshotsByName: { "N15_final.sqlite": emptySnap },
    });
    const gradedEmpty = await gradeSubmissionZip("empty_snap.zip", emptySnapZip, 2, {
      inspectSnapshot: verifySqliteSnapshotBytes,
    });
    expect(allWarnings(gradedEmpty).map((w) => w.code)).toContain("snapshot_mismatch");

    // Real SQLite signature check catches forged JSON customDataSample
    const forgedSnap = await buildRealSqliteBytes([
      "CREATE TABLE productos (id INTEGER PRIMARY KEY, nombre TEXT);",
      "INSERT INTO productos VALUES (1, 'Otro Alumno Desconocido');",
    ]);
    const forgedZip = await createArchive({
      student: { firstName: "Esther", lastName: "Colero", group: "1º DAW" },
      clearedSqlLevels: 8,
      sqlLines: ["SELECT 1;"],
      customDataSample: ["Esther Colero", "Fake Sample"],
      snapshotsByName: { "N15_final.sqlite": forgedSnap },
    });
    const gradedForged = await gradeSubmissionZip("forged.zip", forgedZip, 3, {
      inspectSnapshot: verifySqliteSnapshotBytes,
    });
    expect(allWarnings(gradedForged).map((w) => w.code)).toContain("signature_name_mismatch");
  });

  test("flags integrity_mismatch, zero_history_with_progress, fast_completion, high_paste_ratio, and signature_name_mismatch", async () => {
    // 1. Tampered SHA-256
    const baseZip = await createArchive({
      student: { firstName: "Aitor", lastName: "Tilla", group: "1º DAW" },
      clearedSqlLevels: 12,
      startIso: "2026-12-30T10:00:00.000Z",
      savedIso: "2026-12-30T10:01:00.000Z", // 60s -> fast_completion
      sqlLines: ["SELECT 1;", "SELECT 2;", "SELECT 3;", "SELECT 4;"],
      customDataSample: ["Omega Game", "Beta Shop", "Gamma Vinyl"], // missing Aitor/Tilla
      telemetry: {
        totalSqlCommands: 4,
        externalPasteEvents: 3,
        externalPasteChars: 350,
        totalTypedSqlChars: 50,
      },
    });
    const entries = unzipSync(baseZip);
    entries["partida/estado.json"] = encoder.encode(
      decoder.decode(entries["partida/estado.json"]!).replace('"1º DAW"', '"2º DAW"'),
    );
    const tamperedZip = zipSync(entries);

    const gradedTampered = await gradeSubmissionZip("aitor_tampered.zip", tamperedZip, 1);
    expect(gradedTampered.status).toBe("ok");
    const codes = allWarnings(gradedTampered).map((w) => w.code);
    expect(codes).toContain("integrity_mismatch");
    expect(codes).toContain("fast_completion");
    expect(codes).toContain("high_paste_ratio");
    expect(codes).toContain("signature_name_mismatch");

    // 2. Zero history with progress
    const zeroHistZip = await createArchive({
      student: { firstName: "Lola", lastName: "Mento", group: "1º DAW" },
      clearedSqlLevels: 2,
      skipSqlEntries: true,
      sqlLines: [],
      telemetry: { totalSqlCommands: 0 },
    });
    const gradedZero = await gradeSubmissionZip("lola_zero.zip", zeroHistZip, 2);
    expect(allWarnings(gradedZero).map((w) => w.code)).toContain("zero_history_with_progress");
  });

  test("flags cross-student duplicate_zip, duplicate_sql_history, and duplicate_custom_data", async () => {
    const sharedSql = [
      "CREATE TABLE games (id INTEGER PRIMARY KEY, title TEXT);",
      "INSERT INTO games VALUES (1, 'Chrono Byte');",
      "SELECT * FROM games WHERE id = 1;",
      "UPDATE games SET title = 'Chrono DX' WHERE id = 1;",
    ];
    const sharedData = ["Armando Bronca", "Chrono Byte", "Retro Shop"];

    const zipA = await createArchive({
      student: { firstName: "Armando", lastName: "Bronca", group: "1º DAW" },
      clearedSqlLevels: 4,
      sqlLines: sharedSql,
      customDataSample: sharedData,
    });
    const zipACopy = new Uint8Array(zipA); // bit-for-bit identical renamed copy
    const zipB = await createArchive({
      student: { firstName: "Elba", lastName: "Lazo", group: "1º DAW" },
      clearedSqlLevels: 4,
      sqlLines: sharedSql.map((s) => `  ${s.toLowerCase().replace(/\s+/g, "   ")}  `),
      customDataSample: [...sharedData].reverse(),
    });

    const analyzed = analyzeBatchForensics([
      await gradeSubmissionZip("armando_a.zip", zipA, 1),
      await gradeSubmissionZip("armando_renamed.zip", zipACopy, 2),
      await gradeSubmissionZip("elba_copy.zip", zipB, 3),
    ]);

    expect(analyzed[0]!.batchWarnings.map((w) => w.code)).toContain("duplicate_zip");
    expect(analyzed[1]!.batchWarnings.map((w) => w.code)).toContain("duplicate_zip");
    expect(analyzed[2]!.batchWarnings.map((w) => w.code)).toContain("duplicate_sql_history");
    expect(analyzed[2]!.batchWarnings.map((w) => w.code)).toContain("duplicate_custom_data");

    const summary = summarizeBatch(analyzed);
    expect(summary.total).toBe(3);
    expect(summary.validCount).toBe(3);
    expect(summary.warningCount).toBe(3);
    expect(getFilterCounts(analyzed).warnings).toBe(3);
  });

  test("handles oversized preflight errors and corrupt ZIP bytes gracefully", async () => {
    const oversized = createOversizedSubmissionError("huge.zip", MAX_SAVE_ZIP_BYTES + 10, MAX_SAVE_ZIP_BYTES, 1);
    expect(oversized.status).toBe("error");
    expect(oversized.errorCode).toBe("zip_err_too_large_preflight");

    const corrupt = await gradeSubmissionZip("bad.zip", new Uint8Array([1, 2, 3, 4]), 2);
    expect(corrupt.status).toBe("error");
    expect(corrupt.errorCode).toBe("zip_err_invalid_zip");
  });

  test("correctorI18n maintains exact ES/EN/FR key parity and uses full world labels", () => {
    const esKeys = Object.keys(CORRECTOR_TRANSLATIONS.es) as CorrectorTranslationKey[];
    for (const lang of ["es", "en", "fr"] as const) {
      const dict = CORRECTOR_TRANSLATIONS[lang];
      expect(Object.keys(dict).sort()).toEqual([...esKeys].sort());
      for (const key of esKeys) {
        expect(dict[key].trim().length, `Empty corrector key ${lang}.${key}`).toBeGreaterThan(0);
      }
    }
    const labelsEs = buildCorrectorExportLabels("es");
    expect(labelsEs.colM1).toBe("Mundo 1");
    expect(labelsEs.colM5).toBe("Mundo 5");
    expect(buildCorrectorExportLabels("en").colM2).toBe("World 2");
    expect(buildCorrectorExportLabels("fr").colM3).toBe("Monde 3");
  });

  test("grades selective non-consecutive world itineraries via rule of three on stars", async () => {
    const selectiveZip = await createArchive({
      student: { firstName: "Esther", lastName: "Colero", group: "1º DAW" },
      masterAll: true,
      selectedWorlds: ["M1", "M3"],
      sqlLines: ["SELECT 1;"],
      telemetry: { totalSqlCommands: 20, totalTypedSqlChars: 300 },
    });
    const graded = await gradeSubmissionZip("selective.zip", selectiveZip, 1);
    expect(graded.status).toBe("ok");
    if (graded.status !== "ok") return;
    expect(graded.selectedWorlds).toEqual(["M1", "M3"]);
    expect(graded.maxStars).toBe(33);
    expect(graded.totalStars).toBe(33);
    expect(graded.percent).toBe(100);
    expect(graded.scoreOutOf10).toBe(10);
  });
});
