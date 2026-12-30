/**
 * Unit tests for `web/src/domain/sqlClauseInspector.ts`.
 */

import { describe, expect, test } from "bun:test";
import {
  inspectSqlStatement,
  splitSqlStatements,
  stripSqlCommentsAndStrings,
} from "../../web/src/domain/sqlClauseInspector";

describe("sqlClauseInspector", () => {
  test("strips comments and quoted strings without false-positive clauses", () => {
    const raw = `
      -- UPDATE without WHERE inside comment
      SELECT 'DELETE FROM games WHERE 1=1; JOIN x' AS note /* HAVING COUNT(*) > 2 */
      FROM videojuegos;
    `;
    const stripped = stripSqlCommentsAndStrings(raw);
    expect(stripped).not.toContain("DELETE");
    expect(stripped).not.toContain("HAVING");

    const info = inspectSqlStatement(raw);
    expect(info.commandType).toBe("SELECT");
    expect(info.targetTable).toBe("videojuegos");
    expect(info.hasWhere).toBe(false);
    expect(info.hasJoin).toBe(false);
    expect(info.hasHaving).toBe(false);
    expect(info.hasAliasAs).toBe(true);
  });

  test("splits multi-statement SQL while preserving semicolons inside quotes/comments", () => {
    const sql = `
      INSERT INTO notes(body) VALUES ('hello; world'); -- a; b
      /* c; d */
      UPDATE notes SET body = 'it''s; fine' WHERE id = 1;
      ;
    `;
    const stmts = splitSqlStatements(sql);
    expect(stmts.length).toBe(2);
    expect(stmts[0]).toContain("'hello; world'");
    expect(stmts[1]).toContain("'it''s; fine'");
  });

  test("detects write without WHERE, multi-row INSERT, and arithmetic UPDATE", () => {
    const badUpdate = inspectSqlStatement("UPDATE videojuegos SET precio = 9.99");
    expect(badUpdate.isWriteWithoutWhere).toBe(true);
    expect(badUpdate.targetTable).toBe("videojuegos");

    const safeUpdate = inspectSqlStatement(
      "UPDATE videojuegos SET precio = ROUND(precio * 0.9, 2), stock = stock - 1 WHERE id = 2",
    );
    expect(safeUpdate.isWriteWithoutWhere).toBe(false);
    expect(safeUpdate.updateSetColumnCount).toBe(2);
    expect(safeUpdate.hasArithmeticInSet).toBe(true);
    expect(safeUpdate.hasRound).toBe(true);

    const badDelete = inspectSqlStatement("DELETE FROM videojuegos;");
    expect(badDelete.isWriteWithoutWhere).toBe(true);

    const multiInsert = inspectSqlStatement(
      "INSERT INTO videojuegos (titulo, anio) VALUES ('Pong', 1972), ('Tetris', 1984)",
    );
    expect(multiInsert.isMultiRowInsert).toBe(true);
  });

  test("detects joins, aggregates, GROUP BY/HAVING, and transaction clauses", () => {
    const combo = inspectSqlStatement(`
      SELECT DISTINCT a.nombre, COUNT(l.id) AS total, ROUND(AVG(l.paginas), 1)
      FROM autores a
      LEFT JOIN libros l ON l.autor_id = a.id
      INNER JOIN editoriales e ON e.id = l.editorial_id
      WHERE l.anio BETWEEN 1990 AND 2026 AND a.nombre LIKE '%Codd%'
      GROUP BY a.id
      HAVING COUNT(*) > 1
      ORDER BY total DESC
      LIMIT 3
    `);
    expect(combo.hasDistinct).toBe(true);
    expect(combo.hasLeftJoin).toBe(true);
    expect(combo.hasInnerJoin).toBe(true);
    expect(combo.joinCount).toBe(2);
    expect(combo.hasBetween).toBe(true);
    expect(combo.hasLike).toBe(true);
    expect(combo.hasAnd).toBe(true);
    expect(combo.hasGroupBy).toBe(true);
    expect(combo.hasHaving).toBe(true);
    expect(combo.hasCountStar).toBe(true);
    expect(combo.hasCountColumn).toBe(true);
    expect(combo.hasAvg).toBe(true);
    expect(combo.hasRound).toBe(true);
    expect(combo.hasOrderBy).toBe(true);
    expect(combo.hasOrderDesc).toBe(true);
    expect(combo.hasLimit).toBe(true);

    expect(inspectSqlStatement("BEGIN TRANSACTION").isBeginTransaction).toBe(true);
    expect(inspectSqlStatement("COMMIT").isCommitTransaction).toBe(true);
    expect(inspectSqlStatement("ROLLBACK").isFullRollback).toBe(true);
    const rbTo = inspectSqlStatement("ROLLBACK TO SAVEPOINT before_fix");
    expect(rbTo.isRollbackToSavepoint).toBe(true);
    expect(rbTo.isFullRollback).toBe(false);
    expect(rbTo.savepointName).toBe("before_fix");
  });
});
