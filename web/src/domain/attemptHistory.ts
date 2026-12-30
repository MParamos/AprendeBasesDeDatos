/**
 * Pure append-only attempt history utilities and Policy B world-chain helpers.
 */

import { getLevelById, getLevelsForWorld } from "../../../shared/curriculumManifest";
import type { LevelAttemptRecord, LevelId, LevelProgressState } from "./types";

export interface LevelAttemptSummary {
  readonly attemptCount: number;
  readonly bestStars: 0 | 1 | 2 | 3;
  readonly lastAttempt: LevelAttemptRecord | null;
  readonly totalSqlCommands: number;
  readonly hadAnyCriticalError: boolean;
  readonly usedSolutionEver: boolean;
}

/**
 * Appends a new attempt record strictly without mutating prior attempts,
 * assigning the next sequential `attemptNumber` and updating `bestStars` monotonically.
 */
export function appendAttemptRecord(
  state: LevelProgressState,
  attempt: Omit<LevelAttemptRecord, "attemptNumber">,
): LevelProgressState {
  const record: LevelAttemptRecord = {
    ...attempt,
    attemptNumber: state.attempts.length + 1,
  };
  const nextBest = (record.stars > state.bestStars ? record.stars : state.bestStars) as
    | 0
    | 1
    | 2
    | 3;

  return {
    ...state,
    bestStars: nextBest,
    attempts: [...state.attempts, record],
  };
}

/** Aggregates read-only telemetry summary across all recorded attempts of a level. */
export function summarizeLevelAttempts(state: LevelProgressState): LevelAttemptSummary {
  const attemptCount = state.attempts.length;
  const lastAttempt = attemptCount > 0 ? state.attempts[attemptCount - 1]! : null;
  let totalSqlCommands = 0;
  let hadAnyCriticalError = false;
  let usedSolutionEver = false;

  for (const attempt of state.attempts) {
    totalSqlCommands += attempt.sqlEntries.length;
    if (attempt.criticalErrors.length > 0) hadAnyCriticalError = true;
    if (attempt.revealedSolution) usedSolutionEver = true;
  }

  return {
    attemptCount,
    bestStars: state.bestStars,
    lastAttempt,
    totalSqlCommands,
    hadAnyCriticalError,
    usedSolutionEver,
  };
}

/**
 * Returns subsequent `world_chain` levels within the SAME World as `levelId`.
 * Excludes independent `clean_db` challenges and all levels from other Worlds.
 */
export function getSubsequentChainLevels(levelId: LevelId): readonly LevelId[] {
  const current = getLevelById(levelId);
  if (current.persistenceMode !== "world_chain") return [];

  return getLevelsForWorld(current.worldId)
    .filter((entry) => entry.order > current.order && entry.persistenceMode === "world_chain")
    .map((entry) => entry.id);
}
