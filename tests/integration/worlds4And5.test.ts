/**
 * Real-WASM integration tests for World 4 ("Arena Estadística" / N20–N23) and
 * World 5 ("Alejandría" / N24–N28), verifying anti-parrot acceptance across two
 * completely distinct custom datasets, `aggregate_misuse` translation in N22,
 * `PRAGMA foreign_keys = ON` enforcement & `ON DELETE RESTRICT/CASCADE` in N24,
 * `COUNT(l.id)` vs `COUNT(*)` accuracy in N26, and all challenge milestones
 * (`N23`: 8/8, `N28`: 12/12).
 */

import { describe, expect, test } from "bun:test";
import type { LevelId } from "../../shared/curriculumManifest";
import { splitSqlStatements } from "../../web/src/domain/sqlClauseInspector";
import {
  evaluateChallengeStars,
  evaluateSqlGuidedStars,
} from "../../web/src/domain/starsEvaluator";
import type { AttemptMode, StudentProfile } from "../../web/src/domain/types";
import { evaluateMilestones } from "../../web/src/engine/milestoneEvaluator";
import { verifyForeignKeysClean } from "../../web/src/engine/semanticValidator";
import { SnapshotManager } from "../../web/src/engine/snapshotManager";
import { getSqlLevel } from "../../web/src/levels/sqlLevelsRegistry";
import type { SqlExecutedRecord } from "../../web/src/levels/sqlLevelTypes";

interface RunLevelResult {
  readonly stars: 0 | 1 | 2 | 3;
  readonly completedCount: number;
  readonly totalCount: number;
  readonly bonusCompleted: boolean;
  readonly criticalErrors: readonly string[];
  readonly milestonesState: Readonly<Record<string, boolean>>;
}

async function runSqlLevel(
  mgr: SnapshotManager,
  levelId: LevelId,
  student: StudentProfile,
  sqlScript: string,
  mode: AttemptMode = "initial",
): Promise<RunLevelResult> {
  const def = getSqlLevel(levelId);
  const session = await mgr.openLevel(levelId, mode, def.seedFn);
  expect(session).not.toBeNull();

  const entrySnapshot = session!.getAllTablesSnapshot();
  const txTracker = mgr.getTransactionTracker();
  const history: SqlExecutedRecord[] = [];
  const criticalErrors: string[] = [];
  let milestonesState: Record<string, boolean> = {};

  const evalAll = () => {
    const evalCtx = {
      session: mgr.getActiveSession()!,
      entrySnapshot,
      student,
      transactionStatus: txTracker.getStatus(),
      executedHistory: history,
      criticalErrors,
    };
    const res = evaluateMilestones(
      def.missions.map((m) => ({
        id: m.id,
        isBonus: m.isBonus,
        sticky: m.sticky,
        evaluate: () => m.evaluate(evalCtx),
      })),
      {
        session: mgr.getActiveSession()!,
        student,
        transactionStatus: txTracker.getStatus(),
        executedHistory: history,
        criticalErrors,
      },
      milestonesState,
    );
    milestonesState = { ...res.milestonesState };
    return res;
  };

  for (const stmt of splitSqlStatements(sqlScript)) {
    const wasInTxBefore = txTracker.getStatus().inTransaction;
    const res = mgr.executeWithUndo(stmt, {
      lang: "es",
      allowWriteWithoutWhere: def.allowWriteWithoutWhere,
    });
    const analysis = res.analyses[0]!;
    const lastRes = res.results[res.results.length - 1];
    history.push({
      ts: new Date().toISOString(),
      sql: stmt,
      ok: res.ok,
      rowsAffected: res.totalRowsAffected,
      analysis,
      ...(lastRes
        ? { resultRowCount: lastRes.values.length, resultColumnCount: lastRes.columns.length }
        : {}),
      wasInTransaction:
        wasInTxBefore ||
        analysis.isBeginTransaction ||
        analysis.commandType === "SAVEPOINT" ||
        txTracker.getStatus().inTransaction,
      ...(res.error ? { errorCode: res.error.category } : {}),
      criticalErrors: res.criticalErrors,
    });
    criticalErrors.push(...res.criticalErrors);
    evalAll();
  }

  const milestoneRes = evalAll();
  const allCoreDone = def.missions
    .filter((m) => !m.isBonus)
    .every((m) => Boolean(milestoneRes.milestonesState[m.id]));

  const stars =
    def.kind === "challenge"
      ? evaluateChallengeStars({
          levelId,
          completedCount: milestoneRes.completedCount,
          bonusMilestoneCompleted: milestoneRes.bonusCompleted,
          revealedSolution: false,
        })
      : evaluateSqlGuidedStars({
          allCoreMissionsCompleted: allCoreDone,
          bonusCompleted: milestoneRes.bonusCompleted,
          hintsUsed: 0,
          revealedSolution: false,
          criticalErrorCount: criticalErrors.length,
        });

  mgr.completeLevel(levelId, mode);
  return {
    stars,
    completedCount: milestoneRes.completedCount,
    totalCount: milestoneRes.totalCount,
    bonusCompleted: milestoneRes.bonusCompleted,
    criticalErrors,
    milestonesState: milestoneRes.milestonesState,
  };
}

