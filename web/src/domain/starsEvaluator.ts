/**
 * Pure star evaluation rubric (0..3 stars per level) and weighted course grade calculator.
 */

import {
  GRADING_WEIGHTS,
  TOTAL_CHALLENGE_MILESTONES,
  TOTAL_MAX_STARS,
  type LevelId,
} from "../../../shared/curriculumManifest";

export interface ConceptStarInput {
  readonly guideCompleted: boolean;
  readonly practiceCompleted: boolean;
  readonly firstAttemptAccuracyPct: number;
  readonly hintsUsed: number;
  readonly revealedSolution: boolean;
  readonly bonusCompleted: boolean;
}

export interface ConceptSubmissionInput {
  readonly guideCompleted: boolean;
  readonly practiceCorrectCount: number;
  readonly practiceTotalCount: number;
  readonly bonusAnsweredCount: number;
  readonly bonusCorrectCount: number;
  readonly bonusTotalCount: number;
  readonly hintsUsed: number;
}

export interface ConceptSubmissionResult {
  readonly stars: 0 | 1 | 2 | 3;
  readonly practiceAccuracyPct: number;
  readonly failedCount: number;
  readonly totalEvaluated: number;
  readonly bonusCompleted: boolean;
  readonly passed: boolean;
}

export interface SqlGuidedStarInput {
  readonly allCoreMissionsCompleted: boolean;
  readonly bonusCompleted: boolean;
  readonly hintsUsed: number;
  readonly revealedSolution: boolean;
  readonly criticalErrorCount: number;
}

export interface ChallengeStarThreshold {
  readonly oneStarMin: number;
  readonly twoStarMin: number;
  readonly threeStarTotal: number;
}

export const CHALLENGE_STAR_THRESHOLDS: Readonly<Record<"N15" | "N19" | "N23" | "N28", ChallengeStarThreshold>> = {
  N15: { oneStarMin: 6, twoStarMin: 9, threeStarTotal: 10 },
  N19: { oneStarMin: 5, twoStarMin: 7, threeStarTotal: 8 },
  N23: { oneStarMin: 5, twoStarMin: 7, threeStarTotal: 8 },
  N28: { oneStarMin: 7, twoStarMin: 11, threeStarTotal: 12 },
};

export interface ChallengeStarInput {
  readonly levelId: LevelId;
  readonly completedCount: number;
  readonly bonusMilestoneCompleted: boolean;
  readonly revealedSolution: boolean;
}

/** Evaluates World 1 (concept + interactive practice) levels (`N01`–`N07`). */
export function evaluateConceptLevelStars(input: ConceptStarInput): 0 | 1 | 2 | 3 {
  const passedBase =
    input.guideCompleted && (input.practiceCompleted || input.firstAttemptAccuracyPct >= 60);
  if (!passedBase) return 0;

  if (
    input.firstAttemptAccuracyPct >= 100 &&
    input.hintsUsed === 0 &&
    !input.revealedSolution &&
    input.bonusCompleted
  ) {
    return 3;
  }

  if (
    input.firstAttemptAccuracyPct >= 80 &&
    input.hintsUsed <= 1 &&
    !input.revealedSolution
  ) {
    return 2;
  }

  return 1;
}

/**
 * Evaluates a blind end-of-level World 1 submission without revealing which items failed.
 * Skipping all optional bonus questions evaluates only the required practice items.
 */
