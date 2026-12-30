/**
 * @file Phase 4 E2E specification covering World 2 (`PixelVault`, N08–N15) and
 * World 3 (`Banco Codd`, N16–N19) inside a real headless Chromium browser:
 * - Resumes from a signed M1-mastered `.zip` (21/21 ★, N08 unlocked)
 * - Runs real SQLite WASM queries through the editor
 * - Verifies critical `UPDATE` without `WHERE` alert + inline Undo in N11
 * - Verifies Improvement Mode replay on N09 leaves N10–N12 intact
 * - Verifies Codd R10 intro toggle & constraint error card in N13
 * - Verifies Challenge #1 (N15) 10/10 milestones
 * - Verifies amber `#txBanner.is-open` on `BEGIN` and cleared on `COMMIT` in N16
 * - Verifies Challenge #2 (N19) 8/8 milestones & M4/N20 unlock
 */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright-core";
import { LEVELS, WORLDS, type LevelId, type WorldId } from "../../shared/curriculumManifest";
import { buildSaveZip } from "../../web/src/domain/zipArchiveCodec";
import type { LevelProgressState, WorldChainRef } from "../../web/src/domain/types";
import { assert, dismissLevelTransition, runStandaloneSpec, type E2eSpec } from "./helpers";

async function runSql(page: Page, sql: string): Promise<void> {
  await page.fill("#sqlEditorInput", sql);
  await page.click("#runSqlBtn");
}

async function buildM1MasteredZip(path: string): Promise<void> {
  const nowIso = "2026-12-30T10:00:00.000Z";
  const levels = {} as Record<LevelId, LevelProgressState>;
  const m1Ids = new Set<string>(WORLDS[0]!.levelIds);

  for (const level of LEVELS) {
    const mastered = m1Ids.has(level.id);
    levels[level.id] = {
      levelId: level.id,
      unlocked: mastered || level.id === "N08",
      bestStars: mastered ? 3 : 0,
      attempts: mastered
        ? [
            {
              attemptNumber: 1,
              mode: "initial",
              startedAtIso: nowIso,
              finishedAtIso: nowIso,
              durationSeconds: 30,
              stars: 3,
              completedMissions: ["guide", "practice", "bonus"],
              bonusCompleted: true,
              milestonesState: {},
              hintsUsed: 0,
              revealedSolution: false,
              criticalErrors: [],
              sqlEntries: [],
            },
          ]
        : [],
    };
  }

  const worldChains = {} as Record<WorldId, WorldChainRef>;
  for (const world of WORLDS) {
    worldChains[world.id] = {
      activeLevelId: world.id === "M2" ? "N08" : null,
      snapshotRefs: [],
    };
  }

  const built = await buildSaveZip({
    student: { firstName: "Esther", lastName: "Colero", group: "1º DAW" },
    lang: "es",
    filePrefix: "Aprende_BD",
    sessionStartedAtIso: nowIso,
    savedAtIso: nowIso,
    resumedSessions: [],
    currentWorldId: "M2",
    currentLevelId: "N08",
    worldChains,
    levels,
    telemetry: {
      totalSqlCommands: 0,
      externalPasteEvents: 0,
      externalPasteChars: 0,
      internalPasteEvents: 0,
      totalTypedSqlChars: 0,
    },
    snapshotsByName: {},
  });

  writeFileSync(path, built.zipBytes);
}

async function completeCurrentSqlLevel(page: Page, expectNextBtn = true): Promise<void> {
  await page.waitForSelector("#completeSqlLevelBtn:not([disabled])", { timeout: 5000 });
  await page.click("#completeSqlLevelBtn");
  await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 4000 });
  if (expectNextBtn) {
    await page.click("[data-celebration-next]");
    await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 4000 });
    await dismissLevelTransition(page);
  }
}

