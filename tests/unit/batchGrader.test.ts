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
    levels[meta.id] = {
      levelId: meta.id,
      unlocked: true,
      bestStars: cleared ? 3 : 0,
      attempts: cleared
        ? [
            {
              attemptNumber: 1,
              mode: "initial",
              startedAtIso: startIso,
              finishedAtIso: savedIso,
              durationSeconds: 120,
              stars: 3,
              completedMissions: ["core", "bonus"],
              bonusCompleted: true,
              milestonesState:
                meta.milestoneCount > 0 ? makeMilestones(meta.milestoneCount, meta.id) : {},
              hintsUsed: 0,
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
            },
          ]
        : [],
    };
  }

  const worldChains = {} as Record<WorldId, WorldChainRef>;
  for (const w of WORLDS) worldChains[w.id] = { activeLevelId: null, snapshotRefs: [] };

  const built = await buildSaveZip({
    student: opts.student,
    lang: "es",
    filePrefix: "Aprende_BD",
    sessionStartedAtIso: startIso,
    savedAtIso: savedIso,
    resumedSessions: [],
    currentWorldId: "M5",
    currentLevelId: "N28",
    worldChains,
    levels,
    telemetry: {
      totalSqlCommands: opts.telemetry?.totalSqlCommands ?? (opts.skipSqlEntries ? 0 : sqlList.length),
      externalPasteEvents: opts.telemetry?.externalPasteEvents ?? 0,
      externalPasteChars: opts.telemetry?.externalPasteChars ?? 0,
      internalPasteEvents: opts.telemetry?.internalPasteEvents ?? 0,
      totalTypedSqlChars: opts.telemetry?.totalTypedSqlChars ?? 200,
    },
    snapshotsByName: {},
  });
  return built.zipBytes;
}

describe("batchGrader forensic analysis", () => {
  test("grades clean 84/84 submission as 10.00/10 with zero warnings", async () => {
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
    });

    const graded = await gradeSubmissionZip("esther.zip", zip, 1);
    expect(graded.status).toBe("ok");
    if (graded.status !== "ok") return;
    expect(graded.totalStars).toBe(84);
    expect(graded.totalChallengeMilestones).toBe(38);
    expect(graded.scoreOutOf10).toBe(10);
    expect(allWarnings(graded).length).toBe(0);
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

  test("correctorI18n maintains exact ES/EN/FR key parity", () => {
    const esKeys = Object.keys(CORRECTOR_TRANSLATIONS.es) as CorrectorTranslationKey[];
    for (const lang of ["es", "en", "fr"] as const) {
      const dict = CORRECTOR_TRANSLATIONS[lang];
      expect(Object.keys(dict).sort()).toEqual([...esKeys].sort());
      for (const key of esKeys) {
        expect(dict[key].trim().length, `Empty corrector key ${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });
});
