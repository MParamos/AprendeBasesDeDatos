/**
 * Semantic database validators (anti-parrot checks) operating on live SQLite
 * schemas, disposable cloned databases, row diffs, and normalized student tokens.
 */

import { extractSignatureTokens } from "../domain/studentIdentity";
import type { StudentProfile } from "../domain/types";
import { SqlDatabaseSession } from "./sqlJsRuntime";
import type { TableDiffSummary, TableSnapshotData } from "./sqlJsTypes";

export function hasTable(session: SqlDatabaseSession, tableName: string): boolean {
  const target = tableName.toLowerCase();
  return session.listUserTables().some((t) => t.toLowerCase() === target);
}

export function hasColumns(
  session: SqlDatabaseSession,
  tableName: string,
  requiredColumns: readonly string[],
): boolean {
  if (!hasTable(session, tableName)) return false;
  const cols = new Set(session.getTableInfo(tableName).map((c) => c.name.toLowerCase()));
  return requiredColumns.every((req) => cols.has(req.toLowerCase()));
}

export function hasConstraintInSchema(
  session: SqlDatabaseSession,
  tableName: string,
  constraint: "PRIMARY KEY" | "NOT NULL" | "UNIQUE" | "CHECK" | "DEFAULT" | "FOREIGN KEY",
): boolean {
  const sql = session.getTableSql(tableName);
  if (!sql) return false;
  return new RegExp(`\\b${constraint.replace(/\s+/g, "\\s+")}\\b`, "i").test(sql);
}

/**
 * Verifies that `invalidSql` is actually rejected by SQLite constraints by running
 * it against a disposable clone so the student's live database is never polluted.
 */
export async function testConstraintRejects(
  session: SqlDatabaseSession,
  invalidSql: string,
): Promise<boolean> {
  const clone = await SqlDatabaseSession.cloneFrom(session);
  try {
    const res = clone.execute(invalidSql, { allowWriteWithoutWhere: true });
    return !res.ok;
  } finally {
    clone.close();
  }
}

export function verifyRowCount(
  session: SqlDatabaseSession,
  tableName: string,
  minRows: number,
  maxRows?: number,
): boolean {
  if (!hasTable(session, tableName)) return false;
  const count = session.getTableData(tableName).rows.length;
  if (count < minRows) return false;
  if (maxRows !== undefined && count > maxRows) return false;
  return true;
}

export function verifyForeignKeysClean(session: SqlDatabaseSession): boolean {
  return session.isForeignKeysEnabled() && session.checkForeignKeys().length === 0;
}

export function verifyNumericInvariant(
  session: SqlDatabaseSession,
  querySql: string,
  expected: number,
  tolerance = 0.001,
): boolean {
  const res = session.execute(querySql);
  if (!res.ok || res.results.length === 0 || res.results[0]!.values.length === 0) return false;
  const raw = res.results[0]!.values[0]![0];
  if (typeof raw !== "number") return false;
  return Math.abs(raw - expected) <= tolerance;
}

/**
 * Checks whether at least one cell in any user table contains a normalized
 * signature token derived from the student's first or last name.
 */
export function verifyStudentSignatureInDb(
  session: SqlDatabaseSession,
  student: StudentProfile,
): boolean {
  const tokens = extractSignatureTokens(student);
  if (tokens.length === 0) return false;

  for (const table of session.listUserTables()) {
    const data = session.getTableData(table);
    for (const row of data.rows) {
      for (const cell of row) {
        if (typeof cell !== "string") continue;
        const normalized = cell
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();
        if (tokens.some((tok) => normalized.includes(tok))) {
          return true;
        }
      }
    }
  }
  return false;
}

/** Compares two table snapshot maps and summarizes inserted, deleted, and updated rows. */
export function diffTableSnapshots(
  before: Readonly<Record<string, TableSnapshotData>>,
  after: Readonly<Record<string, TableSnapshotData>>,
): readonly TableDiffSummary[] {
  const tableNames = new Set([...Object.keys(before), ...Object.keys(after)]);
  const diffs: TableDiffSummary[] = [];

  for (const table of [...tableNames].sort()) {
    const bRows = before[table]?.rows ?? [];
    const aRows = after[table]?.rows ?? [];
    const serialize = (row: readonly unknown[]) =>
      JSON.stringify(row.map((cell) => (cell instanceof Uint8Array ? [...cell] : cell)));

    const bCounts = new Map<string, number>();
    for (const row of bRows) {
      const key = serialize(row);
      bCounts.set(key, (bCounts.get(key) ?? 0) + 1);
    }

    let exactMatches = 0;
    for (const row of aRows) {
      const key = serialize(row);
      const count = bCounts.get(key) ?? 0;
      if (count > 0) {
        exactMatches++;
        bCounts.set(key, count - 1);
      }
    }

    const unmatchedBefore = bRows.length - exactMatches;
    const unmatchedAfter = aRows.length - exactMatches;
    const updatedCount = Math.min(unmatchedBefore, unmatchedAfter);
    const insertedCount = Math.max(0, unmatchedAfter - updatedCount);
    const deletedCount = Math.max(0, unmatchedBefore - updatedCount);

    if (insertedCount > 0 || deletedCount > 0 || updatedCount > 0) {
      diffs.push({
        table,
        insertedCount,
        deletedCount,
        updatedCount,
        rowCountBefore: bRows.length,
        rowCountAfter: aRows.length,
      });
    }
  }

  return diffs;
}