export const phase4Worlds2And3Spec: E2eSpec = {
  name: "phase4-worlds2-3",
  async run(env) {
    const zipPath = join(env.tempDownloadDir, "m1_mastered.zip");
    await buildM1MasteredZip(zipPath);

    await env.withTrackedPage(
      async (page) => {
        await page.goto(env.baseUrl, { waitUntil: "domcontentloaded" });
        await page.click('.tab-btn[data-tab="resume"]');
        await page.setInputFiles("#resumeZipInput", zipPath);
        await page.waitForSelector("#resumePreview:not(.is-hidden)", { timeout: 4000 });
        await page.click("#startResumeBtn");
        await page.waitForSelector("#sessionModal", { state: "hidden", timeout: 4000 });

        // Wait for SQLite WASM editor on N08 and confirm no reveal-solution button exists.
        await page.waitForSelector("#sqlEditorInput", { timeout: 10000 });
        assert(
          (await page.locator("#sqlRevealBtn").count()) === 0,
          "SQL levels must never render #sqlRevealBtn",
        );
        const editorCopyCheck = await page.locator("#sqlEditorInput").evaluate((el) => {
          const copyEv = new Event("copy", { bubbles: true, cancelable: true });
          el.dispatchEvent(copyEv);
          return {
            userSelect: window.getComputedStyle(el).userSelect,
            defaultPrevented: copyEv.defaultPrevented,
          };
        });
        assert(
          editorCopyCheck.userSelect === "text" && !editorCopyCheck.defaultPrevented,
          `#sqlEditorInput must keep selection and copy enabled: ${JSON.stringify(editorCopyCheck)}`,
        );

        // N08: CREATE TABLE videojuegos (3★)
        await runSql(
          page,
          `CREATE TABLE videojuegos (
            id INTEGER PRIMARY KEY,
            titulo TEXT NOT NULL,
            genero TEXT,
            anio INTEGER,
            precio REAL,
            plataforma TEXT
          );`,
        );
        await page.waitForSelector('[data-live-table="videojuegos"]', { timeout: 4000 });
        await completeCurrentSqlLevel(page);

        // N09: Multi-row INSERT + SELECT (3★)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `INSERT INTO videojuegos (id, titulo, genero, anio, precio, plataforma) VALUES
            (1, 'Galaxy Quest', 'RPG', 1995, 42.50, 'SNES'),
            (2, 'Drift Mania', 'Carreras', 1998, 22.00, 'PS1'),
            (3, 'Shadow Katana', 'Accion', 1991, 16.50, 'MD'),
            (4, 'Cube Logic', 'Puzzle', 1989, 11.90, 'GB');
          SELECT * FROM videojuegos;`,
        );
        await completeCurrentSqlLevel(page);

        // N10: SELECT *, projection, WHERE subset, exact filter (3★)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `SELECT * FROM videojuegos;
          SELECT titulo, precio FROM videojuegos;
          SELECT titulo, precio FROM videojuegos WHERE precio > 20;
          SELECT titulo, genero FROM videojuegos WHERE genero = 'RPG';`,
        );
        await completeCurrentSqlLevel(page);

        // N11: Trigger UPDATE without WHERE -> red alert -> inline Undo -> safe UPDATEs
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(page, "UPDATE videojuegos SET precio = 1;");
        await page.waitForSelector(".sql-alert-critical", { timeout: 4000 });
        await page.click("#undoSqlBtn");
        const tableAfterUndo =
          (await page.locator('[data-live-table="videojuegos"]').textContent()) ?? "";
        assert(
          tableAfterUndo.includes("42.5"),
          `Expected price 42.5 restored after undo, got: ${tableAfterUndo}`,
        );
        await runSql(
          page,
          `UPDATE videojuegos SET precio = ROUND(precio * 0.9, 2) WHERE id = 1;
          UPDATE videojuegos SET genero = 'Clasico' WHERE id = 2;`,
        );
        await page.waitForSelector("#completeSqlLevelBtn:not([disabled])", { timeout: 5000 });
        await page.click("#completeSqlLevelBtn");
        await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 4000 });
        const n11CelebrationText =
          (await page.locator("#levelCelebrationModal").textContent()) ?? "";
        assert(
          n11CelebrationText.includes("1/3"),
          `Expected N11 capped at 1★ after critical error, got: ${n11CelebrationText}`,
        );
        await page.click("[data-celebration-next]");
        await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 4000 });
        await dismissLevelTransition(page);

        // N12: Preview SELECT ... WHERE, safe DELETE, numeric DELETE bonus (3★)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `SELECT * FROM videojuegos WHERE id = 4;
          DELETE FROM videojuegos WHERE id = 4;
          DELETE FROM videojuegos WHERE anio = 1991;`,
        );
        await completeCurrentSqlLevel(page);

        // Replay N09 in Improvement Mode -> verify Attempt 2 recorded & N10–N12 remain unlocked!
        await page.click('#marioMapStrip [data-level-node="N09"]');
        await page.waitForSelector('#mapNodePopover [data-popover-launch="improve"]', {
          timeout: 4000,
        });
        await page.click('#mapNodePopover [data-popover-launch="improve"]');
        await dismissLevelTransition(page);
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `INSERT INTO videojuegos (id, titulo, genero, anio, precio, plataforma) VALUES
            (1, 'Galaxy Quest', 'RPG', 1995, 42.50, 'SNES'),
            (2, 'Drift Mania', 'Carreras', 1998, 22.00, 'PS1'),
            (3, 'Shadow Katana', 'Accion', 1991, 16.50, 'MD'),
            (4, 'Cube Logic', 'Puzzle', 1989, 11.90, 'GB');
          SELECT * FROM videojuegos;`,
        );
        await page.waitForSelector("#completeSqlLevelBtn:not([disabled])", { timeout: 5000 });
        await page.click("#completeSqlLevelBtn");
        await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 4000 });
        await page.keyboard.press("Escape");
        await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 4000 });

        // Verify N09 popover shows both attempts while N12 stays unlocked.
        await page.click('#marioMapStrip [data-level-node="N09"]');
        await page.waitForSelector("#mapNodePopover:not(.is-hidden)", { timeout: 4000 });
        const n09Pop = (await page.locator("#mapNodePopover").textContent()) ?? "";
        assert(
          n09Pop.includes("Intento 1") && n09Pop.includes("Intento 2"),
          `Expected 2 attempts in N09 popover after Improvement Mode, got: ${n09Pop}`,
        );
        await page.click("[data-close-popover]");
        assert(
          !(await page.locator('#marioMapStrip [data-level-node="N12"]').isDisabled()),
          "N12 must remain unlocked after N09 Improvement Mode replay",
        );

        // Jump straight to N13 via map popover.
        await page.click('#marioMapStrip [data-level-node="N13"]');
        await page.waitForSelector("#mapNodePopover [data-popover-launch]", { timeout: 4000 });
        await page.click("#mapNodePopover [data-popover-launch]");
        await dismissLevelTransition(page);
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        // Toggle Codd R10 intro deck once.
        await page.click('[data-sql-intro-idx="1"]');
        await runSql(
          page,
          `CREATE TABLE clientes (
            id INTEGER PRIMARY KEY,
            nombre TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            edad INTEGER CHECK (edad >= 14),
            socio_activo INTEGER DEFAULT 1
          );`,
        );
        await runSql(
          page,
          "INSERT INTO clientes (id, nombre, email, edad) VALUES (99, 'Menor', 'm@pixel.es', 10);",
        );
        await page.waitForSelector(".sql-error-card", { timeout: 4000 });
        await runSql(
          page,
          `INSERT INTO clientes (id, nombre, email, edad) VALUES
            (1, 'Esther Colero', 'esther@pixel.es', 22),
            (2, 'Lola Mento', 'lola@pixel.es', 20),
            (3, 'Armando Bronca', 'armando@pixel.es', 27);`,
        );
        await completeCurrentSqlLevel(page);

        // N14: Precision SELECT II (3★)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `SELECT titulo, precio FROM videojuegos WHERE precio >= 15 AND anio >= 1990 ORDER BY precio DESC LIMIT 3;
          SELECT titulo FROM videojuegos WHERE titulo LIKE '%Super%';
          SELECT titulo, anio FROM videojuegos WHERE anio BETWEEN 1990 AND 1997;`,
        );
        await completeCurrentSqlLevel(page);

        // N15: Challenge #1 (10/10 milestones!)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        assert(
          (await page.locator("#sqlRevealBtn").count()) === 0,
          "Challenge N15 must never render #sqlRevealBtn",
        );
        await runSql(
          page,
          `CREATE TABLE productos (
            id INTEGER PRIMARY KEY,
            nombre TEXT NOT NULL,
            categoria TEXT NOT NULL,
            precio REAL CHECK (precio > 0),
            sku TEXT UNIQUE
          );
          INSERT INTO productos (id, nombre, categoria, precio, sku) VALUES
            (1, 'Edicion Esther Colero', 'Vinilo', 29.95, 'SKU-01'),
            (2, 'Guitarra Retro', 'Musica', 149.00, 'SKU-02'),
            (3, 'Poster Arcade', 'Arte', 14.50, 'SKU-03'),
            (4, 'Vinilo Synth', 'Vinilo', 24.00, 'SKU-04'),
            (5, 'Teclado Mecanico', 'Retro', 89.00, 'SKU-05');
          SELECT nombre, precio FROM productos WHERE precio >= 15 AND categoria = 'Vinilo';
          SELECT nombre FROM productos WHERE nombre LIKE '%Retro%';
          SELECT nombre, precio FROM productos ORDER BY precio DESC LIMIT 3;
          UPDATE productos SET precio = 19.99 WHERE id = 3;
          DELETE FROM productos WHERE id = 5;
          SELECT DISTINCT categoria FROM productos;`,
        );
        const n15Count = (await page.locator("[data-milestone-counter]").textContent())?.trim();
        assert(n15Count === "10/10", `Expected N15 10/10 milestones, got: ${n15Count}`);
        await completeCurrentSqlLevel(page);

        // N16: Verify amber #txBanner.is-open on BEGIN, then COMMIT clears it!
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(page, "BEGIN;");
        await page.waitForSelector("#txBanner.is-open", { timeout: 4000 });
        await runSql(
          page,
          `UPDATE cuentas SET saldo = saldo + 150 WHERE id = 1;
          INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (1, 'Ingreso', 150);`,
        );
        assert(
          await page.locator("#txBanner.is-open").isVisible(),
          "Amber txBanner must remain open until COMMIT",
        );
        await runSql(page, "COMMIT;");
        const txOpenAfterCommit = await page.locator("#txBanner.is-open").count();
        assert(txOpenAfterCommit === 0, "Amber txBanner must close after COMMIT");
        await completeCurrentSqlLevel(page);

        // N17: Controlled disaster + ROLLBACK + bonus clean tx (3★)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `SELECT * FROM cuentas;
          BEGIN;
          UPDATE cuentas SET saldo = 0;
          ROLLBACK;
          BEGIN;
          UPDATE cuentas SET saldo = saldo + 50 WHERE id = 2;
          COMMIT;`,
        );
        await completeCurrentSqlLevel(page);

        // N18: Atomic transfer + SAVEPOINT + ROLLBACK TO + COMMIT + SUM check (3★)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `BEGIN;
          UPDATE cuentas SET saldo = saldo - 200 WHERE id = 1;
          UPDATE cuentas SET saldo = saldo + 200 WHERE id = 2;
          SAVEPOINT antes_ajuste;
          UPDATE cuentas SET saldo = saldo - 500 WHERE id = 3;
          ROLLBACK TO antes_ajuste;
          COMMIT;
          SELECT SUM(saldo) FROM cuentas;`,
        );
        await completeCurrentSqlLevel(page);

        // N19: Challenge #2 (8/8 milestones!)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `SELECT * FROM cuentas;
          INSERT INTO cuentas (id, titular, tipo, saldo) VALUES (5, 'Esther Colero', 'Ahorro', 500);
          BEGIN;
          UPDATE cuentas SET saldo = 0;
          ROLLBACK;
          BEGIN;
          UPDATE cuentas SET saldo = saldo - 100 WHERE id = 1;
          UPDATE cuentas SET saldo = saldo + 100 WHERE id = 5;
          INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (5, 'Traspaso inicial', 100);
          SAVEPOINT chequeo;
          UPDATE cuentas SET saldo = 0 WHERE id = 2;
          ROLLBACK TO chequeo;
          COMMIT;`,
        );
        const n19Count = (await page.locator("[data-milestone-counter]").textContent())?.trim();
        assert(n19Count === "8/8", `Expected N19 8/8 milestones, got: ${n19Count}`);
        await completeCurrentSqlLevel(page);

        // Verify M4 / N20 unlocked and switching to EN / FR works cleanly!
        await page.waitForSelector('[data-world-id="M4"]:not([disabled])', { timeout: 4000 });
        await page.click('[data-world-id="M4"]');
        await page.waitForSelector('#marioMapStrip [data-level-node="N20"]:not([disabled])', {
          timeout: 4000,
        });
        await page.click('#appFooter .flag-btn[data-lang="en"]');
        await page.click('#appFooter .flag-btn[data-lang="fr"]');
        await page.click('#appFooter .flag-btn[data-lang="es"]');

        console.log(
          "[E2E] phase4-worlds2-3 passed (N08-N19, undo alert, improve replay, N15 10/10, txBanner, N19 8/8, M4 unlock).",
        );
      },
      { assertNoPii: /Esther|Colero/i },
    );
  },
};

if (import.meta.main) {
  runStandaloneSpec(phase4Worlds2And3Spec).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
