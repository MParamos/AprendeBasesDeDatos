/**
 * Shared TypeScript types for the vendored `sql.js` WebAssembly runtime,
 * database introspection helpers, execution results, and table diffs.
 */

import type { SqlClauseAnalysis } from "../domain/sqlClauseInspector";
import type { TranslatedSqlError } from "../domain/sqlErrorTranslator";

export type SqlCellValue = number | string | Uint8Array | null;

export interface SqlQueryExecResult {
  readonly columns: readonly string[];
  readonly values: ReadonlyArray<readonly SqlCellValue[]>;
}

export interface SqlJsDatabase {
  run(sql: string, params?: unknown[]): SqlJsDatabase;
  exec(sql: string, params?: unknown[]): SqlQueryExecResult[];
  getRowsModified(): number;
  export(): Uint8Array;
  close(): void;
}

export interface SqlJsInitConfig {
  locateFile?: (filename: string) => string;
  wasmBinary?: Uint8Array | ArrayBuffer;
}

export interface SqlJsStatic {
  Database: new (data?: ArrayLike<number> | Buffer | null) => SqlJsDatabase;
}

export interface TableSchemaColumn {
  readonly cid: number;
  readonly name: string;
  readonly type: string;
  readonly notNull: boolean;
  readonly defaultValue: string | null;
  readonly pk: number;
}

export interface ForeignKeyInfo {
  readonly id: number;
  readonly seq: number;
  readonly targetTable: string;
  readonly fromColumn: string;
  readonly toColumn: string;
  readonly onUpdate: string;
  readonly onDelete: string;
}

export interface ForeignKeyViolation {
  readonly table: string;
  readonly rowid: number;
  readonly parent: string;
  readonly fkid: number;
}

export interface TableSnapshotData {
  readonly table: string;
  readonly columns: readonly string[];
  readonly rows: ReadonlyArray<readonly SqlCellValue[]>;
}

export interface TableDiffSummary {
  readonly table: string;
  readonly insertedCount: number;
  readonly deletedCount: number;
  readonly updatedCount: number;
  readonly rowCountBefore: number;
  readonly rowCountAfter: number;
}

export interface PedagogicalWarning {
  readonly code: "write_without_where" | "soft_type_mismatch";
  readonly message: string;
  readonly rowsAffected?: number;
}

export interface SqlExecutionResult {
  readonly ok: boolean;
  readonly sql: string;
  readonly statements: readonly string[];
  readonly analyses: readonly SqlClauseAnalysis[];
  readonly results: readonly SqlQueryExecResult[];
  readonly totalRowsAffected: number;
  readonly criticalErrors: readonly string[];
  readonly warnings: readonly PedagogicalWarning[];
  readonly error?: TranslatedSqlError;
}
