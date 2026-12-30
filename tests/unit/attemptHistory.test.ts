/**
 * Unit tests for `web/src/domain/attemptHistory.ts`.
 */

import { describe, expect, test } from "bun:test";
import {
  appendAttemptRecord,
  getSubsequentChainLevels,
  summarizeLevelAttempts,
} from "../../web/src/domain/attemptHistory";
import type { LevelProgressState } from "../../web/src/domain/types";

describe("attemptHistory", () => {
  test("appends attempts immutably and tracks bestStars monotonically", () => {
    const initial: LevelProgressState = {
      levelId: "N09",
      unlocked: true,
      bestStars: 0,
      attempts: [],
    };

    const after1 = appendAttemptRecord(initial, {
      mode: "initial",
      startedAtIso: "2026-12-30T10:00:00.000Z",
      finishedAtIso: "2026-12-30T10:02:00.000Z",
      durationSeconds: 120,
      stars: 2,
      completedMissions: ["m1"],
      bonusCompleted: false,
      milestonesState: {},
      hintsUsed: 1,
      revealedSolution: false,
      criticalErrors: [],
      sqlEntries: [{ ts: "2026-12-30T10:00:10.000Z", sql: "INSERT INTO t VALUES (1)", ok: true, rowsAffected: 1 }],
    });

    const after2 = appendAttemptRecord(after1, {
      mode: "improve",
      startedAtIso: "2026-12-30T11:00:00.000Z",
      finishedAtIso: "2026-12-30T11:01:00.000Z",
      durationSeconds: 60,
      stars: 1,
      completedMissions: ["m1"],
      bonusCompleted: false,
      milestonesState: {},
      hintsUsed: 2,
      revealedSolution: true,
      criticalErrors: ["write_without_where"],
      sqlEntries: [],
    });

    expect(initial.attempts.length).toBe(0);
    expect(after1.attempts.length).toBe(1);
    expect(after2.attempts.length).toBe(2);
    expect(after2.attempts[0]!.attemptNumber).toBe(1);
    expect(after2.attempts[1]!.attemptNumber).toBe(2);
    expect(after2.bestStars).toBe(2);

    const summary = summarizeLevelAttempts(after2);
    expect(summary.attemptCount).toBe(2);
    expect(summary.bestStars).toBe(2);
    expect(summary.totalSqlCommands).toBe(1);
    expect(summary.hadAnyCriticalError).toBe(true);
    expect(summary.usedSolutionEver).toBe(true);
  });

  test("returns only subsequent world_chain levels within the same world", () => {
    expect(getSubsequentChainLevels("N09")).toEqual(["N10", "N11", "N12", "N13", "N14"]);
    expect(getSubsequentChainLevels("N14")).toEqual([]);
    expect(getSubsequentChainLevels("N15")).toEqual([]);
    expect(getSubsequentChainLevels("N16")).toEqual(["N17", "N18"]);
    expect(getSubsequentChainLevels("N24")).toEqual(["N25", "N26", "N27"]);
    expect(getSubsequentChainLevels("N01")).toEqual([]);
  });
});
