/**
 * @file Phase 5 E2E specification covering World 4 (`Arena Estadística`, N20–N23)
 * and World 5 (`Alejandría`, N24–N28) reaching full completion (`★ 84/84`):
 * - Resumes from a signed M1–M3 mastered `.zip` (57/84 ★, N20 unlocked)
 * - Interacts with GROUP BY buckets (N21) and WHERE vs HAVING 7-stage pipeline (N22)
 * - Verifies `WHERE COUNT(*) > 2` produces `aggregate_misuse` error card (N22)
 * - Verifies Challenge #3 (`N23`) reaches 8/8 milestones
 * - Verifies FK schema visualizer + live `foreign_key_constraint` rejection (N24)
 * - Verifies INNER JOIN matcher (N25) and LEFT JOIN NULL diff toggle (N26)
 * - Verifies Final Challenge #4 (`N28`) reaches 12/12 milestones and `★ 84/84`
 * - Confirms EN/FR/ES language switch with zero errors and zero PII leaks
 */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright-core";
import { LEVELS, WORLDS, type LevelId, type WorldId } from "../../shared/curriculumManifest";
import type { LevelProgressState, WorldChainRef } from "../../web/src/domain/types";
import { buildSaveZip } from "../../web/src/domain/zipArchiveCodec";
import { assert, dismissLevelTransition, runStandaloneSpec, type E2eSpec } from "./helpers";

async function runSql(page: Page, sql: string): Promise<void> {
  await page.fill("#sqlEditorInput", sql);
  await page.click("#runSqlBtn");
}