export function evaluateConceptSubmission(
  input: ConceptSubmissionInput,
): ConceptSubmissionResult {
  const practiceTotal = Math.max(0, input.practiceTotalCount);
  const practiceCorrect = Math.max(0, Math.min(practiceTotal, input.practiceCorrectCount));
  const practiceAccuracyPct =
    practiceTotal > 0 ? Math.round((practiceCorrect / practiceTotal) * 100) : 100;
  const practiceFailed = practiceTotal - practiceCorrect;

  const bonusTotal = Math.max(0, input.bonusTotalCount);
  const bonusAnswered = Math.max(0, Math.min(bonusTotal, input.bonusAnsweredCount));
  const bonusCorrect = Math.max(0, Math.min(bonusTotal, input.bonusCorrectCount));
  const bonusCompleted = bonusTotal > 0 && bonusCorrect === bonusTotal;

  const totalEvaluated = bonusAnswered > 0 ? practiceTotal + bonusTotal : practiceTotal;
  const failedCount =
    bonusAnswered > 0 ? practiceFailed + (bonusTotal - bonusCorrect) : practiceFailed;

  const passed = input.guideCompleted && practiceAccuracyPct >= 60;
  let stars: 0 | 1 | 2 | 3 = 0;
  if (passed) {
    if (practiceAccuracyPct >= 100 && input.hintsUsed === 0 && bonusCompleted) {
      stars = 3;
    } else if (practiceAccuracyPct >= 80 && input.hintsUsed <= 1) {
      stars = 2;
    } else {
      stars = 1;
    }
  }

  return {
    stars,
    practiceAccuracyPct,
    failedCount,
    totalEvaluated,
    bonusCompleted,
    passed,
  };
}

/** Evaluates guided SQL levels in Worlds 2–5. */
export function evaluateSqlGuidedStars(input: SqlGuidedStarInput): 0 | 1 | 2 | 3 {
  if (!input.allCoreMissionsCompleted) return 0;

  const cleanRun =
    input.hintsUsed <= 1 && !input.revealedSolution && input.criticalErrorCount === 0;
  if (!cleanRun) return 1;

  return input.bonusCompleted ? 3 : 2;
}

/** Evaluates autonomous milestone challenge levels (`N15`, `N19`, `N23`, `N28`). */
export function evaluateChallengeStars(input: ChallengeStarInput): 0 | 1 | 2 | 3 {
  const threshold =
    CHALLENGE_STAR_THRESHOLDS[input.levelId as keyof typeof CHALLENGE_STAR_THRESHOLDS];
  if (!threshold) {
    throw new Error(`Level ${input.levelId} is not configured as a milestone challenge.`);
  }

  if (input.completedCount < threshold.oneStarMin) return 0;
  if (input.revealedSolution) return 1;

  if (input.completedCount >= threshold.threeStarTotal && input.bonusMilestoneCompleted) {
    return 3;
  }
  if (input.completedCount >= threshold.twoStarMin) {
    return 2;
  }
  return 1;
}

/**
 * Computes the weighted indicative course grade (`0.00` to `10.00`) from best stars
 * and total completed challenge milestones using `GRADING_WEIGHTS`.
 */
export function computeCourseGrade(
  totalBestStars: number,
  totalChallengeMilestones: number,
): number {
  const clampedStars = Math.max(0, Math.min(TOTAL_MAX_STARS, totalBestStars));
  const clampedMilestones = Math.max(
    0,
    Math.min(TOTAL_CHALLENGE_MILESTONES, totalChallengeMilestones),
  );

  const starsPart = (clampedStars / TOTAL_MAX_STARS) * GRADING_WEIGHTS.starsWeight;
  const challengePart =
    (clampedMilestones / TOTAL_CHALLENGE_MILESTONES) * GRADING_WEIGHTS.challengeMilestonesWeight;
  const raw = (starsPart + challengePart) * GRADING_WEIGHTS.maxGrade;
  return Math.round(raw * 100) / 100;
}

/**
 * Computes the rule-of-three grade (`0.00` to `10.00`) strictly from earned
 * stars over maximum possible stars in the student's selected worlds.
 */
export function computeStarsRuleOfThreeGrade(
  earnedStars: number,
  maxPossibleStars: number,
): number {
  if (maxPossibleStars <= 0) return 0;
  const clamped = Math.max(0, Math.min(maxPossibleStars, earnedStars));
  return Math.round((clamped / maxPossibleStars) * 10 * 100) / 100;
}
