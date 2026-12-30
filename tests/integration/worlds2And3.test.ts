/**
 * Real-WASM integration tests for World 2 ("PixelVault" / N08–N15) and
 * World 3 ("Banco Codd" / N16–N19), validating anti-parrot acceptance across
 * two completely distinct custom datasets, dynamic variance seeding, critical
 * error detection + Undo recovery, Policy B Improvement Mode / branch reset,
 * and all challenge milestones (N15: 10/10, N19: 8/8).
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
import { SnapshotManager } from "../../web/src/engine/snapshotManager";
import { getSqlLevel } from "../../web/src/levels/sqlLevelsRegistry";
import {
  computeTableColumnSum,
  type SqlExecutedRecord,
} from "../../web/src/levels/sqlLevelTypes";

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
  label: "Esther Colero (Vinilos / PixelVault)",
  student: { firstName: "Esther", lastName: "Colero", group: "1º DAW" },
  scripts: {
    N08: `CREATE TABLE videojuegos (
      id INTEGER PRIMARY KEY,
      titulo TEXT NOT NULL,
      genero TEXT,
      anio INTEGER,
      precio REAL,
      plataforma TEXT
    );`,
    N09: `INSERT INTO videojuegos (id, titulo, genero, anio, precio, plataforma) VALUES
      (1, 'Galaxy Quest', 'RPG', 1995, 42.50, 'SNES'),
      (2, 'Drift Mania', 'Carreras', 1998, 22.00, 'PS1'),
      (3, 'Shadow Katana', 'Accion', 1991, 16.50, 'MD'),
      (4, 'Cube Logic', 'Puzzle', 1989, 11.90, 'GB');
      SELECT * FROM videojuegos;`,
    N10: `SELECT * FROM videojuegos;
      SELECT titulo, precio FROM videojuegos;
      SELECT titulo, precio FROM videojuegos WHERE precio > 20;
      SELECT titulo, genero FROM videojuegos WHERE genero = 'RPG';`,
    N11: `UPDATE videojuegos SET precio = ROUND(precio * 0.9, 2) WHERE id = 1;
      UPDATE videojuegos SET genero = 'Clasico' WHERE id = 2;`,
    N12: `SELECT * FROM videojuegos WHERE id = 4;
      DELETE FROM videojuegos WHERE id = 4;
      DELETE FROM videojuegos WHERE anio = 1991;`,
    N13: `CREATE TABLE clientes (
      id INTEGER PRIMARY KEY,
      nombre TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      edad INTEGER CHECK (edad >= 14),
      socio_activo INTEGER DEFAULT 1
    );
    INSERT INTO clientes (id, nombre, email, edad) VALUES (99, 'Menor Test', 'menor@test.es', 11);
    INSERT INTO clientes (id, nombre, email, edad) VALUES
      (1, 'Esther Colero', 'esther@test.es', 22),
      (2, 'Lola Mento', 'lola@test.es', 20),
      (3, 'Armando Bronca', 'armando@test.es', 26);`,
    N14: `SELECT titulo, precio FROM videojuegos WHERE precio >= 15 AND anio >= 1990 ORDER BY precio DESC LIMIT 3;
      SELECT titulo FROM videojuegos WHERE titulo LIKE '%Super%';
      SELECT titulo, anio FROM videojuegos WHERE anio BETWEEN 1990 AND 1997;`,
    N15: `CREATE TABLE vinilos (
      id INTEGER PRIMARY KEY,
      album TEXT NOT NULL,
      estilo TEXT NOT NULL,
      precio REAL CHECK (precio > 0),
      codigo TEXT UNIQUE
    );
    INSERT INTO vinilos (id, album, estilo, precio, codigo) VALUES
      (1, 'Edicion Esther Colero', 'Rock', 29.95, 'VN-01'),
      (2, 'Synth Nights', 'Electronica', 24.00, 'VN-02'),
      (3, 'Jazz Retro', 'Jazz', 35.00, 'VN-03'),
      (4, 'Indie Vibes', 'Rock', 19.50, 'VN-04'),
      (5, 'Blues Deluxe', 'Blues', 27.00, 'VN-05');
    SELECT album, precio FROM vinilos WHERE precio >= 20 AND estilo = 'Rock';
    SELECT album FROM vinilos WHERE album LIKE '%Retro%';
    SELECT album, precio FROM vinilos ORDER BY precio DESC LIMIT 2;
    UPDATE vinilos SET precio = 22.00 WHERE id = 2;
    DELETE FROM vinilos WHERE id = 5;
    SELECT DISTINCT estilo FROM vinilos;`,
    N16: `BEGIN;
      UPDATE cuentas SET saldo = saldo + 150 WHERE id = 1;
      INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (1, 'Nomina', 150);
      COMMIT;`,
    N17: `SELECT * FROM cuentas;
      BEGIN;
      UPDATE cuentas SET saldo = 0;
      ROLLBACK;
      BEGIN;
      UPDATE cuentas SET saldo = saldo + 50 WHERE id = 2;
      COMMIT;`,
    N18: `BEGIN;
      UPDATE cuentas SET saldo = saldo - 200 WHERE id = 1;
      UPDATE cuentas SET saldo = saldo + 200 WHERE id = 2;
      SAVEPOINT antes_ajuste;
      UPDATE cuentas SET saldo = saldo - 400 WHERE id = 3;
      ROLLBACK TO antes_ajuste;
      COMMIT;
      SELECT SUM(saldo) FROM cuentas;`,
    N19: `SELECT * FROM cuentas;
      INSERT INTO cuentas (id, titular, tipo, saldo) VALUES (5, 'Esther Colero', 'Ahorro', 500);
      BEGIN;
      UPDATE cuentas SET saldo = 0;
      ROLLBACK;
      BEGIN;
      UPDATE cuentas SET saldo = saldo - 100 WHERE id = 1;
      UPDATE cuentas SET saldo = saldo + 100 WHERE id = 5;
      INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (5, 'Traspaso inicial', 100);
      SAVEPOINT sp_audit;
      DELETE FROM cuentas WHERE id = 4;
      ROLLBACK TO sp_audit;
      COMMIT;`,
  },
};

const DATASET_B: CustomDataset = {
  label: "Aitor Tilla (Comics / Alternative custom schema)",
  student: { firstName: "Aitor", lastName: "Tilla", group: "2º DAM" },
  scripts: {
    N08: `CREATE TABLE videojuegos (
      id INTEGER PRIMARY KEY,
      titulo TEXT NOT NULL,
      genero TEXT,
      anio INTEGER,
      precio REAL,
      stock INTEGER DEFAULT 5
    );`,
    N09: `INSERT INTO videojuegos (id, titulo, genero, anio, precio) VALUES
      (10, 'Omega Racer', 'Arcade', 1986, 14.00),
      (20, 'Mystic Forest', 'Aventura', 1994, 49.99),
      (30, 'Pixel Soccer', 'Deportes', 1999, 29.00),
      (40, 'Retro Pong', 'Clasico', 1978, 9.95);
      SELECT titulo FROM videojuegos;`,
    N10: `SELECT * FROM videojuegos;
      SELECT id, titulo, anio FROM videojuegos;
      SELECT titulo, anio FROM videojuegos WHERE anio < 1990;
      SELECT titulo FROM videojuegos WHERE titulo = 'Mystic Forest';`,
    N11: `UPDATE videojuegos SET precio = 19.50 WHERE id = 10;
      UPDATE videojuegos SET anio = 1995, genero = 'Rol' WHERE id = 20;`,
    N12: `SELECT * FROM videojuegos WHERE id = 40;
      DELETE FROM videojuegos WHERE id = 40;
      DELETE FROM videojuegos WHERE precio > 40;`,
    N13: `CREATE TABLE clientes (
      id INTEGER PRIMARY KEY,
      nombre TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      edad INTEGER CHECK (edad >= 16),
      puntos INTEGER DEFAULT 0
    );
    INSERT INTO clientes (id, nombre, email, edad) VALUES (1, 'Aitor Tilla', 'aitor@shop.test', 25);
    INSERT INTO clientes (id, nombre, email, edad) VALUES (2, 'Dup Mail', 'aitor@shop.test', 30);
    INSERT INTO clientes (id, nombre, email, edad) VALUES (3, 'Elba Lazo', 'elba@shop.test', 21);
    INSERT INTO clientes (id, nombre, email, edad) VALUES (4, 'Zoila Guerra', 'zoila@shop.test', 29);`,
    N14: `SELECT titulo, precio FROM videojuegos WHERE anio >= 1985 OR precio > 20 ORDER BY precio DESC LIMIT 4;
      SELECT titulo FROM videojuegos WHERE titulo LIKE '%Pixel%';
      SELECT titulo, genero FROM videojuegos WHERE genero IN ('Arcade', 'Deportes');`,
    N15: `CREATE TABLE comics (
      id INTEGER PRIMARY KEY,
      titulo TEXT NOT NULL,
      editorial TEXT NOT NULL,
      precio REAL CHECK (precio > 0),
      isbn TEXT UNIQUE
    );
    INSERT INTO comics (id, titulo, editorial, precio, isbn) VALUES
      (11, 'Aventuras de Aitor Tilla', 'Nova', 15.00, 'ISBN-1'),
      (12, 'Galaxia Zero', 'Estrella', 12.50, 'ISBN-2'),
      (13, 'Cyber Pulpo', 'Nova', 18.00, 'ISBN-3'),
      (14, 'Tinta Antigua', 'Clasica', 9.95, 'ISBN-4'),
      (15, 'Nebula 99', 'Estrella', 22.00, 'ISBN-5');
    SELECT titulo, precio FROM comics WHERE editorial = 'Nova' OR precio > 20;
    SELECT titulo FROM comics WHERE precio BETWEEN 10 AND 18;
    SELECT titulo FROM comics ORDER BY precio ASC LIMIT 3;
    UPDATE comics SET precio = 16.50 WHERE id = 11;
    DELETE FROM comics WHERE id = 14;
    SELECT DISTINCT editorial FROM comics;`,
    N16: `BEGIN;
      UPDATE cuentas SET saldo = saldo + 300 WHERE id = 3;
      INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (3, 'Abono extra', 300);
      COMMIT;`,
    N17: `SELECT id, titular, saldo FROM cuentas;
      BEGIN;
      DELETE FROM movimientos;
      DELETE FROM cuentas;
      ROLLBACK;
      BEGIN;
      UPDATE cuentas SET saldo = saldo + 25 WHERE id = 4;
      COMMIT;`,
    N18: `BEGIN;
      UPDATE cuentas SET saldo = saldo - 150 WHERE id = 2;
      UPDATE cuentas SET saldo = saldo + 150 WHERE id = 4;
      SAVEPOINT punto_seguro;
      UPDATE cuentas SET saldo = 0 WHERE id = 1;
      ROLLBACK TO punto_seguro;
      COMMIT;
      SELECT SUM(saldo) FROM cuentas;`,
    N19: `SELECT titular, saldo FROM cuentas;
      INSERT INTO cuentas (id, titular, tipo, saldo) VALUES (9, 'Aitor Tilla', 'Corriente', 750);
      BEGIN;
      DELETE FROM cuentas;
      ROLLBACK;
      BEGIN;
      UPDATE cuentas SET saldo = saldo - 250 WHERE id = 2;
      UPDATE cuentas SET saldo = saldo + 250 WHERE id = 9;
      INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (9, 'Apertura', 250);
      SAVEPOINT sp_final;
      UPDATE cuentas SET saldo = saldo - 999 WHERE id = 3;
      ROLLBACK TO sp_final;
      COMMIT;`,
  },
};

const ALL_LEVEL_IDS: readonly LevelId[] = [
  "N08",
  "N09",
  "N10",
  "N11",
  "N12",
  "N13",
  "N14",
  "N15",
  "N16",
  "N17",
  "N18",
  "N19",
];

describe("Worlds 2 & 3 integration (real sql.js WASM, anti-parrot)", () => {
  for (const dataset of [DATASET_A, DATASET_B]) {
    test(`achieves 3/3 stars across N08–N19 with ${dataset.label}`, async () => {
      const mgr = new SnapshotManager();
      for (const levelId of ALL_LEVEL_IDS) {
        const res = await runSqlLevel(mgr, levelId, dataset.student, dataset.scripts[levelId]!);
        expect(
          res.stars,
          `${dataset.label} failed ${levelId}: ${res.completedCount}/${res.totalCount}, critical=${res.criticalErrors.join(",")}, state=${JSON.stringify(res.milestonesState)}`,
        ).toBe(3);
        expect(res.bonusCompleted).toBe(true);
        if (levelId === "N15") {
          expect(res.completedCount).toBe(10);
          expect(res.totalCount).toBe(10);
        }
        if (levelId === "N19") {
          expect(res.completedCount).toBe(8);
          expect(res.totalCount).toBe(8);
          const totalSum = computeTableColumnSum(
            mgr.getActiveSession()!.getTableData("cuentas"),
            "saldo",
          );
          expect(totalSum).toBeGreaterThan(2000);
        }
      }
      mgr.closeActiveSession();
    });
  }

  test("N10 seeds 2 retro classics when N09 rows share identical price and year", async () => {
    const mgr = new SnapshotManager();
    const student: StudentProfile = { firstName: "Lola", lastName: "Mento", group: "1º DAW" };
    await runSqlLevel(
      mgr,
      "N08",
      student,
      "CREATE TABLE videojuegos (id INTEGER PRIMARY KEY, titulo TEXT, genero TEXT, anio INTEGER, precio REAL);",
    );
    await runSqlLevel(
      mgr,
      "N09",
      student,
      `INSERT INTO videojuegos (id, titulo, genero, anio, precio) VALUES
        (1, 'Clone A', 'Arcade', 1990, 20),
        (2, 'Clone B', 'Arcade', 1990, 20),
        (3, 'Clone C', 'Arcade', 1990, 20),
        (4, 'Clone D', 'Arcade', 1990, 20);`,
    );
    const n10Session = await mgr.openLevel("N10", "initial", getSqlLevel("N10").seedFn);
    expect(n10Session!.getTableData("videojuegos").rows.length).toBe(6);
    mgr.closeActiveSession();
  });

  test("N11 flags UPDATE without WHERE, restores exact rows on undo, and caps stars at 1", async () => {
    const mgr = new SnapshotManager();
    const student: StudentProfile = { firstName: "Armando", lastName: "Bronca", group: "1º DAW" };
    await runSqlLevel(mgr, "N08", student, DATASET_A.scripts.N08!);
    await runSqlLevel(mgr, "N09", student, DATASET_A.scripts.N09!);
    await runSqlLevel(mgr, "N10", student, DATASET_A.scripts.N10!);

    const session = await mgr.openLevel("N11", "initial", getSqlLevel("N11").seedFn);
    const originalRows = session!.getTableData("videojuegos").rows;
    const badRes = mgr.executeWithUndo("UPDATE videojuegos SET precio = 1;");
    expect(badRes.criticalErrors).toContain("write_without_where");
    expect(mgr.getActiveSession()!.getTableData("videojuegos").rows.every((r) => r[4] === 1)).toBe(
      true,
    );

    const undone = await mgr.undoLastStatement();
    expect(undone).toBe(true);
    expect(mgr.getActiveSession()!.getTableData("videojuegos").rows).toEqual(originalRows);

    const stars = evaluateSqlGuidedStars({
      allCoreMissionsCompleted: true,
      bonusCompleted: true,
      hintsUsed: 0,
      revealedSolution: false,
      criticalErrorCount: badRes.criticalErrors.length,
    });
    expect(stars).toBe(1);
    mgr.closeActiveSession();
  });

  test("Policy B: improve leaves downstream intact; branch_reset clears downstream M2 only", async () => {
    const mgr = new SnapshotManager();
    const student: StudentProfile = { firstName: "Elba", lastName: "Lazo", group: "1º DAW" };
    await runSqlLevel(mgr, "N08", student, DATASET_A.scripts.N08!);
    await runSqlLevel(mgr, "N09", student, DATASET_A.scripts.N09!);
    await runSqlLevel(mgr, "N10", student, DATASET_A.scripts.N10!);
    await runSqlLevel(mgr, "N15", student, DATASET_A.scripts.N15!);

    const n10ExitBefore = mgr.getSlot("N10").exitSnapshot;
    const n15ExitBefore = mgr.getSlot("N15").exitSnapshot;
    expect(n10ExitBefore).not.toBeNull();
    expect(n15ExitBefore).not.toBeNull();

    // Replay N09 in improve mode -> downstream untouched.
    await runSqlLevel(mgr, "N09", student, "SELECT * FROM videojuegos;", "improve");
    expect(mgr.getSlot("N10").exitSnapshot).toEqual(n10ExitBefore);
    expect(mgr.getSlot("N15").exitSnapshot).toEqual(n15ExitBefore);

    // Branch reset on N09 -> clears N10 (world_chain) while keeping N15 (clean_db).
    await runSqlLevel(mgr, "N09", student, "SELECT * FROM videojuegos;", "branch_reset");
    expect(mgr.getSlot("N10").exitSnapshot).toBeNull();
    expect(mgr.getSlot("N15").exitSnapshot).toEqual(n15ExitBefore);
    mgr.closeActiveSession();
  });
});