interface CustomDataset {
  readonly label: string;
  readonly student: StudentProfile;
  readonly scripts: Readonly<Record<string, string>>;
}

const DATASET_A: CustomDataset = {
  label: "Esther Colero (autores/libros/prestamos)",
  student: { firstName: "Esther", lastName: "Colero", group: "1º DAW" },
  scripts: {
    N20: `SELECT COUNT(*) AS total_partidas, SUM(puntos) AS total_puntos, ROUND(AVG(puntos), 2) AS media_puntos, MIN(puntos) AS min_pts, MAX(puntos) AS max_pts FROM partidas WHERE oficial = 1;`,
    N21: `SELECT equipo, COUNT(*) AS partidas FROM partidas GROUP BY equipo;
      SELECT jugador, SUM(puntos) AS total_puntos FROM partidas GROUP BY jugador ORDER BY total_puntos DESC;
      SELECT mapa, ROUND(AVG(puntos), 2) AS media_puntos FROM partidas GROUP BY mapa ORDER BY media_puntos DESC;`,
    N22: `SELECT equipo, COUNT(*) AS partidas FROM partidas GROUP BY equipo HAVING COUNT(*) >= 5;
      SELECT mapa, ROUND(AVG(puntos), 2) AS media_puntos FROM partidas WHERE oficial = 1 GROUP BY mapa HAVING AVG(puntos) > 60 ORDER BY media_puntos DESC LIMIT 2;`,
    N23: `INSERT INTO partidas (id, jugador, equipo, mapa, puntos, asistencias, oficial, fecha) VALUES
      (41, 'Esther Colero', 'Pixel Wolves', 'SkyVault', 91, 9, 1, '2026-03-20'),
      (42, 'Esther Colero', 'Pixel Wolves', 'CyberDock', 87, 8, 1, '2026-03-21');
      SELECT COUNT(*) AS total_partidas, ROUND(AVG(puntos), 2) AS media_global FROM partidas;
      SELECT equipo, SUM(puntos) AS total_puntos FROM partidas GROUP BY equipo ORDER BY total_puntos DESC LIMIT 3;
      SELECT mapa, COUNT(*) AS oficiales FROM partidas WHERE oficial = 1 GROUP BY mapa;
      SELECT jugador, COUNT(*) AS jugadas FROM partidas GROUP BY jugador HAVING COUNT(*) >= 3;
      SELECT equipo, COUNT(*) AS jugadas, ROUND(AVG(puntos), 2) AS media FROM partidas WHERE oficial = 1 GROUP BY equipo HAVING AVG(puntos) > 65 ORDER BY media DESC;`,
    N24: `CREATE TABLE libros (
      id INTEGER PRIMARY KEY,
      titulo TEXT NOT NULL,
      autor_id INTEGER NOT NULL,
      anio INTEGER,
      FOREIGN KEY (autor_id) REFERENCES autores(id) ON DELETE RESTRICT
    );
    INSERT INTO libros (id, titulo, autor_id, anio) VALUES (99, 'Libro Huerfano', 999, 2025);
    INSERT INTO libros (id, titulo, autor_id, anio) VALUES
      (1, 'Historia del Bit', 1, 2021),
      (2, 'SQL Relacional', 2, 2023),
      (3, 'Claves y Puentes', 1, 2024),
      (4, 'Algebra de Codd', 3, 2022);`,
    N25: `SELECT l.titulo, a.nombre FROM libros l INNER JOIN autores a ON l.autor_id = a.id WHERE a.pais = 'España';
      SELECT COUNT(*) AS total_autores FROM autores;
      SELECT s.nombre, l.titulo FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id INNER JOIN libros l ON p.libro_id = l.id;`,
    N26: `SELECT a.nombre, l.titulo FROM autores a LEFT JOIN libros l ON a.id = l.autor_id;
      SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;
      SELECT a.nombre, COUNT(l.id) AS total_libros FROM autores a LEFT JOIN libros l ON a.id = l.autor_id GROUP BY a.id, a.nombre;`,
    N27: `SELECT s.nombre, COUNT(p.id) AS total FROM socios s LEFT JOIN prestamos p ON s.id = p.socio_id WHERE p.anio >= 2024 GROUP BY s.id, s.nombre HAVING COUNT(p.id) >= 1 ORDER BY total DESC LIMIT 3;`,
    N28: `CREATE TABLE autores (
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
      (1, 'Esther Colero'),
      (2, 'Ana Crónica'),
      (3, 'Zacaría Flores');
    INSERT INTO libros (id, titulo, anio, autor_id) VALUES
      (1, 'Cronicas SQL', 2022, 1),
      (2, 'Puentes de Datos', 2023, 1),
      (3, 'Algebra Viva', 2021, 2),
      (4, 'Indices B-Tree', 2024, 2),
      (5, 'Transacciones Zen', 2025, 1);
    INSERT INTO prestamos (id, libro_id, lector, estado) VALUES
      (1, 1, 'Aitor Tilla', 'activo'),
      (2, 2, 'Lola Mento', 'devuelto'),
      (3, 3, 'Elba Lazo', 'activo'),
      (4, 4, 'Armando Bronca', 'devuelto');
    BEGIN;
    UPDATE libros SET anio = 1999 WHERE id = 1;
    ROLLBACK;
    BEGIN;
    INSERT INTO prestamos (id, libro_id, lector, estado) VALUES (5, 5, 'Esther Colero', 'activo');
    UPDATE libros SET disponible = 0 WHERE id = 5;
    COMMIT;
    DELETE FROM prestamos WHERE id = 2;
    SELECT a.nombre, l.titulo FROM autores a INNER JOIN libros l ON a.id = l.autor_id;
    SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;`,
  },
};

