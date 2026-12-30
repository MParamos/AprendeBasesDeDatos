/**
 * Unit tests for blind World 1 attempt unlock semantics and generic SVG artwork
 * (`stickFigure.ts` and `GameSessionController.recordAttempt`).
 */

import { describe, expect, test } from "bun:test";
import { GameSessionController } from "../../web/src/session/gameSessionController";
import {
  renderBreakingPadlockSvg,
  renderStickFigureSvg,
} from "../../web/src/ui/stickFigure";

describe("stickFigure and breaking padlock artwork", () => {
  test("renders generic inline SVG stick figure with separable animated limbs", () => {
    const walker = renderStickFigureSvg({ className: "transition-stickman-svg", variant: "walker" });
    expect(walker).toContain("<svg");
    expect(walker).toContain("stickman-svg--walker");
    expect(walker).toContain("transition-stickman-svg");
    expect(walker).toContain("stickman-head");
    expect(walker).toContain("stickman-torso");
    expect(walker).toContain("stickman-arm-left");
    expect(walker).toContain("stickman-arm-right");
    expect(walker).toContain("stickman-leg-left");
    expect(walker).toContain("stickman-leg-right");
    expect(walker).toContain('aria-hidden="true"');

    const mini = renderStickFigureSvg({ variant: "mini" });
    expect(mini).toContain("stickman-svg--mini");
  });

  test("renders layered breaking padlock SVG with shackle, halves, crack, and sparks", () => {
    const padlock = renderBreakingPadlockSvg();
    expect(padlock).toContain("breaking-padlock-svg");
    expect(padlock).toContain("padlock-shackle");
    expect(padlock).toContain("padlock-half-left");
    expect(padlock).toContain("padlock-half-right");
    expect(padlock).toContain("padlock-crack");
    expect(padlock).toContain("padlock-spark--1");
    expect(padlock).toContain("padlock-spark--6");
    expect(padlock).toContain('aria-hidden="true"');
  });
});

describe("GameSessionController blind attempts and unlock tracking", () => {
  test("0-star attempt does not unlock next level and preserves blind failure summary", () => {
    const controller = new GameSessionController("es");
    controller.startNewSession({ firstName: "Lola", lastName: "Mento", group: "1º DAW" });

    const failed = controller.recordAttempt("N01", 0, undefined, {
      hintsUsed: 0,
      revealedSolution: false,
      bonusCompleted: false,
      completedMissions: ["guide"],
      blindConceptResult: { failedCount: 6, totalEvaluated: 8 },
    });

    expect(failed.stars).toBe(0);
    expect(failed.justUnlockedLevelId).toBeNull();
    expect(failed.blindConceptResult).toEqual({ failedCount: 6, totalEvaluated: 8 });
    expect(controller.getSnapshot().levels.N01.bestStars).toBe(0);
    expect(controller.getSnapshot().levels.N01.attempts.length).toBe(1);
    expect(controller.getSnapshot().levels.N01.attempts[0]?.stars).toBe(0);
    expect(controller.getSnapshot().levels.N02.unlocked).toBe(false);
  });

  test("first passing attempt unlocks next level once and subsequent attempts do not re-trigger unlock", () => {
    const controller = new GameSessionController("es");
    controller.startNewSession({ firstName: "Aitor", lastName: "Tilla", group: "1º DAW" });

    const firstClear = controller.recordAttempt("N01", 2, undefined, {
      hintsUsed: 0,
      revealedSolution: false,
      bonusCompleted: false,
      completedMissions: ["guide", "practice"],
      blindConceptResult: { failedCount: 1, totalEvaluated: 8 },
    });

    expect(firstClear.stars).toBe(2);
    expect(firstClear.justUnlockedLevelId).toBe("N02");
    expect(controller.getSnapshot().levels.N02.unlocked).toBe(true);

    const replay = controller.recordAttempt("N01", 3, "improve", {
      hintsUsed: 0,
      revealedSolution: false,
      bonusCompleted: true,
      completedMissions: ["guide", "practice", "bonus"],
      blindConceptResult: { failedCount: 0, totalEvaluated: 10 },
    });

    expect(replay.stars).toBe(3);
    expect(replay.isNewRecord).toBe(true);
    expect(replay.justUnlockedLevelId).toBeNull();
    expect(controller.getSnapshot().levels.N01.bestStars).toBe(3);
    expect(controller.getSnapshot().levels.N01.attempts.length).toBe(2);
  });
});
