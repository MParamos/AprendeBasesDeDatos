/**
 * Declarative milestone evaluator for autonomous challenge levels (`N15`, `N19`, `N23`, `N28`).
 *
 * Supports both live database-state milestones and sticky event-based milestones
 * (e.g. "student performed a ROLLBACK during this attempt").
 */

import type { SqlClauseAnalysis } from "../domain/sqlClauseInspector";
import type { StudentProfile } from "../domain/types";
import type { SqlDatabaseSession } from "./sqlJsRuntime";
import type { TransactionStatus } from "./transactionTracker";

export interface MilestoneEvalContext {
  readonly session: SqlDatabaseSession;
  readonly student: StudentProfile | null;
  readonly transactionStatus: TransactionStatus;
  readonly executedHistory: readonly {
    readonly sql: string;
    readonly ok: boolean;
    readonly rowsAffected: number;
    readonly analysis: SqlClauseAnalysis;
  }[];
  readonly criticalErrors: readonly string[];
}

export interface MilestoneDefinition {
  readonly id: string;
  readonly isBonus?: boolean;
  readonly sticky?: boolean;
  readonly evaluate: (ctx: MilestoneEvalContext) => boolean;
}

export interface MilestoneEvaluationResult {
  readonly milestonesState: Readonly<Record<string, boolean>>;
  readonly completedCount: number;
  readonly totalCount: number;
  readonly bonusCompleted: boolean;
  readonly newlyCompletedIds: readonly string[];
}

export function evaluateMilestones(
  definitions: readonly MilestoneDefinition[],
  ctx: MilestoneEvalContext,
  previousState: Readonly<Record<string, boolean>> = {},
): MilestoneEvaluationResult {
  const milestonesState: Record<string, boolean> = {};
  const newlyCompletedIds: string[] = [];
  let completedCount = 0;
  let bonusCompleted = false;

  for (const def of definitions) {
    const wasDone = Boolean(previousState[def.id]);
    const isNowDone = def.sticky && wasDone ? true : Boolean(def.evaluate(ctx));
    milestonesState[def.id] = isNowDone;

    if (isNowDone) {
      completedCount++;
      if (!wasDone) newlyCompletedIds.push(def.id);
      if (def.isBonus) bonusCompleted = true;
    }
  }

  return {
    milestonesState,
    completedCount,
    totalCount: definitions.length,
    bonusCompleted,
    newlyCompletedIds,
  };
}
