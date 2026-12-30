/**
 * @file Phase 2 E2E specification for SHA-256-signed `.zip` export, tamper rejection,
 * and multi-day session resume inside a brand-new browser context.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { unzipSync, zipSync } from "fflate";
import { WORLD1_LEVELS } from "../../web/src/levels/world1";
import {
  assert,
  completeOnboarding,
  completeWorld1Level,
  dismissLevelTransition,
  runStandaloneSpec,
  type E2eSpec,
} from "./helpers";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const phase2ZipResumeSpec: E2eSpec = {
  name: "phase2-zip-resume",
  async run(env) {
    let savedZipPath = "";
    let sessionPin = "";

    // Session 1: Play as Aitor Tilla, record Attempt 1 (2★) + Attempt 2 (3★), and download .zip.
    await env.withTrackedPage(
      async (page) => {
        await page.goto(env.baseUrl, { waitUntil: "domcontentloaded" });
        await page.fill("#studentFirstName", "Aitor");
        await page.fill("#studentLastName", "Tilla");
        await page.fill("#studentGroup", "1º DAW");
        await page.click("#startNewBtn");
        await page.waitForSelector("#sessionModal", { state: "hidden", timeout: 3000 });

        // Select non-consecutive worlds: Mundo 1 + Mundo 3 (21 + 12 = 33 max stars).
        const onb = await completeOnboarding(page, { selectedWorlds: ["M1", "M3"] });
        sessionPin = onb.pin;
        assert(
          (await page.locator("#globalStarsBadge").textContent())?.trim() === "★ 0/33",
          "Global stars badge must reflect selected worlds (★ 0/33)",
        );
        assert(
          (await page.locator(".world-tab-btn").count()) === 2,
          "Only Mundo 1 and Mundo 3 tabs should appear in world bar",
        );

        // Attempt 1 on N01: 2★ (guide + practice without bonus)
        await completeWorld1Level(page, WORLD1_LEVELS.N01, { withBonus: false });
        await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 3000 });
        await page.click("[data-celebration-replay]");
        await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 3000 });

        // Attempt 2 on N01 (Improvement Mode): 3★ (guide + practice + bonus)
        await completeWorld1Level(page, WORLD1_LEVELS.N01, { withBonus: true });
        await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 3000 });
        await page.click("[data-celebration-next]");
        await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 3000 });
        await dismissLevelTransition(page);

        const [download] = await Promise.all([
          page.waitForEvent("download"),
          page.click("#saveZipBtn"),
        ]);
        const suggestedName = download.suggestedFilename();
        assert(
          suggestedName === "Aprende_BD_Tilla_Aitor.zip",
          `Unexpected save filename: ${suggestedName}`,
        );
        savedZipPath = join(env.tempDownloadDir, suggestedName);
        await download.saveAs(savedZipPath);
      },
      { assertNoPii: /Aitor|Tilla/i },
    );

    // Prepare a 1-byte tampered copy of the downloaded .zip archive.
    const validBytes = new Uint8Array(readFileSync(savedZipPath));
    const entries = unzipSync(validBytes);
    const tamperedEntries = { ...entries };
    tamperedEntries["partida/estado.json"] = encoder.encode(
      decoder.decode(entries["partida/estado.json"]!).replace('"1º DAW"', '"2º DAW"'),
    );
    const tamperedZipPath = join(env.tempDownloadDir, "tampered.zip");
    writeFileSync(tamperedZipPath, zipSync(tamperedEntries));

    // Session 2: Fresh browser context (0 storage, 0 cookies).
    await env.withTrackedPage(
      async (page) => {
        await page.goto(env.baseUrl, { waitUntil: "domcontentloaded" });
        await page.click('.tab-btn[data-tab="resume"]');

        // Upload tampered archive -> MUST show SHA-256 error and keep Resume button disabled.
        await page.setInputFiles("#resumeZipInput", tamperedZipPath);
        await page.waitForSelector("#sessionModalError:not(.is-hidden)", { timeout: 3000 });
        const errText = (await page.locator("#sessionModalError").textContent()) ?? "";
        assert(
          errText.includes("SHA-256"),
          `Expected SHA-256 tamper error message, got: ${errText}`,
        );
        assert(
          await page.locator("#startResumeBtn").isDisabled(),
          "Resume button must stay disabled when SHA-256 check fails",
        );

        // Upload valid signed archive -> MUST verify, show preview, and resume intact.
        await page.setInputFiles("#resumeZipInput", savedZipPath);
        await page.waitForSelector("#resumePreview:not(.is-hidden)", { timeout: 3000 });
        const previewText = (await page.locator("#resumePreview").textContent()) ?? "";
        assert(
          previewText.includes("Aitor Tilla") &&
            previewText.includes("3/33") &&
            previewText.includes("Mundo 1, Mundo 3"),
          `Unexpected resume preview text: ${previewText}`,
        );
        assert(
          !(await page.locator("#startResumeBtn").isDisabled()),
          "Resume button should enable for a valid signed archive",
        );

        await page.waitForSelector("#resumePinGroup:not(.is-hidden)", { timeout: 3000 });
        await page.fill("#resumePinInput", "000000");
        await page.click("#startResumeBtn");
        await page.waitForSelector("#sessionModalError:not(.is-hidden)", { timeout: 3000 });
        assert(
          await page.locator("#sessionModal").isVisible(),
          "Wrong PIN must block loading the .zip archive",
        );

        await page.fill("#resumePinInput", sessionPin);
        await page.click("#startResumeBtn");
        await page.waitForSelector("#sessionModal", { state: "hidden", timeout: 3000 });
        await page.waitForSelector("#onboardingModal.is-hidden", { state: "attached", timeout: 3000 });
        assert(
          ((await page.locator(".map-current-label").first().textContent()) ?? "").trim() === "Aitor Tilla",
          "Map stickman label must show Aitor Tilla after resume",
        );

        assert(
          (await page.locator("#studentBadge").textContent())?.includes("Aitor Tilla"),
          "Student badge did not restore after resume",
        );
        assert(
          (await page.locator("#globalStarsBadge").textContent())?.trim() === "★ 3/33",
          "Global stars did not restore to ★ 3/33",
        );
        assert(
          (await page.locator(".world-tab-btn").count()) === 2,
          "Resumed itinerary must keep only Mundo 1 and Mundo 3 visible",
        );
        assert(
          !(await page.locator('#marioMapStrip [data-level-node="N02"]').isDisabled()),
          "N02 should remain unlocked after resume",
        );

        // Confirm Attempt 1 and Attempt 2 survived intact in N01 popover.
        await page.click('#marioMapStrip [data-level-node="N01"]');
        await page.waitForSelector("#mapNodePopover:not(.is-hidden)", { timeout: 3000 });
        const popText = (await page.locator("#mapNodePopover").textContent()) ?? "";
        assert(
          popText.includes("Intento 1: 2★") && popText.includes("Intento 2: 3★"),
          `Expected both attempts in N01 popover after resume: ${popText}`,
        );

        console.log("[E2E] phase2-zip-resume passed (download, tamper block, full multi-day resume).");
      },
      { assertNoPii: /Aitor|Tilla/i },
    );
  },
};

if (import.meta.main) {
  runStandaloneSpec(phase2ZipResumeSpec).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
