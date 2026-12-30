/**
 * Unit tests for hardened World 1 curriculum definitions (`N01`–`N07`).
 */

import { describe, expect, test } from "bun:test";
import { verifyAnomalyCellSelection, verifyConceptChoice } from "../../web/src/domain/answerHash";
import { evaluateConceptLevelStars } from "../../web/src/domain/starsEvaluator";
import { WORLD1_LEVELS, WORLD1_LEVEL_IDS, isWorld1LevelId } from "../../web/src/levels/world1";

const LANGS = ["es", "en", "fr"] as const;
const BANNED_GENERIC = ["Juan Pérez", "María García", "John Doe", "Jane Smith", "Jean Dupont"];

describe("World 1 levels (N01–N07)", () => {
  test("all 7 levels define hashed answers, zero plaintext leaks, and trilingual copy", () => {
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
        expect(task.answerHash).toMatch(/^[a-f0-9]{64}$/);
        expect("correctOptionId" in task).toBe(false);
        expect("explanation" in task).toBe(false);

        const matches = task.options.filter((o) =>
          verifyConceptChoice(id, task.id, o.id, task.answerHash),
        );
        expect(matches.length, `${id}/${task.id} must match exactly 1 option hash`).toBe(1);

        for (const lang of LANGS) {
          expect(task.prompt[lang].trim().length).toBeGreaterThan(0);
          expect(task.hint[lang].trim().length).toBeGreaterThan(0);
          for (const banned of BANNED_GENERIC) {
            expect(task.prompt[lang]).not.toContain(banned);
          }
        }
      }
      expect(def.bonusTasks.length).toBeGreaterThanOrEqual(2);
    }
  });

  test("N05 hashes anomaly cells with zero visual cues and N06 covers all 8 Codd inspections", () => {
    const n05 = WORLD1_LEVELS.N05;
    expect(n05.cellAnomalyChallenge).toBeDefined();
    expect("explanation" in n05.cellAnomalyChallenge!).toBe(false);
    expect(n05.cellAnomalyChallenge!.expectedSelectionHash).toMatch(/^[a-f0-9]{64}$/);
    expect(
      verifyAnomalyCellSelection(
        "N05",
        ["r1-c4", "r2-c4"],
        n05.cellAnomalyChallenge!.expectedSelectionHash,
      ),
    ).toBe(true);

    for (const row of n05.cellAnomalyChallenge!.rows) {
      for (const cell of row.cells) {
        expect("isAnomaly" in cell).toBe(false);
        for (const lang of LANGS) {
          expect(cell.text[lang]).not.toContain("(!)");
        }
      }
    }

    const n06 = WORLD1_LEVELS.N06;
    expect(n06.practiceTasks.length).toBe(8);
    expect(n06.steps.some((s) => s.captionText.en.includes("R0"))).toBe(true);
    expect(n06.steps.some((s) => s.captionText.en.includes("R12"))).toBe(true);
    expect(verifyConceptChoice("N06", n06.bonusTasks[0]!.id, "9", n06.bonusTasks[0]!.answerHash)).toBe(
      true,
    );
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