async function buildM1ToM3MasteredZip(path: string): Promise<void> {
  const nowIso = "2026-12-30T11:00:00.000Z";
  const masteredIds = new Set<string>([
    ...WORLDS[0]!.levelIds,
    ...WORLDS[1]!.levelIds,
    ...WORLDS[2]!.levelIds,
  ]);
  const levels = {} as Record<LevelId, LevelProgressState>;

  for (const level of LEVELS) {
    const mastered = masteredIds.has(level.id);
    levels[level.id] = {
      levelId: level.id,
      unlocked: mastered || level.id === "N20",
      bestStars: mastered ? 3 : 0,
      attempts: mastered
        ? [
            {
              attemptNumber: 1,
              mode: "initial",
              startedAtIso: nowIso,
              finishedAtIso: nowIso,
              durationSeconds: 45,
              stars: 3,
              completedMissions: ["core", "bonus"],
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
      activeLevelId: world.id === "M4" ? "N20" : null,
      snapshotRefs: [],
    };
  }

  const built = await buildSaveZip({
    student: { firstName: "Lola", lastName: "Mento", group: "1º DAW" },
    lang: "es",
    filePrefix: "Aprende_BD",
    sessionStartedAtIso: nowIso,
    savedAtIso: nowIso,
    resumedSessions: [],
    currentWorldId: "M4",
    currentLevelId: "N20",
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

export const phase5Worlds4And5Spec: E2eSpec = {
  name: "phase5-worlds4-5",
  async run(env) {
    const zipPath = join(env.tempDownloadDir, "m1_to_m3_mastered.zip");
    await buildM1ToM3MasteredZip(zipPath);

    await env.withTrackedPage(
      async (page) => {
        await page.goto(env.baseUrl, { waitUntil: "domcontentloaded" });
        await page.click('.tab-btn[data-tab="resume"]');
        await page.setInputFiles("#resumeZipInput", zipPath);
        await page.waitForSelector("#resumePreview:not(.is-hidden)", { timeout: 4000 });
        await page.click("#startResumeBtn");
        await page.waitForSelector("#sessionModal", { state: "hidden", timeout: 4000 });

        assert(
          (await page.locator("#globalStarsBadge").textContent())?.trim() === "★ 57/84",
          "Expected initial global stars badge ★ 57/84 after resuming M1–M3 mastered archive",
        );

        // N20: Aggregate functions & AS (3★)
        await page.waitForSelector("#sqlEditorInput", { timeout: 10000 });
        await runSql(
          page,
          "SELECT COUNT(*) AS total_partidas, SUM(puntos) AS total_puntos, ROUND(AVG(puntos), 2) AS media_puntos, MIN(puntos) AS minimo, MAX(puntos) AS maximo FROM partidas WHERE oficial = 1;",
        );
        await completeCurrentSqlLevel(page);

        // N21: GROUP BY + interactive bucket visualizer (3★)
        await page.waitForSelector('[data-viz-kind="group_by_buckets"]', { timeout: 5000 });
        await page.click('[data-viz-step="1"]');
        await page.click('[data-viz-mode="mapa"]');
        await page.click('[data-viz-step="2"]');
        await runSql(
          page,
          `SELECT equipo, COUNT(*) AS partidas FROM partidas GROUP BY equipo;
          SELECT jugador, SUM(puntos) AS total_puntos FROM partidas GROUP BY jugador ORDER BY total_puntos DESC;
          SELECT mapa, ROUND(AVG(puntos), 2) AS media_puntos FROM partidas GROUP BY mapa ORDER BY media_puntos DESC;`,
        );
        await completeCurrentSqlLevel(page);

        // N22: WHERE vs HAVING + aggregate_misuse error card + 7-stage pipeline (3★)
        await page.waitForSelector('[data-viz-kind="where_vs_having_order"]', { timeout: 5000 });
        await page.click('[data-viz-step="3"]');
        await runSql(page, "SELECT equipo FROM partidas WHERE COUNT(*) > 2 GROUP BY equipo;");
        await page.waitForSelector(".sql-error-card", { timeout: 4000 });
        const errText = (await page.locator(".sql-error-card").textContent()) ?? "";
        assert(
          errText.includes("aggregate_misuse"),
          `Expected aggregate_misuse error card in N22, got: ${errText}`,
        );
        await runSql(
          page,
          `SELECT equipo, COUNT(*) AS partidas FROM partidas GROUP BY equipo HAVING COUNT(*) >= 5;
          SELECT mapa, ROUND(AVG(puntos), 2) AS media_puntos FROM partidas WHERE oficial = 1 GROUP BY mapa HAVING AVG(puntos) > 60 ORDER BY media_puntos DESC LIMIT 2;`,
        );
        await completeCurrentSqlLevel(page);

        // N23: Challenge #3 (8/8 milestones!)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `INSERT INTO partidas (id, jugador, equipo, mapa, puntos, asistencias, oficial, fecha) VALUES
            (41, 'Lola Mento', 'Pixel Wolves', 'SkyVault', 91, 9, 1, '2026-03-20'),
            (42, 'Lola Mento', 'Pixel Wolves', 'CyberDock', 87, 8, 1, '2026-03-21');
          SELECT COUNT(*) AS total_partidas, ROUND(AVG(puntos), 2) AS media_global FROM partidas;
          SELECT equipo, SUM(puntos) AS total_puntos FROM partidas GROUP BY equipo ORDER BY total_puntos DESC LIMIT 3;
          SELECT mapa, COUNT(*) AS oficiales FROM partidas WHERE oficial = 1 GROUP BY mapa;
          SELECT jugador, COUNT(*) AS jugadas FROM partidas GROUP BY jugador HAVING COUNT(*) >= 3;
          SELECT equipo, COUNT(*) AS jugadas, ROUND(AVG(puntos), 2) AS media FROM partidas WHERE oficial = 1 GROUP BY equipo HAVING AVG(puntos) > 65 ORDER BY media DESC;`,
        );
        const n23Count = (await page.locator("[data-milestone-counter]").textContent())?.trim();
        assert(n23Count === "8/8", `Expected N23 8/8 milestones, got: ${n23Count}`);
        await completeCurrentSqlLevel(page);

        // N24: FK schema visualizer + orphan INSERT rejection + ON DELETE RESTRICT (3★)
        await page.waitForSelector('[data-viz-kind="fk_schema_diagram"]', { timeout: 5000 });
        await page.click('[data-viz-step="2"]');
        await runSql(
          page,
          `CREATE TABLE libros (
            id INTEGER PRIMARY KEY,
            titulo TEXT NOT NULL,
            autor_id INTEGER NOT NULL,
            anio INTEGER,
            FOREIGN KEY (autor_id) REFERENCES autores(id) ON DELETE RESTRICT
          );`,
        );
        await runSql(
          page,
          "INSERT INTO libros (id, titulo, autor_id, anio) VALUES (99, 'Huérfano', 999, 2025);",
        );
        await page.waitForSelector(".sql-error-card", { timeout: 4000 });
        const fkErrText = (await page.locator(".sql-error-card").textContent()) ?? "";
        assert(
          fkErrText.includes("foreign_key_constraint"),
          `Expected foreign_key_constraint error card in N24, got: ${fkErrText}`,
        );
        await runSql(
          page,
          `INSERT INTO libros (id, titulo, autor_id, anio) VALUES
            (1, 'Historia del Bit', 1, 2021),
            (2, 'SQL Relacional', 2, 2023),
            (3, 'Claves y Puentes', 1, 2024),
            (4, 'Algebra de Codd', 3, 2022);`,
        );
        await completeCurrentSqlLevel(page);

        // N25: INNER JOIN key matcher + triple JOIN bonus (3★)
        await page.waitForSelector('[data-viz-kind="inner_join_matcher"]', { timeout: 5000 });
        await page.click('[data-viz-step="2"]');
        await runSql(
          page,
          `SELECT l.titulo, a.nombre FROM libros l INNER JOIN autores a ON l.autor_id = a.id WHERE a.pais = 'España';
          SELECT COUNT(*) AS total_autores FROM autores;
          SELECT s.nombre, l.titulo FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id INNER JOIN libros l ON p.libro_id = l.id;`,
        );
        await completeCurrentSqlLevel(page);

        // N26: LEFT JOIN vs INNER JOIN NULL diff toggle + COUNT(l.id) bonus (3★)
        await page.waitForSelector('[data-viz-kind="left_join_null_diff"]', { timeout: 5000 });
        await page.click('[data-viz-mode="inner"]');
        await page.click('[data-viz-mode="left"]');
        await page.waitForSelector(".viz-row-null-kept .sql-null-pill", { timeout: 4000 });
        await runSql(
          page,
          `SELECT a.nombre, l.titulo FROM autores a LEFT JOIN libros l ON a.id = l.autor_id;
          SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;
          SELECT a.nombre, COUNT(l.id) AS total_libros FROM autores a LEFT JOIN libros l ON a.id = l.autor_id GROUP BY a.id, a.nombre;`,
        );
        await completeCurrentSqlLevel(page);

        // N27: Master combo (3★)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          "SELECT s.nombre, COUNT(p.id) AS total FROM socios s LEFT JOIN prestamos p ON s.id = p.socio_id WHERE p.anio >= 2024 GROUP BY s.id, s.nombre HAVING COUNT(p.id) >= 1 ORDER BY total DESC LIMIT 3;",
        );
        await completeCurrentSqlLevel(page);

        // N28: Final Challenge #4 (12/12 milestones -> ★ 84/84!)
        await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
        await runSql(
          page,
          `CREATE TABLE autores (
            id INTEGER PRIMARY KEY,
            nombre TEXT NOT NULL UNIQUE
          );
          CREATE TABLE libros (
            id INTEGER PRIMARY KEY,
            titulo TEXT NOT NULL,
            anio INTEGER CHECK (anio >= 1900),
            autor_id INTEGER NOT NULL,
            disponible INTEGER DEFAULT 1,
            FOREIGN KEY (autor_id) REFERENCES autores(id)
          );
          CREATE TABLE prestamos (
            id INTEGER PRIMARY KEY,
            libro_id INTEGER NOT NULL,
            lector TEXT NOT NULL,
            estado TEXT NOT NULL,
            FOREIGN KEY (libro_id) REFERENCES libros(id)
          );
          INSERT INTO autores (id, nombre) VALUES
            (1, 'Lola Mento'),
            (2, 'Ana Crónica'),
            (3, 'Zacaría Flores');
          INSERT INTO libros (id, titulo, anio, autor_id) VALUES
            (1, 'Cronicas SQL', 2022, 1),
            (2, 'Puentes de Datos', 2023, 1),
            (3, 'Algebra Viva', 2021, 2),
            (4, 'Indices B-Tree', 2024, 2),
            (5, 'Transacciones Zen', 2025, 1);
          INSERT INTO prestamos (id, libro_id, lector, estado) VALUES
            (1, 1, 'Esther Colero', 'activo'),
            (2, 2, 'Aitor Tilla', 'devuelto'),
            (3, 3, 'Elba Lazo', 'activo'),
            (4, 4, 'Armando Bronca', 'devuelto');
          BEGIN;
          UPDATE libros SET anio = 1999 WHERE id = 1;
          ROLLBACK;
          BEGIN;
          INSERT INTO prestamos (id, libro_id, lector, estado) VALUES (5, 5, 'Lola Mento', 'activo');
          UPDATE libros SET disponible = 0 WHERE id = 5;
          COMMIT;
          DELETE FROM prestamos WHERE id = 2;
          SELECT a.nombre, l.titulo FROM autores a INNER JOIN libros l ON a.id = l.autor_id;
          SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;`,
        );
        const n28Count = (await page.locator("[data-milestone-counter]").textContent())?.trim();
        assert(n28Count === "12/12", `Expected N28 12/12 milestones, got: ${n28Count}`);
        await completeCurrentSqlLevel(page, false);

        const globalStars = (await page.locator("#globalStarsBadge").textContent())?.trim();
        assert(globalStars === "★ 84/84", `Expected final badge ★ 84/84, got: ${globalStars}`);

        await page.keyboard.press("Escape");
        await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 4000 });

        // Verify live trilingual switching on N28 with zero console/page/HTTP errors.
        await page.click('#appFooter .flag-btn[data-lang="en"]');
        await page.click('#appFooter .flag-btn[data-lang="fr"]');
        await page.click('#appFooter .flag-btn[data-lang="es"]');

        console.log(
          "[E2E] phase5-worlds4-5 passed (N20–N28, visualizers, aggregate_misuse, FK check, N23 8/8, N28 12/12, ★ 84/84).",
        );
      },
      { assertNoPii: /Lola|Mento/i },
    );
  },
};

if (import.meta.main) {
  runStandaloneSpec(phase5Worlds4And5Spec).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
