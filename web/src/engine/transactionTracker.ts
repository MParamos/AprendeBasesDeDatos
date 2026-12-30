/**
 * Transaction state tracker for World 3 (`Banco Codd`) and challenge levels.
 *
 * Tracks active `BEGIN` blocks, nested `SAVEPOINT` names, pending uncommitted
 * write counts, and baseline snapshots so the UI can display a live amber
 * warning banner while changes remain uncommitted.
 */

import type { SupportedLang } from "../domain/types";
import { diffTableSnapshots } from "./semanticValidator";
import type { SqlDatabaseSession } from "./sqlJsRuntime";
import type { SqlExecutionResult, TableDiffSummary, TableSnapshotData } from "./sqlJsTypes";

export interface TransactionStatus {
  readonly inTransaction: boolean;
  readonly savepointStack: readonly string[];
  readonly pendingChangeCount: number;
  readonly pendingStatements: readonly string[];
}

export class TransactionTracker {
  private inTransaction = false;
  private savepointStack: string[] = [];
  private pendingChangeCount = 0;
  private pendingStatements: string[] = [];
  private baselineTablesSnapshot: Readonly<Record<string, TableSnapshotData>> | null = null;

  getStatus(): TransactionStatus {
    return {
      inTransaction: this.inTransaction,
      savepointStack: [...this.savepointStack],
      pendingChangeCount: this.pendingChangeCount,
      pendingStatements: [...this.pendingStatements],
    };
  }

  reset(): void {
    this.inTransaction = false;
    this.savepointStack = [];
    this.pendingChangeCount = 0;
    this.pendingStatements = [];
    this.baselineTablesSnapshot = null;
  }

  /** Computes table diffs between transaction start and the current uncommitted state. */
  getPendingDiff(session: SqlDatabaseSession): readonly TableDiffSummary[] {
    if (!this.inTransaction || !this.baselineTablesSnapshot) return [];
    return diffTableSnapshots(this.baselineTablesSnapshot, session.getAllTablesSnapshot());
  }

  /**
   * Executes SQL against `session` and updates tracked transaction state only
   * when execution succeeds (matching SQLite transaction semantics).
   */
  executeTracked(
    session: SqlDatabaseSession,
    sql: string,
    options: { readonly lang?: SupportedLang; readonly allowWriteWithoutWhere?: boolean } = {},
  ): SqlExecutionResult {
    const preSnapshot = this.inTransaction ? null : session.getAllTablesSnapshot();
    const result = session.execute(sql, options);
    if (!result.ok) {
      return result;
    }

    for (let i = 0; i < result.analyses.length; i++) {
      const analysis = result.analyses[i]!;
      const rawStmt = result.statements[i]!;

      if (analysis.isBeginTransaction) {
        this.inTransaction = true;
        this.savepointStack = [];
        this.pendingChangeCount = 0;
        this.pendingStatements = [];
        this.baselineTablesSnapshot = preSnapshot ?? session.getAllTablesSnapshot();
      } else if (analysis.isCommitTransaction) {
        this.reset();
      } else if (analysis.isFullRollback) {
        this.reset();
      } else if (analysis.isRollbackToSavepoint && analysis.savepointName) {
        const spLower = analysis.savepointName.toLowerCase();
        const idx = this.savepointStack.findIndex((sp) => sp.toLowerCase() === spLower);
        if (idx >= 0) {
          this.savepointStack = this.savepointStack.slice(0, idx + 1);
          this.pendingStatements.push(rawStmt);
        }
      } else if (analysis.commandType === "SAVEPOINT" && analysis.savepointName) {
        if (!this.inTransaction) {
          this.inTransaction = true;
          this.baselineTablesSnapshot = preSnapshot ?? session.getAllTablesSnapshot();
        }
        this.savepointStack.push(analysis.savepointName);
        this.pendingStatements.push(rawStmt);
      } else if (analysis.commandType === "RELEASE" && analysis.savepointName) {
        const spLower = analysis.savepointName.toLowerCase();
        const idx = this.savepointStack.findIndex((sp) => sp.toLowerCase() === spLower);
        if (idx >= 0) {
          this.savepointStack = this.savepointStack.slice(0, idx);
          if (this.savepointStack.length === 0 && !this.baselineTablesSnapshot) {
            this.reset();
          }
        }
      } else if (
        this.inTransaction &&
        (analysis.commandType === "INSERT" ||
          analysis.commandType === "UPDATE" ||
          analysis.commandType === "DELETE" ||
          analysis.commandType === "CREATE" ||
          analysis.commandType === "ALTER" ||
          analysis.commandType === "DROP")
      ) {
        this.pendingChangeCount++;
        this.pendingStatements.push(rawStmt);
      }
    }

    return result;
  }
}
