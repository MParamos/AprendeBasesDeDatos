/**
 * Unit tests for `web/src/domain/starsEvaluator.ts`.
 */

import { describe, expect, test } from "bun:test";
import {
  computeCourseGrade,
  computeStarsRuleOfThreeGrade,
  evaluateChallengeStars,
  evaluateConceptLevelStars,
  evaluateConceptSubmission,
  evaluateSqlGuidedStars,
} from "../../web/src/domain/starsEvaluator";

describe("starsEvaluator", () => {
  test("applies World 1 concept rubric (0/1/2/3 stars)", () => {
    expect(
      evaluateConceptLevelStars({
        guideCompleted: false,
        practiceCompleted: true,
        firstAttemptAccuracyPct: 100,
        hintsUsed: 0,
        revealedSolution: false,
        bonusCompleted: true,
      }),
    ).toBe(0);

    expect(
      evaluateConceptLevelStars({
        guideCompleted: true,
        practiceCompleted: true,
        firstAttemptAccuracyPct: 60,
        hintsUsed: 2,
        revealedSolution: true,
        bonusCompleted: true,
      }),
    ).toBe(1);

    expect(
      evaluateConceptLevelStars({
        guideCompleted: true,
        practiceCompleted: true,
        firstAttemptAccuracyPct: 85,
        hintsUsed: 1,
        revealedSolution: false,
        bonusCompleted: false,
      }),
    ).toBe(2);

    expect(
      evaluateConceptLevelStars({
        guideCompleted: true,
        practiceCompleted: true,
        firstAttemptAccuracyPct: 100,
        hintsUsed: 0,
        revealedSolution: false,
        bonusCompleted: true,
      }),
    ).toBe(3);
  });

  test("applies guided SQL rubric penalizing critical errors, >1 hint, and revealed solution", () => {
    expect(
      evaluateSqlGuidedStars({
        allCoreMissionsCompleted: false,
        bonusCompleted: true,
        hintsUsed: 0,
        revealedSolution: false,
        criticalErrorCount: 0,
      }),
    ).toBe(0);

    expect(
      evaluateSqlGuidedStars({
        allCoreMissionsCompleted: true,
        bonusCompleted: true,
        hintsUsed: 0,
        revealedSolution: false,
        criticalErrorCount: 1,
      }),
    ).toBe(1);

    expect(
      evaluateSqlGuidedStars({
        allCoreMissionsCompleted: true,
        bonusCompleted: false,
        hintsUsed: 1,
        revealedSolution: false,
        criticalErrorCount: 0,
      }),
    ).toBe(2);

    expect(
      evaluateSqlGuidedStars({
        allCoreMissionsCompleted: true,
        bonusCompleted: true,
        hintsUsed: 0,
        revealedSolution: false,
        criticalErrorCount: 0,
      }),
    ).toBe(3);
  });

  test("applies exact milestone thresholds for Challenges #1–#4 and computes weighted grade", () => {
    expect(evaluateChallengeStars({ levelId: "N15", completedCount: 5, bonusMilestoneCompleted: false, revealedSolution: false })).toBe(0);
    expect(evaluateChallengeStars({ levelId: "N15", completedCount: 6, bonusMilestoneCompleted: false, revealedSolution: false })).toBe(1);
    expect(evaluateChallengeStars({ levelId: "N15", completedCount: 9, bonusMilestoneCompleted: false, revealedSolution: false })).toBe(2);
    expect(evaluateChallengeStars({ levelId: "N15", completedCount: 10, bonusMilestoneCompleted: true, revealedSolution: false })).toBe(3);
    expect(evaluateChallengeStars({ levelId: "N15", completedCount: 10, bonusMilestoneCompleted: true, revealedSolution: true })).toBe(1);

    expect(evaluateChallengeStars({ levelId: "N19", completedCount: 5, bonusMilestoneCompleted: false, revealedSolution: false })).toBe(1);
    expect(evaluateChallengeStars({ levelId: "N23", completedCount: 7, bonusMilestoneCompleted: false, revealedSolution: false })).toBe(2);
    expect(evaluateChallengeStars({ levelId: "N28", completedCount: 12, bonusMilestoneCompleted: true, revealedSolution: false })).toBe(3);
    expect(() =>
      evaluateChallengeStars({ levelId: "N01", completedCount: 3, bonusMilestoneCompleted: false, revealedSolution: false }),
    ).toThrow();

    expect(computeCourseGrade(0, 0)).toBe(0);
    expect(computeCourseGrade(42, 19)).toBe(5);
    expect(computeCourseGrade(84, 38)).toBe(10);
    expect(computeCourseGrade(120, 99)).toBe(10);

    expect(computeStarsRuleOfThreeGrade(0, 21)).toBe(0);
    expect(computeStarsRuleOfThreeGrade(21, 21)).toBe(10);
    expect(computeStarsRuleOfThreeGrade(12, 24)).toBe(5);
    expect(computeStarsRuleOfThreeGrade(33, 33)).toBe(10);
    expect(computeStarsRuleOfThreeGrade(10, 0)).toBe(0);
    expect(computeStarsRuleOfThreeGrade(50, 33)).toBe(10);
  });

  test("evaluates blind World 1 submissions accurately across 0/1/2/3 stars", () => {
    // Guide incomplete -> 0 stars even with perfect answers
    expect(
      evaluateConceptSubmission({
        guideCompleted: false,
        practiceCorrectCount: 8,
        practiceTotalCount: 8,
        bonusAnsweredCount: 2,
        bonusCorrectCount: 2,
        bonusTotalCount: 2,
        hintsUsed: 0,
      }),
    ).toEqual({
      stars: 0,
      practiceAccuracyPct: 100,
      failedCount: 0,
      totalEvaluated: 10,
      bonusCompleted: true,
      passed: false,
    });

    // Below 60% accuracy with bonus skipped -> 0 stars, only practice evaluated
    expect(
      evaluateConceptSubmission({
        guideCompleted: true,
        practiceCorrectCount: 2,
        practiceTotalCount: 8,
        bonusAnsweredCount: 0,
        bonusCorrectCount: 0,
        bonusTotalCount: 2,
        hintsUsed: 0,
      }),
    ).toEqual({
      stars: 0,
      practiceAccuracyPct: 25,
      failedCount: 6,
      totalEvaluated: 8,
      bonusCompleted: false,
      passed: false,
    });

    // 6/8 (75%) -> 1 star, failedCount includes bonus only when bonus was attempted
    expect(
      evaluateConceptSubmission({
        guideCompleted: true,
        practiceCorrectCount: 6,
        practiceTotalCount: 8,
        bonusAnsweredCount: 1,
        bonusCorrectCount: 1,
        bonusTotalCount: 2,
        hintsUsed: 0,
      }),
    ).toEqual({
      stars: 1,
      practiceAccuracyPct: 75,
      failedCount: 3,
      totalEvaluated: 10,
      bonusCompleted: false,
      passed: true,
    });

    // 8/8 with bonus skipped and 1 hint -> 2 stars
    expect(
      evaluateConceptSubmission({
        guideCompleted: true,
        practiceCorrectCount: 8,
        practiceTotalCount: 8,
        bonusAnsweredCount: 0,
        bonusCorrectCount: 0,
        bonusTotalCount: 2,
        hintsUsed: 1,
      }),
    ).toEqual({
      stars: 2,
      practiceAccuracyPct: 100,
      failedCount: 0,
      totalEvaluated: 8,
      bonusCompleted: false,
      passed: true,
    });

    // 8/8 with >1 hint -> capped at 1 star even if bonus is perfect
    expect(
      evaluateConceptSubmission({
        guideCompleted: true,
        practiceCorrectCount: 8,
        practiceTotalCount: 8,
        bonusAnsweredCount: 2,
        bonusCorrectCount: 2,
        bonusTotalCount: 2,
        hintsUsed: 2,
      }),
    ).toEqual({
      stars: 1,
      practiceAccuracyPct: 100,
      failedCount: 0,
      totalEvaluated: 10,
      bonusCompleted: true,
      passed: true,
    });

    // 8/8 + 2/2 bonus + 0 hints -> 3 stars
    expect(
      evaluateConceptSubmission({
        guideCompleted: true,
        practiceCorrectCount: 8,
        practiceTotalCount: 8,
        bonusAnsweredCount: 2,
        bonusCorrectCount: 2,
        bonusTotalCount: 2,
        hintsUsed: 0,
      }),
    ).toEqual({
      stars: 3,
      practiceAccuracyPct: 100,
      failedCount: 0,
      totalEvaluated: 10,
      bonusCompleted: true,
      passed: true,
    });
  });
});