const DATASET_B: CustomDataset = {
  label: "Aitor Tilla (custom book IDs + editoriales/comics/lectores)",
  student: { firstName: "Aitor", lastName: "Tilla", group: "2º DAM" },
  scripts: {
    N20: `SELECT COUNT(puntos) AS n_partidas, SUM(asistencias) AS total_asist FROM partidas;
      SELECT ROUND(AVG(puntos), 1) AS promedio FROM partidas;
      SELECT MIN(puntos) AS peor, MAX(puntos) AS mejor FROM partidas;
      SELECT COUNT(*) AS oficiales, AVG(puntos) AS media, MAX(puntos) AS pico FROM partidas WHERE oficial = 1;`,
    N21: `SELECT equipo, COUNT(id) AS num FROM partidas GROUP BY equipo ORDER BY num DESC;
      SELECT jugador, SUM(puntos) AS suma_pts FROM partidas GROUP BY jugador;
      SELECT mapa, AVG(puntos) AS avg_pts FROM partidas GROUP BY mapa ORDER BY avg_pts DESC;`,
    N22: `SELECT equipo, COUNT(*) AS total FROM partidas GROUP BY equipo HAVING COUNT(*) >= 9;
      SELECT mapa, AVG(puntos) AS media FROM partidas GROUP BY mapa HAVING AVG(puntos) > 62;
      SELECT equipo, ROUND(AVG(puntos), 1) AS media FROM partidas WHERE oficial = 1 GROUP BY equipo HAVING AVG(puntos) > 55 ORDER BY media DESC LIMIT 3;`,
    N23: `INSERT INTO partidas (id, jugador, equipo, mapa, puntos, asistencias, oficial, fecha) VALUES
      (101, 'Aitor Tilla', 'Neon Falcons', 'NeoArena', 85, 7, 1, '2026-03-22'),
      (102, 'Aitor Tilla', 'Neon Falcons', 'SkyVault', 89, 9, 1, '2026-03-23');
      SELECT COUNT(*) AS total, AVG(puntos) AS media FROM partidas;
      SELECT equipo, SUM(puntos) AS suma FROM partidas GROUP BY equipo ORDER BY suma DESC LIMIT 3;
      SELECT mapa, AVG(puntos) AS media FROM partidas WHERE oficial = 1 GROUP BY mapa;
      SELECT equipo, AVG(puntos) AS media FROM partidas GROUP BY equipo HAVING AVG(puntos) > 50;
      SELECT jugador, COUNT(*) AS partidos FROM partidas GROUP BY jugador HAVING COUNT(*) >= 3;
      SELECT equipo, COUNT(*) AS n, SUM(puntos) AS s FROM partidas WHERE oficial = 1 GROUP BY equipo HAVING COUNT(*) >= 5 ORDER BY s DESC;`,
    N24: `CREATE TABLE libros (
      id INTEGER PRIMARY KEY,
      titulo TEXT NOT NULL,
      autor_id INTEGER NOT NULL,
      anio INTEGER,
      FOREIGN KEY (autor_id) REFERENCES autores(id) ON DELETE CASCADE
    );
    INSERT INTO libros (id, titulo, autor_id, anio) VALUES (777, 'Sin Autor', 888, 2020);
    INSERT INTO libros (id, titulo, autor_id, anio) VALUES
      (10, 'Cronicas 10', 1, 2020),
      (20, 'Cronicas 20', 2, 2021),
      (30, 'Cronicas 30', 3, 2022),
      (40, 'Cronicas 40', 4, 2023),
      (50, 'Cronicas 50', 5, 2024);`,
    N25: `SELECT l.titulo, a.nombre FROM libros AS l INNER JOIN autores AS a ON l.autor_id = a.id;
      SELECT l.titulo, a.nombre FROM libros l INNER JOIN autores a ON l.autor_id = a.id WHERE a.pais = 'México';
      SELECT COUNT(*) AS emparejados FROM libros l INNER JOIN autores a ON l.autor_id = a.id;
      SELECT s.nombre, l.titulo FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id INNER JOIN libros l ON p.libro_id = l.id;`,
    N26: `SELECT a.nombre, l.titulo FROM autores a LEFT JOIN libros l ON a.id = l.autor_id;
      SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;
      SELECT s.nombre, COUNT(p.id) AS total_prestamos FROM socios s LEFT JOIN prestamos p ON s.id = p.socio_id GROUP BY s.id, s.nombre;`,
    N27: `SELECT a.nombre, COUNT(l.id) AS libros FROM autores a INNER JOIN libros l ON a.id = l.autor_id GROUP BY a.id, a.nombre;
      SELECT s.nombre, COUNT(p.id) AS prestamos_2025 FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id WHERE p.anio = 2025 GROUP BY s.id, s.nombre;
      SELECT s.nombre, COUNT(p.id) AS activos FROM socios s LEFT JOIN prestamos p ON s.id = p.socio_id WHERE p.devuelto = 0 OR p.devuelto = 1 GROUP BY s.id, s.nombre HAVING COUNT(p.id) >= 1 ORDER BY activos DESC LIMIT 3;`,
    N28: `CREATE TABLE editoriales (
      id INTEGER PRIMARY KEY,
      nombre TEXT NOT NULL UNIQUE
    );
    CREATE TABLE comics (
      id INTEGER PRIMARY KEY,
      titulo TEXT NOT NULL,
      paginas INTEGER CHECK (paginas > 0),
      editorial_id INTEGER NOT NULL,
      FOREIGN KEY (editorial_id) REFERENCES editoriales(id)
    );
    CREATE TABLE lectores (
      id INTEGER PRIMARY KEY,
      nombre TEXT NOT NULL,
      comic_id INTEGER NOT NULL,
      FOREIGN KEY (comic_id) REFERENCES comics(id)
    );
    INSERT INTO editoriales (id, nombre) VALUES
      (1, 'Ediciones Tilla'),
      (2, 'Nova Comix'),
      (3, 'Vinetas Sur');
    INSERT INTO comics (id, titulo, paginas, editorial_id) VALUES
      (10, 'Bit Hero', 64, 1),
      (20, 'Pixel War', 96, 1),
      (30, 'Data Mage', 120, 2),
      (40, 'Query Knight', 80, 2),
      (50, 'Index Guard', 72, 1);
    INSERT INTO lectores (id, nombre, comic_id) VALUES
      (1, 'Aitor Tilla', 10),
      (2, 'Lola Mento', 20),
      (3, 'Susana Torio', 30),
      (4, 'Zoila Guerra', 40);
    BEGIN;
    UPDATE comics SET paginas = 200 WHERE id = 10;
    ROLLBACK;
    BEGIN;
    INSERT INTO lectores (id, nombre, comic_id) VALUES (5, 'Helen Chufe', 50);
    UPDATE comics SET paginas = 74 WHERE id = 50;
    COMMIT;
    DELETE FROM lectores WHERE id = 2;
    SELECT e.nombre, c.titulo FROM editoriales e INNER JOIN comics c ON e.id = c.editorial_id;
    SELECT e.nombre, COUNT(c.id) AS total FROM editoriales e LEFT JOIN comics c ON e.id = c.editorial_id GROUP BY e.id, e.nombre HAVING COUNT(c.id) >= 1;`,
  },
};

