/**
 * Unit tests for `web/src/domain/sqlErrorTranslator.ts`.
 */

import { describe, expect, test } from "bun:test";
import {
  findClosestMatch,
  levenshteinDistance,
  translateSqlError,
} from "../../web/src/domain/sqlErrorTranslator";

describe("sqlErrorTranslator", () => {
  test("computes accurate Levenshtein distances and closest matches", () => {
    expect(levenshteinDistance("FORM", "FROM")).toBe(2);
    expect(levenshteinDistance("SELEC", "SELECT")).toBe(1);
    expect(findClosestMatch("SELEC", ["SELECT", "DELETE", "UPDATE"], 2)).toBe("SELECT");
    expect(findClosestMatch("videojuegs", ["videojuegos", "clientes"], 2)).toBe("videojuegos");
  });

  test("translates missing table/column with schema suggestions in ES, EN, and FR", () => {
    const ctx = {
      sql: "SELECT titlo FROM videojuegs",
      existingTables: ["videojuegos", "clientes"],
      columnsByTable: { videojuegos: ["id", "titulo", "precio"] },
    };

    const tableErrEs = translateSqlError("no such table: videojuegs", ctx, "es");
    expect(tableErrEs.category).toBe("no_such_table");
    expect(tableErrEs.suggestion).toBe("videojuegos");
    expect(tableErrEs.hint).toContain("videojuegos");

    const colErrEn = translateSqlError("no such column: titlo", ctx, "en");
    expect(colErrEn.category).toBe("no_such_column");
    expect(colErrEn.suggestion).toBe("titulo");
    expect(colErrEn.message).toContain("Column");

    const colErrFr = translateSqlError("no such column: titlo", ctx, "fr");
    expect(colErrFr.message).toContain("colonne");
    expect(colErrFr.hint).toContain("titulo");
  });

  test("translates constraints, aggregate misuse, STRICT mismatch, quotes, parens, and transactions", () => {
    expect(
      translateSqlError("UNIQUE constraint failed: clientes.email", { sql: "" }, "es").category,
    ).toBe("unique_constraint");
    expect(
      translateSqlError("NOT NULL constraint failed: clientes.nombre", { sql: "" }, "en").category,
    ).toBe("not_null_constraint");
    expect(
      translateSqlError("CHECK constraint failed: edad >= 14", { sql: "" }, "fr").category,
    ).toBe("check_constraint");
    expect(
      translateSqlError("FOREIGN KEY constraint failed", { sql: "" }, "es").hint,
    ).toContain("Codd");

    const agg = translateSqlError("misuse of aggregate: COUNT()", { sql: "" }, "en");
    expect(agg.category).toBe("aggregate_misuse");
    expect(agg.hint).toContain("HAVING");

    const strict = translateSqlError(
      "cannot store TEXT value in INTEGER column items.qty",
      { sql: "" },
      "es",
    );
    expect(strict.category).toBe("strict_type_mismatch");

    expect(
      translateSqlError('unrecognized token: "\'abc"', { sql: "SELECT 'abc" }, "es").category,
    ).toBe("unclosed_quote");
    expect(
      translateSqlError('near ";": syntax error', { sql: "INSERT INTO t VALUES (1, 2;" }, "en")
        .category,
    ).toBe("unbalanced_parens");
    expect(
      translateSqlError("cannot start a transaction within a transaction", { sql: "BEGIN" }, "es")
        .category,
    ).toBe("tx_nested");
    expect(
      translateSqlError("cannot rollback - no transaction is active", { sql: "ROLLBACK" }, "en")
        .category,
    ).toBe("tx_inactive");
    expect(
      translateSqlError("no such savepoint: missing_sp", { sql: "" }, "fr").category,
    ).toBe("no_such_savepoint");
  });

  test("suggests corrected SQL keyword for common typos", () => {
    const res = translateSqlError('near "SELEC": syntax error', { sql: "SELEC * FROM t" }, "es");
    expect(res.category).toBe("keyword_typo");
    expect(res.suggestion).toBe("SELECT");

    const formErr = translateSqlError('near "FORM": syntax error', { sql: "SELECT * FORM t" }, "en");
    expect(formErr.category).toBe("keyword_typo");
    expect(formErr.suggestion).toBe("FROM");
  });
});
