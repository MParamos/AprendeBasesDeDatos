/**
 * Real SQLite WASM (`sql.js`) integration tests covering:
 * - `PRAGMA foreign_keys = ON` enforcement and orphan blocking
 * - DDL, `STRICT` vs. non-`STRICT` soft type warnings, constraints (`PK/NOT NULL/UNIQUE/CHECK/DEFAULT`)
 * - Disposable `testConstraintRejects` validation without polluting live DB
 * - `UPDATE`/`DELETE` without `WHERE` critical flag + `undoLastStatement()` recovery
 * - Real `BEGIN` / `COMMIT` / `ROLLBACK` / `SAVEPOINT` / `ROLLBACK TO` + `TransactionTracker`
 * - Policy A + B isolation (`improve` leaves later world levels untouched; `branch_reset` resets only downstream chain)
 * - Milestone evaluator with sticky rollback, clean FK check, and humorous student signature (`Esther Colero`)
 */

import { describe, expect, test } from "bun:test";
import { evaluateMilestones } from "../../web/src/engine/milestoneEvaluator";
import {
  diffTableSnapshots,
  hasColumns,
  hasConstraintInSchema,
  testConstraintRejects,
  verifyForeignKeysClean,
  verifyNumericInvariant,
  verifyRowCount,
  verifyStudentSignatureInDb,
} from "../../web/src/engine/semanticValidator";
import { SnapshotManager } from "../../web/src/engine/snapshotManager";
import { SqlDatabaseSession } from "../../web/src/engine/sqlJsRuntime";
import { TransactionTracker } from "../../web/src/engine/transactionTracker";

