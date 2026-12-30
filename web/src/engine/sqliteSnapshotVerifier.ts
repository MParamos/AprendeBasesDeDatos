/**
 * Real SQLite WASM snapshot inspector used by `/corrector` (and integration tests)
 * to verify that `.sqlite` archives inside student submissions are genuine,
 * non-empty SQLite databases matching the claimed signatures and progress.
 */

import type { VerifiedSqliteSnapshot } from "../domain/batchTypes";
import { loadSqlJs } from "./sqlJsRuntime";
import type { SqlJsDatabase } from "./sqlJsTypes";

const SQLITE_HEADER = "SQLite format 3\0";

function hasSqliteMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 100) return false;
  for (let i = 0; i < SQLITE_HEADER.length; i++) {
    if (bytes[i] !== SQLITE_HEADER.charCodeAt(i)) return false;
  }
  return true;
}

function quoteIdent(ident: string): string {
  return `"${ident.replace(/"/g, '""')}"`;
}

export async function verifySqliteSnapshotBytes(
  bytes: Uint8Array,
  _snapshotName: string,
): Promise<VerifiedSqliteSnapshot> {
  if (!hasSqliteMagicHeader(bytes)) {
    return {
      validSqlite: false,
      tables: [],
      totalRows: 0,
      stringSamples: [],
      error: "Invalid SQLite file header or truncated database.",
    };
  }

  let db: SqlJsDatabase | null = null;
  try {
    const SQL = await loadSqlJs();
    const database = new SQL.Database(bytes);
    db = database;

    const tablesRes = database.exec(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;",
    );
    const tables = (tablesRes[0]?.values ?? [])
      .map((row) => String(row[0] ?? ""))
      .filter((name) => name.length > 0);

    let totalRows = 0;
    const sampleSet = new Set<string>();

    for (const table of tables) {
      const countRes = database.exec(`SELECT COUNT(*) FROM ${quoteIdent(table)};`);
      const countVal = Number(countRes[0]?.values[0]?.[0] ?? 0);
      if (Number.isFinite(countVal) && countVal > 0) {
        totalRows += countVal;
      }

      if (sampleSet.size < 40) {
        const rowsRes = database.exec(`SELECT * FROM ${quoteIdent(table)} LIMIT 25;`);
        for (const row of rowsRes[0]?.values ?? []) {
          for (const cell of row) {
            if (typeof cell !== "string") continue;
            const trimmed = cell.trim();
            if (trimmed.length >= 2 && trimmed.length <= 64) {
              sampleSet.add(trimmed);
              if (sampleSet.size >= 40) break;
            }
          }
          if (sampleSet.size >= 40) break;
        }
      }
    }

    return {
      validSqlite: true,
      tables,
      totalRows,
      stringSamples: [...sampleSet],
    };
  } catch (err) {
    return {
      validSqlite: false,
      tables: [],
      totalRows: 0,
      stringSamples: [],
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    try {
      db?.close();
    } catch {
      // Ignore cleanup errors on corrupt databases.
    }
  }
}
