/**
 * @file Phase 6 E2E specification for the local 100%-RAM teacher batch grader
 * (`/aprende-bases-de-datos/corrector` and `/aprende-bases-de-datos/corrector/`).
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { unzipSync, zipSync } from "fflate";
import { LEVELS, WORLDS, type LevelId, type WorldId } from "../../shared/curriculumManifest";
import type {
  LevelProgressState,
  SessionTelemetry,
  StudentProfile,
  WorldChainRef,
} from "../../web/src/domain/types";
import { buildSaveZip } from "../../web/src/domain/zipArchiveCodec";
import { loadSqlJs } from "../../web/src/engine/sqlJsRuntime";
import { assert, runStandaloneSpec, type E2eSpec } from "./helpers";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function makeMilestones(count: number, prefix: string): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (let i = 1; i <= count; i++) out[`${prefix}_m${i}`] = true;
  return out;
}

async function makeSqliteBytes(sqlStatements: string[]): Promise<Uint8Array> {
  const SQL = await loadSqlJs();
  const db = new SQL.Database();
  try {
    for (const stmt of sqlStatements) db.exec(stmt);
    return db.export();
  } finally {
    db.close();
  }
}

async function buildStudentZip(opts: {
  student: StudentProfile;
  masterAll?: boolean;
  clearedSqlLevels?: number;
  sqlLines?: readonly string[];
  customDataSample?: readonly string[];
  telemetry?: Partial<SessionTelemetry>;
  multiAttemptN09?: boolean;
  snapshotsByName?: Record<string, Uint8Array>;
  n01AttemptsCount?: number;
  conceptDurationSeconds?: number;
  sqlHintsUsed?: number;
}): Promise<Uint8Array> {
  const startIso = "2026-12-30T10:00:00.000Z";
  const savedIso = "2026-12-30T10:40:00.000Z";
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

    const baseAttempt = {
      attemptNumber: 1,
      mode: "initial" as const,
      startedAtIso: startIso,
      finishedAtIso: savedIso,
      durationSeconds: isConcept ? (opts.conceptDurationSeconds ?? 95) : 95,
      stars: (cleared ? 3 : 0) as 0 | 1 | 2 | 3,
      completedMissions: ["core", "bonus"],
      bonusCompleted: true,
      milestonesState: meta.milestoneCount > 0 ? makeMilestones(meta.milestoneCount, meta.id) : {},
      hintsUsed: !isConcept ? (opts.sqlHintsUsed ?? 0) : 0,
      revealedSolution: false,
      criticalErrors: [] as readonly string[],
      sqlEntries:
        meta.id === "N09"
          ? sqlList.map((sql) => ({ ts: savedIso, sql, ok: true, rowsAffected: 1 }))
          : [],
      ...(opts.customDataSample && (meta.id === "N09" || meta.id === "N15")
        ? { customDataSample: opts.customDataSample }
        : {}),
    };

    const attempts =
      meta.id === "N01" && opts.n01AttemptsCount
        ? Array.from({ length: opts.n01AttemptsCount }, (_, idx) => ({
            ...baseAttempt,
            attemptNumber: idx + 1,
            mode: idx === 0 ? ("initial" as const) : ("improve" as const),
          }))
        : !cleared
          ? []
          : opts.multiAttemptN09 && meta.id === "N09"
            ? [
                { ...baseAttempt, stars: 2 as const },
                { ...baseAttempt, attemptNumber: 2, mode: "improve" as const, stars: 3 as const },
              ]
            : [baseAttempt];

    levels[meta.id] = {
      levelId: meta.id,
      unlocked: true,
      bestStars: cleared ? 3 : 0,
      attempts,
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
    worldChains,
    levels,
    telemetry: {
      totalSqlCommands: opts.telemetry?.totalSqlCommands ?? sqlList.length,
      externalPasteEvents: opts.telemetry?.externalPasteEvents ?? 0,
      externalPasteChars: opts.telemetry?.externalPasteChars ?? 0,
      internalPasteEvents: opts.telemetry?.internalPasteEvents ?? 0,
      totalTypedSqlChars: opts.telemetry?.totalTypedSqlChars ?? 500,
    },
    snapshotsByName: snaps,
  });
  return built.zipBytes;
}

export const phase6CorrectorSpec: E2eSpec = {
  name: "phase6-corrector",
  async run(env) {
    const sharedSql = [
      "CREATE TABLE comics (id INTEGER PRIMARY KEY, titulo TEXT);",
      "INSERT INTO comics VALUES (1, 'Chrono Panel');",
      "SELECT * FROM comics;",
      "SELECT titulo FROM comics WHERE id = 1;",
    ];
    const sharedData = ["Armando Bronca", "Chrono Panel", "Retro Comic"];

    const estherSnap = await makeSqliteBytes([
      "CREATE TABLE productos (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL);",
      "INSERT INTO productos VALUES (1, 'Esther Quest');",
      "INSERT INTO productos VALUES (2, 'Esther Colero');",
    ]);
    const estherPath = join(env.tempDownloadDir, "esther_clean.zip");
    writeFileSync(
      estherPath,
      await buildStudentZip({
        student: { firstName: "Esther", lastName: "Colero", group: "1º DAW" },
        masterAll: true,
        sqlLines: [
          "CREATE TABLE videojuegos (id INTEGER PRIMARY KEY, titulo TEXT);",
          "INSERT INTO videojuegos VALUES (1, 'Esther Quest');",
          "SELECT * FROM videojuegos;",
          "SELECT titulo FROM videojuegos WHERE id = 1;",
        ],
        customDataSample: ["Esther Colero", "Esther Quest", "Pixel Arcade"],
        telemetry: { totalSqlCommands: 60, totalTypedSqlChars: 700 },
        multiAttemptN09: true,
        snapshotsByName: { "N15_final.sqlite": estherSnap },
        sqlHintsUsed: 1,
      }),
    );

    const armandoBytes = await buildStudentZip({
      student: { firstName: "Armando", lastName: "Bronca", group: "1º DAW" },
      clearedSqlLevels: 8,
      sqlLines: sharedSql,
      customDataSample: sharedData,
    });
    const armandoAPath = join(env.tempDownloadDir, "armando_a.zip");
    const armandoBPath = join(env.tempDownloadDir, "armando_copy_renamed.zip");
    writeFileSync(armandoAPath, armandoBytes);
    writeFileSync(armandoBPath, armandoBytes);

    const aitorRaw = await buildStudentZip({
      student: { firstName: "Aitor", lastName: "Tilla", group: "1º DAW" },
      clearedSqlLevels: 5,
      sqlLines: [
        "SELECT 10;",
        "SELECT 20;",
        "SELECT 30;",
        "SELECT 40;",
      ],
      customDataSample: ["Aitor Tilla", "Shop Beta", "Item Two"],
      telemetry: {
        totalSqlCommands: 8,
        externalPasteEvents: 3,
        externalPasteChars: 420,
        totalTypedSqlChars: 40,
      },
    });
    const aitorEntries = unzipSync(aitorRaw);
    aitorEntries["partida/estado.json"] = encoder.encode(
      decoder.decode(aitorEntries["partida/estado.json"]!).replace('"1º DAW"', '"2º DAW"'),
    );
    const aitorPath = join(env.tempDownloadDir, "aitor_tampered_paste.zip");
    writeFileSync(aitorPath, zipSync(aitorEntries));

    const lolaPath = join(env.tempDownloadDir, "lola_copied_sql.zip");
    writeFileSync(
      lolaPath,
      await buildStudentZip({
        student: { firstName: "Lola", lastName: "Mento", group: "1º DAW" },
        masterAll: true,
        sqlLines: sharedSql.map((s) => s.toLowerCase()),
        customDataSample: sharedData,
        snapshotsByName: { "N15_final.sqlite": new Uint8Array([1, 2, 3, 4]) },
        n01AttemptsCount: 6,
        conceptDurationSeconds: 3,
      }),
    );

    const correctorUrl = `${env.baseUrl}corrector`;
    const correctorSlashUrl = `${env.baseUrl}corrector/`;

    await env.withTrackedPage(
      async (page) => {
        await page.goto(correctorUrl, { waitUntil: "domcontentloaded" });
        await page.waitForSelector("#zipFilesInput", { state: "attached", timeout: 4000 });

        await page.setInputFiles("#zipFilesInput", [
          estherPath,
          armandoAPath,
          armandoBPath,
          aitorPath,
          lolaPath,
        ]);

        await page.waitForSelector(".submission-row", { timeout: 5000 });
        assert(
          (await page.locator(".submission-row").count()) === 5,
          "Expected 5 submission rows after ingesting batch",
        );

        const completedChip =
          (await page.locator('.filter-chip[data-filter="completed100"]').textContent()) ?? "";
        const warningChip =
          (await page.locator('.filter-chip[data-filter="warnings"]').textContent()) ?? "";
        assert(
          completedChip.includes("(2)"),
          `Expected 2 completed 100% submissions (Esther clean + Lola flagged), got: ${completedChip}`,
        );
        assert(
          warningChip.includes("(4)"),
          `Expected 4 flagged submissions, got: ${warningChip}`,
        );

        // Verify cross-batch & local warning chips rendered.
        const bodyText = (await page.locator("#resultsBody").textContent()) ?? "";
        assert(bodyText.includes("integrity_mismatch"), "Missing integrity_mismatch chip");
        assert(bodyText.includes("high_paste_ratio"), "Missing high_paste_ratio chip");
        assert(bodyText.includes("duplicate_zip"), "Missing duplicate_zip chip");
        assert(bodyText.includes("duplicate_sql_history"), "Missing duplicate_sql_history chip");
        assert(bodyText.includes("duplicate_custom_data"), "Missing duplicate_custom_data chip");
        assert(
          bodyText.includes("signature_name_mismatch"),
          "Missing signature_name_mismatch chip",
        );
        assert(bodyText.includes("snapshot_mismatch"), "Missing snapshot_mismatch chip");
        assert(bodyText.includes("excessive_retries"), "Missing excessive_retries chip");
        assert(
          bodyText.includes("fast_concept_completion"),
          "Missing fast_concept_completion chip",
        );

        // Filter to 100% completed, expand Esther's inspector, verify 5 worlds & Intento 1..2.
        await page.click('.filter-chip[data-filter="completed100"]');
        assert(
          (await page.locator(".submission-row").count()) === 2,
          "Expected 2 rows under completed100 filter",
        );
        const estherRow = page.locator('.submission-row', { hasText: "Esther Colero" });
        await estherRow.locator("[data-toggle-expand]").click();
        await page.waitForSelector(".inspector-panel", { timeout: 3000 });
        assert(
          (await page.locator(".inspector-world-card").count()) === 5,
          "Expected 5 world cards in student inspector",
        );
        await page.click(".inspector-level-accordion summary:has-text('N09')");
        const inspText = (await page.locator(".inspector-panel").textContent()) ?? "";
        assert(
          inspText.includes("Intento 1") && inspText.includes("Intento 2"),
          `Expected Attempt 1 and Attempt 2 inside N09 accordion, got: ${inspText}`,
        );

        // Test embedded .txt report download.
        const [reportDl] = await Promise.all([
          page.waitForEvent("download"),
          page.click("[data-download-report]"),
        ]);
        const reportPath = join(env.tempDownloadDir, reportDl.suggestedFilename());
        await reportDl.saveAs(reportPath);
        assert(
          readFileSync(reportPath, "utf8").includes("Esther Colero"),
          "Downloaded embedded report missing student name",
        );

        // Edit Esther's teacher label and notes, then return to All filter.
        await estherRow.locator("[data-label-input]").fill("Colero, Esther (OK)");
        await estherRow.locator("[data-label-input]").dispatchEvent("change");
        await page.fill("[data-notes-input]", "Perfect SQL work");
        await page.click('.filter-chip[data-filter="all"]');

        // Export CSV & verify UTF-8 BOM + all 5 rows + edited label.
        const [csvDl] = await Promise.all([
          page.waitForEvent("download"),
          page.click("#exportCsvBtn"),
        ]);
        const csvPath = join(env.tempDownloadDir, csvDl.suggestedFilename());
        await csvDl.saveAs(csvPath);
        const csvText = readFileSync(csvPath, "utf8");
        assert(csvText.startsWith("\uFEFF"), "Exported CSV must start with UTF-8 BOM");
        assert(
          csvText.includes("Mundo 1") && csvText.includes("Mundo 5") && !csvText.includes(";M1;"),
          "Exported CSV headers must use full world labels (Mundo 1..5)",
        );
        assert(csvText.includes("Colero, Esther (OK)"), "Exported CSV missing edited label");
        assert(csvText.includes("10.00"), "Exported CSV missing 10.00 grade");

        // Export and re-import teacher labels JSON.
        const [labelsDl] = await Promise.all([
          page.waitForEvent("download"),
          page.click("#exportLabelsBtn"),
        ]);
        const labelsPath = join(env.tempDownloadDir, labelsDl.suggestedFilename());
        await labelsDl.saveAs(labelsPath);
        await page.setInputFiles("#importLabelsInput", labelsPath);
        await page.waitForSelector("#statusToast:not(.is-hidden)", { timeout: 3000 });

        // Test trilingual switcher across EN / FR / ES.
        await page.click('#correctorHeaderLang .flag-btn[data-lang="en"]');
        assert(
          (await page.locator(".corrector-title").textContent())?.includes("Local batch"),
          "Corrector header did not switch to English",
        );
        await page.click('#correctorHeaderLang .flag-btn[data-lang="fr"]');
        await page.click('#correctorHeaderLang .flag-btn[data-lang="es"]');

        // Verify trailing-slash route `/corrector/` loads cleanly too.
        await page.goto(correctorSlashUrl, { waitUntil: "domcontentloaded" });
        await page.waitForSelector("#dropZone", { timeout: 4000 });

        console.log(
          "[E2E] phase6-corrector passed (batch ingest, 8 forensic checks, inspector, CSV/labels export, /corrector/).",
        );
      },
      { assertNoPii: /Esther|Colero|Aitor|Tilla|Lola|Mento|Armando|Bronca/i },
    );
  },
};

if (import.meta.main) {
  runStandaloneSpec(phase6CorrectorSpec).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