describe("sql.js WASM engine integration", () => {
  test("enforces PRAGMA foreign_keys = ON and validates constraints without polluting live DB", async () => {
    const db = await SqlDatabaseSession.createEmpty();
    try {
      expect(db.isForeignKeysEnabled()).toBe(true);

      const ddl = db.execute(`
        CREATE TABLE autores (
          id INTEGER PRIMARY KEY,
          nombre TEXT NOT NULL UNIQUE
        );
        CREATE TABLE libros (
          id INTEGER PRIMARY KEY,
          titulo TEXT NOT NULL,
          paginas INTEGER CHECK (paginas > 0),
          copias INTEGER DEFAULT 1,
          autor_id INTEGER NOT NULL,
          FOREIGN KEY (autor_id) REFERENCES autores(id)
        );
      `);
      expect(ddl.ok).toBe(true);
      expect(hasColumns(db, "libros", ["id", "titulo", "paginas", "autor_id"])).toBe(true);
      expect(hasConstraintInSchema(db, "libros", "FOREIGN KEY")).toBe(true);
      expect(hasConstraintInSchema(db, "libros", "CHECK")).toBe(true);

      expect(db.execute("INSERT INTO autores (id, nombre) VALUES (1, 'Esther Colero');").ok).toBe(true);
      const orphan = db.execute(
        "INSERT INTO libros (titulo, paginas, autor_id) VALUES ('Ghost Book', 120, 999);",
        { lang: "en" },
      );
      expect(orphan.ok).toBe(false);
      expect(orphan.error?.category).toBe("foreign_key_constraint");

      expect(
        await testConstraintRejects(
          db,
          "INSERT INTO libros (titulo, paginas, autor_id) VALUES ('Zero Pages', 0, 1);",
        ),
      ).toBe(true);
      expect(verifyRowCount(db, "libros", 0, 0)).toBe(true);

      const validInsert = db.execute(
        "INSERT INTO libros (titulo, paginas, autor_id) VALUES ('SQL Adventures', 240, 1);",
      );
      expect(validInsert.ok).toBe(true);
      expect(verifyForeignKeysClean(db)).toBe(true);
      expect(verifyStudentSignatureInDb(db, { firstName: "Esther", lastName: "Colero", group: "1º DAW" })).toBe(true);
    } finally {
      db.close();
    }
  });

  test("distinguishes STRICT type rejection from non-STRICT pedagogical warning", async () => {
    const db = await SqlDatabaseSession.createEmpty();
    try {
      db.execute(`
        CREATE TABLE loose_items (id INTEGER PRIMARY KEY, qty INTEGER);
        CREATE TABLE strict_items (id INTEGER PRIMARY KEY, qty INTEGER) STRICT;
      `);

      const soft = db.execute("INSERT INTO loose_items (id, qty) VALUES (1, 'many');", { lang: "es" });
      expect(soft.ok).toBe(true);
      expect(soft.warnings.some((w) => w.code === "soft_type_mismatch")).toBe(true);

      const strict = db.execute("INSERT INTO strict_items (id, qty) VALUES (1, 'many');", { lang: "es" });
      expect(strict.ok).toBe(false);
      expect(strict.error?.category).toBe("strict_type_mismatch");
    } finally {
      db.close();
    }
  });

  test("tracks transactions, SAVEPOINT / ROLLBACK TO, and sum invariant accurately", async () => {
    const db = await SqlDatabaseSession.createEmpty();
    const tracker = new TransactionTracker();
    try {
      db.execute(`
        CREATE TABLE cuentas (id INTEGER PRIMARY KEY, titular TEXT, saldo REAL);
        INSERT INTO cuentas (id, titular, saldo) VALUES (1, 'Aitor Tilla', 500), (2, 'Lola Mento', 300);
      `);
      expect(verifyNumericInvariant(db, "SELECT SUM(saldo) FROM cuentas;", 800)).toBe(true);

      tracker.executeTracked(db, "BEGIN;");
      expect(tracker.getStatus().inTransaction).toBe(true);

      tracker.executeTracked(db, "UPDATE cuentas SET saldo = saldo - 100 WHERE id = 1;");
      tracker.executeTracked(db, "UPDATE cuentas SET saldo = saldo + 100 WHERE id = 2;");
      expect(tracker.getStatus().pendingChangeCount).toBe(2);
      expect(tracker.getPendingDiff(db)[0]?.updatedCount).toBe(2);

      tracker.executeTracked(db, "SAVEPOINT before_oops;");
      tracker.executeTracked(db, "UPDATE cuentas SET saldo = 0;", { allowWriteWithoutWhere: true });
      expect(verifyNumericInvariant(db, "SELECT SUM(saldo) FROM cuentas;", 0)).toBe(true);

      tracker.executeTracked(db, "ROLLBACK TO before_oops;");
      expect(verifyNumericInvariant(db, "SELECT SUM(saldo) FROM cuentas;", 800)).toBe(true);

      tracker.executeTracked(db, "COMMIT;");
      expect(tracker.getStatus().inTransaction).toBe(false);
      expect(verifyNumericInvariant(db, "SELECT saldo FROM cuentas WHERE id = 1;", 400)).toBe(true);
      expect(verifyNumericInvariant(db, "SELECT saldo FROM cuentas WHERE id = 2;", 400)).toBe(true);
    } finally {
      db.close();
    }
  });

  test("enforces Policy A+B isolation, undo recovery, and selective branch reset", async () => {
    const mgr = new SnapshotManager();
    try {
      // N08 -> create table
      await mgr.openLevel("N08", "initial");
      expect(
        mgr.executeWithUndo("CREATE TABLE videojuegos (id INTEGER PRIMARY KEY, titulo TEXT, precio REAL);").ok,
      ).toBe(true);
      mgr.completeLevel("N08", "initial");

      // N09 -> insert custom games
      await mgr.openLevel("N09", "initial");
      mgr.executeWithUndo(
        "INSERT INTO videojuegos (titulo, precio) VALUES ('Chrono', 20), ('Mario', 35), ('Zelda', 40);",
      );
      mgr.completeLevel("N09", "initial");

      // N10 -> inherits N09 games; trigger accidental UPDATE without WHERE and undo it
      const s10 = (await mgr.openLevel("N10", "initial"))!;
      expect(verifyRowCount(s10, "videojuegos", 3, 3)).toBe(true);
      const disaster = mgr.executeWithUndo("UPDATE videojuegos SET precio = 0;");
      expect(disaster.criticalErrors).toContain("write_without_where");
      expect(verifyNumericInvariant(mgr.getActiveSession()!, "SELECT SUM(precio) FROM videojuegos;", 0)).toBe(true);
      expect(await mgr.undoLastStatement()).toBe(true);
      expect(verifyNumericInvariant(mgr.getActiveSession()!, "SELECT SUM(precio) FROM videojuegos;", 95)).toBe(true);
      mgr.completeLevel("N10", "initial");

      // N15 (independent challenge)
      const s15 = (await mgr.openLevel("N15", "initial"))!;
      expect(s15.listUserTables().length).toBe(0);
      mgr.executeWithUndo("CREATE TABLE mi_tienda (id INTEGER PRIMARY KEY, item TEXT);");
      mgr.completeLevel("N15", "initial");

      // Policy A: replay N09 in `improve` mode -> N10 snapshot MUST remain untouched
      const s09Replay = (await mgr.openLevel("N09", "improve"))!;
      expect(verifyRowCount(s09Replay, "videojuegos", 0, 0)).toBe(true);
      mgr.executeWithUndo("INSERT INTO videojuegos (titulo, precio) VALUES ('Metroid', 50);");
      mgr.completeLevel("N09", "improve");

      const n10ExitDb = await SqlDatabaseSession.fromBytes(mgr.getSlot("N10").exitSnapshot!);
      expect(verifyRowCount(n10ExitDb, "videojuegos", 3, 3)).toBe(true);
      n10ExitDb.close();

      // Explicit `branch_reset` on N09 clears N10..N14 ONLY, preserving N15
      await mgr.openLevel("N09", "branch_reset");
      mgr.executeWithUndo("INSERT INTO videojuegos (titulo, precio) VALUES ('Portal', 15);");
      mgr.completeLevel("N09", "branch_reset");
      expect(mgr.getSlot("N10").entrySnapshot).toBeNull();
      expect(mgr.getSlot("N10").exitSnapshot).toBeNull();
      expect(mgr.getSlot("N15").exitSnapshot).not.toBeNull();

      // Export & restore snapshots roundtrip
      const exported = mgr.exportAllSnapshots();
      const restored = new SnapshotManager();
      restored.importAllSnapshots(exported);
      expect(restored.getSlot("N09").exitSnapshot).not.toBeNull();
      expect(restored.getSlot("N15").exitSnapshot).not.toBeNull();
      restored.closeActiveSession();
    } finally {
      mgr.closeActiveSession();
    }
  });

  test("evaluates sticky and live milestones plus table diffs cleanly", async () => {
    const db = await SqlDatabaseSession.createEmpty();
    const tracker = new TransactionTracker();
    try {
      db.execute("CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT, balance REAL);");
      const before = db.getAllTablesSnapshot();
      db.execute("INSERT INTO accounts VALUES (1, 'Justin Case', 100);");
      const after = db.getAllTablesSnapshot();
      expect(diffTableSnapshots(before, after)[0]?.insertedCount).toBe(1);

      tracker.executeTracked(db, "BEGIN;");
      const rb = tracker.executeTracked(db, "ROLLBACK;");
      const firstEval = evaluateMilestones(
        [
          {
            id: "used_rollback",
            sticky: true,
            evaluate: (ctx) => ctx.executedHistory.some((h) => h.analysis.isFullRollback),
          },
          {
            id: "signed_owner",
            isBonus: true,
            evaluate: (ctx) =>
              ctx.student !== null && verifyStudentSignatureInDb(ctx.session, ctx.student),
          },
        ],
        {
          session: db,
          student: { firstName: "Justin", lastName: "Case", group: "" },
          transactionStatus: tracker.getStatus(),
          executedHistory: rb.analyses.map((analysis, idx) => ({
            sql: rb.statements[idx]!,
            ok: rb.ok,
            rowsAffected: rb.totalRowsAffected,
            analysis,
          })),
          criticalErrors: rb.criticalErrors,
        },
      );
      expect(firstEval.completedCount).toBe(2);
      expect(firstEval.bonusCompleted).toBe(true);

      // Even with empty executedHistory, sticky rollback stays completed!
      const secondEval = evaluateMilestones(
        [
          {
            id: "used_rollback",
            sticky: true,
            evaluate: () => false,
          },
        ],
        {
          session: db,
          student: null,
          transactionStatus: tracker.getStatus(),
          executedHistory: [],
          criticalErrors: [],
        },
        firstEval.milestonesState,
      );
      expect(secondEval.milestonesState.used_rollback).toBe(true);
    } finally {
      db.close();
    }
  });
});
