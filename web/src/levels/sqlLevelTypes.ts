/**
 * Declarative data model for SQL workshop levels (Worlds 2–5) and autonomous
 * milestone challenges (`N15`, `N19`, `N23`, `N28`).
 *
 * Keeps level definitions pure of DOM coupling while allowing real-time
 * evaluation against live `sql.js` state, entry snapshots, transaction status,
 * and executed SQL history.
 */

import type { LevelId, LocalizedText } from "../../../shared/curriculumManifest";
import type { SqlClauseAnalysis } from "../domain/sqlClauseInspector";
import type { SqlPasteMeta, StudentProfile } from "../domain/types";
import type { SqlDatabaseSession } from "../engine/sqlJsRuntime";
import type { TableSnapshotData } from "../engine/sqlJsTypes";
import type { TransactionStatus } from "../engine/transactionTracker";

export interface SqlExecutedRecord {
  readonly ts: string;
  readonly sql: string;
  readonly ok: boolean;
  readonly rowsAffected: number;
  readonly analysis: SqlClauseAnalysis;
  readonly resultRowCount?: number;
  readonly resultColumnCount?: number;
  readonly wasInTransaction?: boolean;
  readonly preTxSum?: number;
  readonly errorCode?: string;
  readonly criticalErrors: readonly string[];
  readonly pasteMeta?: SqlPasteMeta;
}

export interface SqlLevelEvalContext {
  readonly session: SqlDatabaseSession;
  readonly entrySnapshot: Readonly<Record<string, TableSnapshotData>>;
  readonly student: StudentProfile | null;
  readonly transactionStatus: TransactionStatus;
  readonly executedHistory: readonly SqlExecutedRecord[];
  readonly criticalErrors: readonly string[];
}

export interface SqlMissionDefinition {
  readonly id: string;
  readonly label: LocalizedText;
  readonly isBonus?: boolean;
  readonly sticky?: boolean;
  readonly evaluate: (ctx: SqlLevelEvalContext) => boolean;
}

export interface SqlIntroStep {
  readonly stepId: string;
  readonly badge: string;
  readonly title: LocalizedText;
  readonly captionText: LocalizedText;
  readonly exampleCode?: string;
}

export type SqlVisualizerKind =
  | "group_by_buckets"
  | "where_vs_having_order"
  | "fk_schema_diagram"
  | "inner_join_matcher"
  | "left_join_null_diff";

export interface SqlLevelDefinition {
  readonly id: LevelId;
  readonly kind: "sql_guided" | "challenge";
  readonly persistenceMode: "world_chain" | "clean_db";
  readonly allowWriteWithoutWhere?: boolean;
  readonly transactionUiMode?: boolean;
  readonly visualizerKind?: SqlVisualizerKind;
  readonly briefing: LocalizedText;
  readonly goalSummary: LocalizedText;
  readonly expectedTablesHint?: readonly string[];
  readonly introSteps?: readonly SqlIntroStep[];
  readonly seedFn?: (session: SqlDatabaseSession) => void;
  readonly missions: readonly SqlMissionDefinition[];
  readonly hints: readonly LocalizedText[];
  readonly referenceSolutionSql: string;
  readonly starterSql?: string;
}

export function isTargetTable(record: SqlExecutedRecord, tableName: string): boolean {
  return record.analysis.targetTable?.toLowerCase() === tableName.toLowerCase();
}

export function computeTableColumnSum(
  snapshot: TableSnapshotData | undefined,
  columnName: string,
): number | null {
  if (!snapshot) return null;
  const idx = snapshot.columns.findIndex((c) => c.toLowerCase() === columnName.toLowerCase());
  if (idx < 0) return null;
  let total = 0;
  for (const row of snapshot.rows) {
    const val = row[idx];
    if (typeof val === "number" && Number.isFinite(val)) {
      total += val;
    }
  }
  return Math.round(total * 100) / 100;
}

export function serializeSqlRow(row: readonly unknown[]): string {
  return JSON.stringify(row.map((cell) => (cell instanceof Uint8Array ? [...cell] : cell)));
}

export function countUnchangedRows(
  before: TableSnapshotData | undefined,
  after: TableSnapshotData | undefined,
): number {
  if (!before || !after) return 0;
  const counts = new Map<string, number>();
  for (const row of before.rows) {
    const key = serializeSqlRow(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let unchanged = 0;
  for (const row of after.rows) {
    const key = serializeSqlRow(row);
    const left = counts.get(key) ?? 0;
    if (left > 0) {
      unchanged++;
      counts.set(key, left - 1);
    }
  }
  return unchanged;
}

export function hasExplicitInsertColumns(normalizedSql: string): boolean {
  return /\bINSERT(?:\s+OR\s+\w+)?\s+INTO\s+[`"[\]\w.]+\s*\([^)]+\)\s*VALUES\b/i.test(
    normalizedSql,
  );
}
