/**
 * Local vendored `sql.js` WebAssembly runtime loader and safe SQLite session wrapper.
 *
 * Always enables `PRAGMA foreign_keys = ON` on creation and snapshot restore,
 * splits multi-statement batches, tracks safety warnings (`UPDATE`/`DELETE` without
 * `WHERE`, non-`STRICT` soft type mismatches), and translates errors into ES/EN/FR.
 */

import { APP_CONFIG, resolveRelativeAsset } from "../config";
import { inspectSqlStatement, splitSqlStatements, type SqlClauseAnalysis } from "../domain/sqlClauseInspector";
import { translateSqlError } from "../domain/sqlErrorTranslator";
import type { SupportedLang } from "../domain/types";
import type {
  ForeignKeyInfo,
  ForeignKeyViolation,
  PedagogicalWarning,
  SqlCellValue,
  SqlExecutionResult,
  SqlJsDatabase,
  SqlJsInitConfig,
  SqlJsStatic,
  SqlQueryExecResult,
  TableSchemaColumn,
  TableSnapshotData,
} from "./sqlJsTypes";

type InitSqlJsFn = (config?: SqlJsInitConfig) => Promise<SqlJsStatic>;

let cachedSqlJs: Promise<SqlJsStatic> | null = null;

function quoteIdent(ident: string): string {
  return `"${ident.replace(/"/g, '""')}"`;
}

/**
 * Initializes and caches the vendored `sql.js` runtime strictly from local assets
 * (browser: deferred `<script>` global + hashed `.wasm`; Bun/Node tests: local filesystem).
 */
export function loadSqlJs(): Promise<SqlJsStatic> {
  if (cachedSqlJs) return cachedSqlJs;

  cachedSqlJs = (async () => {
    const win =
      typeof window !== "undefined"
        ? (window as Window & { initSqlJs?: InitSqlJsFn })
        : null;

    if (win?.initSqlJs) {
      return win.initSqlJs({
        locateFile: () => {
          if (typeof document !== "undefined") {
            const scriptEl = document.querySelector<HTMLScriptElement>('script[src*="sql-wasm.js"]');
            if (scriptEl?.src) {
              return scriptEl.src.replace(/sql-wasm\.js(\?.*)?$/, "sql-wasm.wasm");
            }
          }
          return resolveRelativeAsset(APP_CONFIG.assets.sqlJsWasm);
        },
      });
    }

    // Non-browser runtime (Bun/Node integration tests): load vendored artifacts directly.
    const { createRequire } = await import("node:module");
    const { readFileSync } = await import("node:fs");
    const { join, resolve } = await import("node:path");
    const require = createRequire(import.meta.url);
    const vendorDir = resolve(import.meta.dir, "../../vendor/sqljs");
    const initSqlJs = require(join(vendorDir, "sql-wasm.js")) as InitSqlJsFn;
    const wasmBytes = readFileSync(join(vendorDir, "sql-wasm.wasm"));
    return initSqlJs({ wasmBinary: wasmBytes });
  })();

  return cachedSqlJs;
}

function buildWriteWithoutWhereWarning(
  lang: SupportedLang,
  command: "UPDATE" | "DELETE",
  rowsAffected: number,
): PedagogicalWarning {
  const copy: Record<SupportedLang, string> = {
    es: `¡Cuidado! Ejecutaste ${command} sin WHERE y se vieron afectadas ${rowsAffected} fila(s). Puedes pulsar «Deshacer última sentencia» para restaurar.`,
    en: `Caution! You ran ${command} without WHERE, affecting ${rowsAffected} row(s). Use "Undo last statement" to restore.`,
    fr: `Attention ! Vous avez exécuté ${command} sans WHERE, affectant ${rowsAffected} ligne(s). Utilisez « Annuler la dernière requête » pour restaurer.`,
  };
  return { code: "write_without_where", message: copy[lang], rowsAffected };
}

function buildSoftTypeWarning(
  lang: SupportedLang,
  column: string,
  declaredType: string,
): PedagogicalWarning {
  const copy: Record<SupportedLang, string> = {
    es: `Aviso pedagógico: insertaste texto entre comillas en la columna "${column}" (${declaredType}). SQLite lo permite sin STRICT, pero los números deberían ir sin comillas.`,
    en: `Tip: you inserted a quoted string into "${column}" (${declaredType}). SQLite accepts this without STRICT, though numeric values should omit quotes.`,
    fr: `Conseil : vous avez inséré du texte entre apostrophes dans « ${column} » (${declaredType}). SQLite l'accepte sans STRICT, mais les nombres doivent être sans apostrophes.`,
  };
  return { code: "soft_type_mismatch", message: copy[lang] };
}