const ALL_LEVEL_IDS: readonly LevelId[] = [
  "N20",
  "N21",
  "N22",
  "N23",
  "N24",
  "N25",
  "N26",
  "N27",
  "N28",
];

describe("Worlds 4 & 5 integration (real sql.js WASM, anti-parrot)", () => {
  for (const dataset of [DATASET_A, DATASET_B]) {
    test(`achieves 3/3 stars across N20–N28 with ${dataset.label}`, async () => {
      const mgr = new SnapshotManager();
      for (const levelId of ALL_LEVEL_IDS) {
        const res = await runSqlLevel(mgr, levelId, dataset.student, dataset.scripts[levelId]!);
        expect(
          res.stars,
          `${dataset.label} failed ${levelId}: ${res.completedCount}/${res.totalCount}, critical=${res.criticalErrors.join(",")}, state=${JSON.stringify(res.milestonesState)}`,
        ).toBe(3);
        expect(res.bonusCompleted).toBe(true);
        if (levelId === "N23") {
          expect(res.completedCount).toBe(8);
          expect(res.totalCount).toBe(8);
        }
        if (levelId === "N28") {
          expect(res.completedCount).toBe(12);
          expect(res.totalCount).toBe(12);
          expect(verifyForeignKeysClean(mgr.getActiveSession()!)).toBe(true);
        }
      }
      mgr.closeActiveSession();
    });
  }

  test("N22 translates WHERE COUNT(*) > 2 into aggregate_misuse error", async () => {
    const mgr = new SnapshotManager();
    await mgr.openLevel("N22", "initial", getSqlLevel("N22").seedFn);
    const bad = mgr.executeWithUndo("SELECT equipo FROM partidas WHERE COUNT(*) > 2 GROUP BY equipo;");
    expect(bad.ok).toBe(false);
    expect(bad.error?.category).toBe("aggregate_misuse");
    mgr.closeActiveSession();
  });

  test("N24 enforces foreign_key_constraint rejection and N26 contrasts COUNT(l.id) vs COUNT(*)", async () => {
    const mgr = new SnapshotManager();
    const student: StudentProfile = { firstName: "Zoila", lastName: "Guerra", group: "1º DAW" };
    await runSqlLevel(mgr, "N24", student, DATASET_A.scripts.N24!);

    const n24Session = mgr.getActiveSession()!;
    const orphanRes = n24Session.execute(
      "INSERT INTO libros (id, titulo, autor_id, anio) VALUES (500, 'Bad', 999, 2025);",
    );
    expect(orphanRes.ok).toBe(false);
    expect(orphanRes.error?.category).toBe("foreign_key_constraint");

    const n26Session = await mgr.openLevel("N26", "initial", getSqlLevel("N26").seedFn);
    const countCompare = n26Session!.execute(
      `SELECT a.nombre, COUNT(*) AS wrong_cnt, COUNT(l.id) AS exact_cnt
       FROM autores a LEFT JOIN libros l ON a.id = l.autor_id
       WHERE a.id = 5
       GROUP BY a.id, a.nombre;`,
    );
    expect(countCompare.ok).toBe(true);
    const row = countCompare.results[0]!.values[0]!;
    expect(row[1]).toBe(1);
    expect(row[2]).toBe(0);
    mgr.closeActiveSession();
  });
});
