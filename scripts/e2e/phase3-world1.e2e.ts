/**
 * @file Phase 3 E2E specification covering blind World 1 evaluation (`N01`–`N07`),
 * the generic stick-figure avatar + breaking-padlock transition animation, and
 * full World 1 mastery (`21/21 ★`) unlocking World 2 (`M2` / `N08`).
 */

import { verifyConceptChoice } from "../../web/src/domain/answerHash";
import { WORLD1_LEVELS, WORLD1_LEVEL_IDS } from "../../web/src/levels/world1";
import {
  assert,
  completeOnboarding,
  completeWorld1Level,
  dismissLevelTransition,
  runStandaloneSpec,
  type E2eSpec,
} from "./helpers";

export const phase3World1Spec: E2eSpec = {
  name: "phase3-world1",
  async run(env) {
    await env.withTrackedPage(
      async (page) => {
        await page.goto(env.baseUrl, { waitUntil: "domcontentloaded" });
        await page.fill("#studentFirstName", "Elba");
        await page.fill("#studentLastName", "Lazo");
        await page.fill("#studentGroup", "1º DAW");
        await page.click("#startNewBtn");
        await page.waitForSelector("#sessionModal", { state: "hidden", timeout: 3000 });
        await completeOnboarding(page);

        for (const levelId of WORLD1_LEVEL_IDS) {
          const def = WORLD1_LEVELS[levelId];

          if (levelId === "N01") {
            // Confirm zero reveal buttons and zero live correctness leaks while playing.
            assert(
              (await page.locator("[data-reveal-task]").count()) === 0,
              "World 1 must never render reveal-solution buttons",
            );

            // Mini-locator interactive widget check.
            await page.click('[data-w1-locator="raw"]');
            await page.click('[data-w1-locator="indexed"]');
            const out = (await page.locator("[data-w1-locator-output]").textContent()) ?? "";
            assert(out.includes("2"), `N01 indexed locator should report 2 steps: ${out}`);

            // Pick a wrong choice on task #1 and verify strictly neutral feedback.
            const firstTask = def.practiceTasks[0]!;
            const wrongOpt = firstTask.options.find(
              (opt) => !verifyConceptChoice(def.id, firstTask.id, opt.id, firstTask.answerHash),
            )!;
            await page.click(`[data-task-id="${firstTask.id}"][data-option-id="${wrongOpt.id}"]`);
            assert(
              (await page.locator(`[data-task-id="${firstTask.id}"][data-option-id="${wrongOpt.id}"].is-selected`).count()) === 1,
              "Selected wrong option must show neutral .is-selected state",
            );
            assert(
              (await page.locator(".choice-btn.is-wrong, .choice-btn.is-correct, .practice-feedback.is-err, .practice-feedback.is-ok").count()) === 0,
              "Blind mode must never expose .is-wrong, .is-correct, .is-err, or .is-ok while playing",
            );

            // Submit N01 with 6 wrong out of 8 (25%) -> 0★ blind failure, N02 stays locked.
            await completeWorld1Level(page, def, { withBonus: false, wrongPracticeCount: 6 });
            await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 3000 });
            assert(
              (await page.locator("#levelCelebrationModal .celebration-star-slot.is-earned").count()) === 0,
              "Failed attempt must earn 0 stars",
            );
            assert(
              (await page.locator('#levelCelebrationModal [data-blind-failures="6/8"]').count()) === 1,
              "Failed N01 blind summary must report exactly 6/8 failures",
            );
            assert(
              (await page.locator("#levelCelebrationModal .celebration-checklist, #levelCelebrationModal .celebration-tip, #levelCelebrationModal [data-celebration-next]").count()) === 0,
              "Failed blind summary must omit checklist, tips, and next-level button",
            );
            assert(
              await page.locator('#marioMapStrip [data-level-node="N02"]').isDisabled(),
              "N02 must remain locked after a 0-star attempt",
            );
            await page.click("[data-celebration-retry]");
            await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 3000 });

            // Verify retry cleared ALL previous answers while keeping the guide completed.
            assert(
              (await page.locator('[data-task-id][aria-pressed="true"]').count()) === 0,
              "Retry after 0★ failure must clear all previous selections",
            );
            assert(
              await page.locator("[data-step-next]").isDisabled(),
              "Guide must remain completed on retry after 0★ failure",
            );

            // Verify RAM-only BroadcastChannel multi-tab warning banner.
            const secondTab = await page.context().newPage();
            try {
              await secondTab.goto(env.baseUrl, { waitUntil: "domcontentloaded" });
              await page.waitForSelector("#multiTabBanner:not(.is-hidden)", { timeout: 3000 });
            } finally {
              await secondTab.close();
            }
            await page.waitForSelector("#multiTabBanner.is-hidden", {
              state: "attached",
              timeout: 3000,
            });

            // Revise N01 to all correct + bonus (guide already complete) -> 3★ blind pass!
            await completeWorld1Level(page, def, { withBonus: true });
            await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 3000 });
            await page.waitForTimeout(900);
            assert(
              (await page.locator("#levelCelebrationModal .celebration-star-slot.is-earned").count()) === 3,
              "Clean N01 retry with bonus must earn 3 stars",
            );
            assert(
              (await page.locator('#levelCelebrationModal [data-blind-failures="0/10"]').count()) === 1,
              "Clean N01 retry with bonus must report 0/10 failures",
            );
            assert(
              (await page.locator("#levelCelebrationModal .celebration-checklist, #levelCelebrationModal .celebration-tip").count()) === 0,
              "World 1 blind summary must omit checklist and tips even when passing",
            );
            assert(
              (await page.locator("#marioMapStrip .map-stickman-svg").count()) === 1,
              "Serpentine map must display the generic stick-figure avatar on the active node",
            );

            // Advance and verify stickman + breaking-padlock transition animation!
            await page.click("[data-celebration-next]");
            await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 3000 });
            await page.waitForSelector('#levelTransitionOverlay:not(.is-hidden) [data-unlocking="true"]', {
              timeout: 2000,
            });
            assert(
              (await page.locator("#levelTransitionOverlay .transition-stickman svg").count()) === 1 &&
                (await page.locator("#levelTransitionOverlay .padlock-shackle").count()) === 1 &&
                (await page.locator("#levelTransitionOverlay .padlock-half-left").count()) === 1 &&
                (await page.locator("#levelTransitionOverlay .padlock-half-right").count()) === 1,
              "Unlock transition overlay must include stickman SVG and breaking padlock halves",
            );
            await dismissLevelTransition(page);
            continue;
          } else if (levelId === "N03") {
            await page.click('[data-sync-field="score"]');
            assert(
              (await page.locator(".is-sync-match").count()) >= 3,
              "N03 synced field highlight must span all models",
            );
          } else if (levelId === "N05") {
            assert(
              (await page.locator("#checkAnomalyCellsBtn").count()) === 0,
              "N05 blind mode must not include an inline check-cells button",
            );
            const tableText =
              (await page.locator(".w1-mini-table:has([data-anomaly-cell])").textContent()) ?? "";
            assert(!tableText.includes("(!)"), `N05 table must not contain visual cue '(!)': ${tableText}`);
          } else if (levelId === "N07") {
            await page.click('[data-n07-tab="btree"]');
            await page.selectOption("#btreeTargetSelect", "15");
            await page.click('[data-btree-run="scan"]');
            await page.click('[data-btree-run="btree"]');
            const simText = (await page.locator(".btree-sim-grid").textContent()) ?? "";
            assert(
              simText.includes("15") && simText.includes("4"),
              `N07 B-Tree simulator unexpected output: ${simText}`,
            );
          }

          // Complete remaining World 1 levels cleanly for 3★.
          await completeWorld1Level(page, def, { withBonus: true });
          await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 3000 });
          await page.click("[data-celebration-next]");
          await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 3000 });
          await dismissLevelTransition(page);
        }

        // Verify World 1 is mastered at 21/21 ★ and World 2 (N08) is now unlocked.
        assert(
          (await page.locator("#globalStarsBadge").textContent())?.trim() === "★ 21/84",
          "Global stars should equal ★ 21/84 after mastering World 1",
        );
        const m1Stars = (await page.locator('[data-world-id="M1"] .world-tab-stars').textContent())?.trim();
        assert(m1Stars === "21 / 21 ★", `Expected M1 at 21 / 21 ★, got ${m1Stars}`);
        assert(
          !(await page.locator('[data-world-id="M2"]').isDisabled()),
          "World 2 (M2) must unlock after clearing N07",
        );
        assert(
          !(await page.locator('#marioMapStrip [data-level-node="N08"]').isDisabled()),
          "Level N08 must unlock after clearing N07",
        );

        console.log(
          "[E2E] phase3-world1 passed (blind mode, 0★ failure block, stickman & padlock unlock, 21/21 ★, M2 unlocked).",
        );
      },
      { assertNoPii: /Elba\s*Lazo/i },
    );
  },
};

if (import.meta.main) {
  runStandaloneSpec(phase3World1Spec).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