function detectSoftTypeMismatch(
  rawStmt: string,
  analysis: SqlClauseAnalysis,
  session: SqlDatabaseSession,
  lang: SupportedLang,
): PedagogicalWarning[] {
  if (analysis.commandType !== "INSERT" || !analysis.targetTable) return [];
  const createSql = session.getTableSql(analysis.targetTable);
  if (!createSql || /\bSTRICT\b/i.test(createSql)) return [];

  const colsMatch = rawStmt.match(/INSERT(?:\s+OR\s+\w+)?\s+INTO\s+[`"[\]\w.]+\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i);
  if (!colsMatch?.[1] || !colsMatch[2]) return [];

  const colNames = colsMatch[1].split(",").map((c) => c.trim().replace(/^[`"[]|[`"\]]$/g, "").toLowerCase());
  const rawVals = colsMatch[2].split(",").map((v) => v.trim());
  const schema = session.getTableInfo(analysis.targetTable);
  const warnings: PedagogicalWarning[] = [];

  for (let i = 0; i < Math.min(colNames.length, rawVals.length); i++) {
    const colMeta = schema.find((c) => c.name.toLowerCase() === colNames[i]);
    if (!colMeta) continue;
    const declaredUpper = colMeta.type.toUpperCase();
    const isNumericType = /\b(INT|INTEGER|REAL|FLOAT|DOUBLE|NUMERIC)\b/.test(declaredUpper);
    const val = rawVals[i]!;
    if (isNumericType && /^'[^']*'$/.test(val)) {
      const inner = val.slice(1, -1).trim();
      if (inner.length > 0 && Number.isNaN(Number(inner))) {
        warnings.push(buildSoftTypeWarning(lang, colMeta.name, colMeta.type));
      }
    }
  }
  return warnings;
}

/**
 * Wrapper around a single in-memory `sql.js` database instance with guaranteed
 * `PRAGMA foreign_keys = ON`, schema introspection, and pedagogical diagnostics.
 */
export class SqlDatabaseSession {
  private readonly db: SqlJsDatabase;
  private closed = false;

  private constructor(db: SqlJsDatabase) {
    this.db = db;
    this.db.run("PRAGMA foreign_keys = ON;");
  }

  static async createEmpty(): Promise<SqlDatabaseSession> {
    const SQL = await loadSqlJs();
    return new SqlDatabaseSession(new SQL.Database());
  }

  static async fromBytes(bytes: Uint8Array): Promise<SqlDatabaseSession> {
    const SQL = await loadSqlJs();
    return new SqlDatabaseSession(new SQL.Database(bytes.slice()));
  }

  static async cloneFrom(source: SqlDatabaseSession): Promise<SqlDatabaseSession> {
    return SqlDatabaseSession.fromBytes(source.exportBytes());
  }

