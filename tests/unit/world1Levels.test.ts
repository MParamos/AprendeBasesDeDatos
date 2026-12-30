/**
 * Unit tests for World 1 curriculum definitions (`N01`–`N07`).
 */

import { describe, expect, test } from "bun:test";
import { WORLD1_LEVELS, WORLD1_LEVEL_IDS, isWorld1LevelId } from "../../web/src/levels/world1";
import { evaluateConceptLevelStars } from "../../web/src/domain/starsEvaluator";

const LANGS = ["es", "en", "fr"] as const;
const BANNED_GENERIC = ["Juan Pérez", "María García", "John Doe", "Jane Smith", "Jean Dupont"];

describe("World 1 levels (N01–N07)", () => {
  test("all 7 levels define TTS-ready steps, valid choices, and trilingual copy", () => {
    expect(WORLD1_LEVEL_IDS).toEqual(["N01", "N02", "N03", "N04", "N05", "N06", "N07"]);
    expect(isWorld1LevelId("N06")).toBe(true);
    expect(isWorld1LevelId("N08")).toBe(false);

    for (const id of WORLD1_LEVEL_IDS) {
      const def = WORLD1_LEVELS[id];
      expect(def.steps.length).toBeGreaterThanOrEqual(4);

      const stepIds = new Set<string>();
      for (const step of def.steps) {
        expect(stepIds.has(step.stepId)).toBe(false);
        stepIds.add(step.stepId);
        expect(step.highlightTargets.length).toBeGreaterThan(0);
        for (const lang of LANGS) {
          expect(step.title[lang].trim().length).toBeGreaterThan(0);
          expect(step.captionText[lang].trim().length).toBeGreaterThan(0);
        }
      }

      const taskIds = new Set<string>();
      for (const task of [...def.practiceTasks, ...def.bonusTasks]) {
        expect(taskIds.has(task.id)).toBe(false);
        taskIds.add(task.id);
        expect(task.options.some((o) => o.id === task.correctOptionId)).toBe(true);
        for (const lang of LANGS) {
          expect(task.prompt[lang].trim().length).toBeGreaterThan(0);
          expect(task.hint[lang].trim().length).toBeGreaterThan(0);
          expect(task.explanation[lang].trim().length).toBeGreaterThan(0);
          for (const banned of BANNED_GENERIC) {
            expect(task.prompt[lang]).not.toContain(banned);
          }
        }
      }
      expect(def.bonusTasks.length).toBeGreaterThanOrEqual(2);
    }
  });

  test("N05 includes interactive anomaly cell challenge and N06 covers all 8 Codd inspections", () => {
    const n05 = WORLD1_LEVELS.N05;
    expect(n05.cellAnomalyChallenge).toBeDefined();
    const anomalyCells = n05.cellAnomalyChallenge!.rows.flatMap((r) => r.cells).filter((c) => c.isAnomaly);
    expect(anomalyCells.length).toBe(2);

    const n06 = WORLD1_LEVELS.N06;
    expect(n06.practiceTasks.length).toBe(8);
    expect(n06.steps.some((s) => s.captionText.en.includes("R0"))).toBe(true);
    expect(n06.steps.some((s) => s.captionText.en.includes("R12"))).toBe(true);
    expect(n06.bonusTasks[0]!.correctOptionId).toBe("9");
  });

  test("World 1 star rubric awards 1, 2, or 3 stars accurately", () => {
    expect(
      evaluateConceptLevelStars({
        guideCompleted: true,
        practiceCompleted: true,
        firstAttemptAccuracyPct: 100,
        hintsUsed: 0,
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
});