  /**
   * Executes one or more SQL statements sequentially, collecting results,
   * safety warnings, critical errors, and trilingual error translations.
   */
  execute(
    sql: string,
    options: { readonly lang?: SupportedLang; readonly allowWriteWithoutWhere?: boolean } = {},
  ): SqlExecutionResult {
    const lang = options.lang ?? "es";
    const statements = splitSqlStatements(sql);
    const analyses: SqlClauseAnalysis[] = [];
    const results: SqlQueryExecResult[] = [];
    const warnings: PedagogicalWarning[] = [];
    const criticalErrors: string[] = [];
    let totalRowsAffected = 0;

    if (statements.length === 0) {
      return {
        ok: true,
        sql,
        statements: [],
        analyses: [],
        results: [],
        totalRowsAffected: 0,
        criticalErrors: [],
        warnings: [],
      };
    }

    for (const stmt of statements) {
      const analysis = inspectSqlStatement(stmt);
      analyses.push(analysis);

      try {
        warnings.push(...detectSoftTypeMismatch(stmt, analysis, this, lang));

        const isWriteStmt =
          analysis.commandType === "INSERT" ||
          analysis.commandType === "UPDATE" ||
          analysis.commandType === "DELETE";

        if (isWriteStmt) {
          this.db.run(stmt);
          const modified = this.db.getRowsModified();
          totalRowsAffected += modified;
          if (analysis.isWriteWithoutWhere && !options.allowWriteWithoutWhere) {
            criticalErrors.push("write_without_where");
            warnings.push(
              buildWriteWithoutWhereWarning(
                lang,
                analysis.commandType as "UPDATE" | "DELETE",
                modified,
              ),
            );
          }
        } else {
          const execRes = this.db.exec(stmt);
          for (const res of execRes) {
            results.push(res);
          }
        }
      } catch (err) {
        const rawError = err instanceof Error ? err.message : String(err);
        const existingTables = this.listUserTables();
        const columnsByTable: Record<string, readonly string[]> = {};
        for (const table of existingTables) {
          columnsByTable[table] = this.getTableInfo(table).map((col) => col.name);
        }
        return {
          ok: false,
          sql,
          statements,
          analyses,
          results,
          totalRowsAffected,
          criticalErrors,
          warnings,
          error: translateSqlError(rawError, { sql: stmt, existingTables, columnsByTable }, lang),
        };
      }
    }

    return {
      ok: true,
      sql,
      statements,
      analyses,
      results,
      totalRowsAffected,
      criticalErrors,
      warnings,
    };
  }

  /** Exports the entire SQLite database image into a compact `Uint8Array`. */
  exportBytes(): Uint8Array {
    return this.db.export();
  }

  listUserTables(): readonly string[] {
    const res = this.db.exec(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC;",
    );
    if (res.length === 0) return [];
    return res[0]!.values.map((row) => String(row[0]));
  }

  getTableSql(table: string): string | null {
    const res = this.db.exec("SELECT sql FROM sqlite_master WHERE type = 'table' AND lower(name) = lower(?);", [table]);
    if (res.length === 0 || res[0]!.values.length === 0) return null;
    const val = res[0]!.values[0]![0];
    return typeof val === "string" ? val : null;
  }

  getTableInfo(table: string): readonly TableSchemaColumn[] {
    const res = this.db.exec(`PRAGMA table_info(${quoteIdent(table)});`);
    if (res.length === 0) return [];
    return res[0]!.values.map((row) => ({
      cid: Number(row[0]),
      name: String(row[1]),
      type: String(row[2] ?? ""),
      notNull: Number(row[3]) === 1,
      defaultValue: row[4] === null || row[4] === undefined ? null : String(row[4]),
      pk: Number(row[5]),
    }));
  }

  getForeignKeys(table: string): readonly ForeignKeyInfo[] {
    const res = this.db.exec(`PRAGMA foreign_key_list(${quoteIdent(table)});`);
    if (res.length === 0) return [];
    return res[0]!.values.map((row) => ({
      id: Number(row[0]),
      seq: Number(row[1]),
      targetTable: String(row[2]),
      fromColumn: String(row[3]),
      toColumn: String(row[4]),
      onUpdate: String(row[5]),
      onDelete: String(row[6]),
    }));
  }

  checkForeignKeys(): readonly ForeignKeyViolation[] {
    const res = this.db.exec("PRAGMA foreign_key_check;");
    if (res.length === 0) return [];
    return res[0]!.values.map((row) => ({
      table: String(row[0]),
      rowid: Number(row[1]),
      parent: String(row[2]),
      fkid: Number(row[3]),
    }));
  }

  getTableData(table: string): TableSnapshotData {
    const res = this.db.exec(`SELECT * FROM ${quoteIdent(table)};`);
    if (res.length === 0) {
      return {
        table,
        columns: this.getTableInfo(table).map((c) => c.name),
        rows: [],
      };
    }
    return {
      table,
      columns: [...res[0]!.columns],
      rows: res[0]!.values.map((row) => [...row] as SqlCellValue[]),
    };
  }

  getAllTablesSnapshot(): Readonly<Record<string, TableSnapshotData>> {
    const snapshot: Record<string, TableSnapshotData> = {};
    for (const table of this.listUserTables()) {
      snapshot[table] = this.getTableData(table);
    }
    return snapshot;
  }

  isForeignKeysEnabled(): boolean {
    const res = this.db.exec("PRAGMA foreign_keys;");
    return res.length > 0 && Number(res[0]!.values[0]?.[0]) === 1;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.db.close();
  }
}
