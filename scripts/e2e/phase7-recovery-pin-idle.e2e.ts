/**
 * @file Phase 7 Playwright E2E specification for encrypted temporary local
 * recovery (`IndexedDB` + Web Crypto PBKDF2/AES-GCM), one-time Slide 4 PIN
 * masking, SQL statement + uncommitted transaction + half-typed draft replay,
 * World 1 answer draft recovery, and 5-minute inactivity lock with discard/reset.
 */

import { WORLD1_LEVELS } from "../../web/src/levels/world1";
import { assert, runStandaloneSpec, type E2eSpec } from "./helpers";

async function runSql(page: import("playwright-core").Page, sql: string): Promise<void> {
  await page.waitForSelector("#sqlEditorInput", { timeout: 5000 });
  await page.fill("#sqlEditorInput", sql);
  await page.click("#runSqlBtn");
}

export const phase7RecoveryPinIdleSpec: E2eSpec = {
  name: "phase7-recovery-pin-idle",
  async run(env) {
    // 1. SQL replay + uncommitted transaction + half-typed draft + 5-min idle lock.
    await env.withTrackedPage(
      async (page) => {
        await page.clock.install();
        await page.clock.resume();
        await page.goto(env.baseUrl, { waitUntil: "domcontentloaded" });

        await page.fill("#studentFirstName", "Zoila");
        await page.fill("#studentLastName", "Guerra");
        await page.fill("#studentGroup", "2º ASIR");
        await page.click("#startNewBtn");
        await page.waitForSelector("#sessionModal", { state: "hidden", timeout: 3000 });

        await page.waitForSelector("#onboardingModal:not(.is-hidden)", { timeout: 4000 });
        for (let step = 1; step < 4; step++) {
          await page.click("#onboardingNextBtn");
        }
        await page.waitForSelector('[data-onb-slide="4"]', { timeout: 4000 });

        const pinDisplay = ((await page.locator("[data-onb-pin-value]").textContent()) ?? "").trim();
        assert(/^\d{3}\s\d{3}$/.test(pinDisplay), `Unexpected PIN format: "${pinDisplay}"`);
        const pin = pinDisplay.replace(/\s+/g, "");

        assert(
          await page.locator("#onboardingPinConfirmBtn").isDisabled(),
          "PIN acknowledgment button must start disabled",
        );
        await page.clock.runFor(11_000);
        await page.waitForSelector("#onboardingPinConfirmBtn:not([disabled])", { timeout: 3000 });
        await page.click("#onboardingPinConfirmBtn");
        await page.waitForSelector('[data-onb-slide="5"]', { timeout: 4000 });

        // Revisiting Slide 4 must NEVER reveal the plaintext PIN again.
        await page.click("#onboardingPrevBtn");
        await page.waitForSelector("[data-onb-pin-masked]", { timeout: 3000 });
        assert(
          (await page.locator("[data-onb-pin-value]").count()) === 0,
          "Plaintext PIN must be wiped after acknowledgment",
        );
        await page.click("#onboardingNextBtn");
        await page.waitForSelector('[data-onb-slide="5"]', { timeout: 4000 });

        // Select Mundo 2 only (opens N08).
        for (const id of ["M1", "M3", "M4", "M5"] as const) {
          await page.click(`[data-pick-world="${id}"]`);
        }
        await page.click("#startAdventureBtn");
        await page.waitForSelector("#onboardingModal", { state: "hidden", timeout: 4000 });
        await page.waitForSelector("#sqlEditorInput", { timeout: 10000 });

        // Run SQL + leave an uncommitted transaction open + leave half-typed SQL in editor.
        await runSql(
          page,
          `CREATE TABLE videojuegos (id INTEGER PRIMARY KEY, titulo TEXT NOT NULL, precio REAL);
           INSERT INTO videojuegos (id, titulo, precio) VALUES (1, 'Chrono', 29.99);`,
        );
        await runSql(page, "BEGIN TRANSACTION;");
        await runSql(page, "UPDATE videojuegos SET precio = 19.99 WHERE id = 1;");
        await page.waitForSelector("#txBanner.is-open", { timeout: 4000 });
        await page.fill("#sqlEditorInput", "SELECT * FROM videoj");
        await page.waitForTimeout(600);

        // Reload page -> MUST NOT auto-resume; exposes initials only and opens Recovery tab immediately.
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForSelector("#sessionModal:not(.is-hidden)", { timeout: 4000 });
        await page.waitForSelector("#recoveryNoticeBanner:not(.is-hidden)", { timeout: 4000 });
        await page.waitForSelector("#recoverSessionForm:not(.is-hidden)", { timeout: 4000 });
        assert(
          await page.locator('.tab-btn[data-tab="recover"]').evaluate((el) => el.classList.contains("is-active")),
          "Recovery tab must be auto-selected immediately on reload when vault exists",
        );
        const noticeText = (await page.locator("#recoveryNoticeBanner").textContent()) ?? "";
        assert(
          noticeText.includes("Z. G.") && !noticeText.includes("Zoila Guerra"),
          `Recovery notice must reveal initials only, got: "${noticeText}"`,
        );

        // Wrong PIN fails cleanly.
        await page.fill("#recoverFirstName", "Zoila");
        await page.fill("#recoverLastName", "Guerra");
        await page.fill("#recoverGroup", "2º ASIR");
        await page.fill("#recoverPinInput", "000000");
        await page.click("#startRecoverBtn");
        await page.waitForSelector("#sessionModalError:not(.is-hidden)", { timeout: 4000 });

        // Wrong group fails cleanly even with right PIN.
        await page.fill("#recoverGroup", "1º DAW");
        await page.fill("#recoverPinInput", pin);
        await page.click("#startRecoverBtn");
        await page.waitForSelector("#sessionModalError:not(.is-hidden)", { timeout: 4000 });

        // Exact identity + PIN recovers tables, uncommitted tx banner, and half-typed SQL draft.
        await page.fill("#recoverGroup", "2º ASIR");
        await page.fill("#recoverPinInput", pin);
        await page.click("#startRecoverBtn");
        await page.waitForSelector("#sessionModal", { state: "hidden", timeout: 5000 });
        await page.waitForSelector("#sqlEditorInput", { timeout: 10000 });

        const restoredDraft = await page.locator("#sqlEditorInput").inputValue();
        assert(
          restoredDraft === "SELECT * FROM videoj",
          `Expected exact restored SQL draft, got: "${restoredDraft}"`,
        );
        const liveTablesText = (await page.locator("#liveTableViewerMount").textContent()) ?? "";
        assert(
          liveTablesText.includes("Chrono") && liveTablesText.includes("19.99"),
          `Expected replayed SQL rows in live tables, got: ${liveTablesText}`,
        );
        assert(
          await page.locator("#txBanner.is-open").isVisible(),
          "Uncommitted transaction banner must be restored via SQL replay",
        );
        assert(
          ((await page.locator(".map-current-label").first().textContent()) ?? "").trim() === "Zoila Guerra",
          "Map stickman label must show Zoila Guerra after recovery",
        );

        // Trigger 5-minute inactivity lock.
        await page.clock.fastForward(301_000);
        await page.waitForSelector("#idleLockModal:not(.is-hidden)", { timeout: 4000 });

        // Wrong PIN keeps lock closed.
        await page.fill("#idleLockPinInput", "111111");
        await page.click("#idleLockUnlockBtn");
        await page.waitForSelector("#idleLockError:not(.is-hidden)", { timeout: 3000 });

        // Real PIN unlocks cleanly with SQL draft intact.
        await page.fill("#idleLockPinInput", pin);
        await page.click("#idleLockUnlockBtn");
        await page.waitForSelector("#idleLockModal", { state: "hidden", timeout: 3000 });
        assert(
          (await page.locator("#sqlEditorInput").inputValue()) === "SELECT * FROM videoj",
          "SQL draft must survive idle unlock",
        );

        // Lock again and discard temporary vault -> reload must show zero recovery notice.
        await page.clock.fastForward(301_000);
        await page.waitForSelector("#idleLockModal:not(.is-hidden)", { timeout: 4000 });
        await page.click("#idleLockResetBtn");
        await page.waitForSelector("#sessionModal:not(.is-hidden)", { timeout: 4000 });
        await page.waitForTimeout(200);
        assert(
          await page.locator("#recoveryNoticeBanner").evaluate((el) => el.classList.contains("is-hidden")),
          "Discarding from idle lock must purge recovery metadata immediately",
        );
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForSelector("#sessionModal:not(.is-hidden)", { timeout: 4000 });
        await page.waitForTimeout(250);
        assert(
          await page.locator("#recoveryNoticeBanner").evaluate((el) => el.classList.contains("is-hidden")),
          "Discarded recovery vault must stay empty after reload",
        );
      },
      { assertNoPii: /Zoila|Guerra/i },
    );

    // 2. World 1 in-progress answers survive accidental reload at Android mobile viewport (390x844).
    await env.withTrackedPage(
      async (page) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.clock.install();
        await page.clock.resume();
        await page.goto(env.baseUrl, { waitUntil: "domcontentloaded" });

        await page.fill("#studentFirstName", "Aitor");
        await page.fill("#studentLastName", "Mentas");
        await page.click("#startNewBtn");
        await page.waitForSelector("#onboardingModal:not(.is-hidden)", { timeout: 4000 });
        for (let step = 1; step < 4; step++) {
          await page.click("#onboardingNextBtn");
        }
        await page.waitForSelector('[data-onb-slide="4"]', { timeout: 4000 });
        const pin = ((await page.locator("[data-onb-pin-value]").textContent()) ?? "")
          .replace(/\s+/g, "");
        await page.clock.runFor(11_000);
        await page.click("#onboardingPinConfirmBtn");
        await page.waitForSelector('[data-onb-slide="5"]', { timeout: 4000 });
        await page.click("#startAdventureBtn");
        await page.waitForSelector("#onboardingModal", { state: "hidden", timeout: 4000 });

        const firstTask = WORLD1_LEVELS.N01.practiceTasks[0]!;
        const firstOpt = firstTask.options[0]!;
        await page.click(`[data-task-id="${firstTask.id}"][data-option-id="${firstOpt.id}"]`);
        await page.waitForTimeout(300);

        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForSelector("#recoveryNoticeBanner:not(.is-hidden)", { timeout: 4000 });
        await page.waitForSelector("#recoverSessionForm:not(.is-hidden)", { timeout: 4000 });
        const mobileOrderCheck = await page.evaluate(() => {
          const pinTop = document.getElementById("recoverPinInput")!.getBoundingClientRect().top;
          const infoTop = document.getElementById("sessionInfoTitle")!.getBoundingClientRect().top;
          return { pinTop, infoTop };
        });
        assert(
          mobileOrderCheck.pinTop < mobileOrderCheck.infoTop,
          `On Android viewport (390x844), recovery PIN form must appear above intro info cards: ${JSON.stringify(mobileOrderCheck)}`,
        );
        await page.fill("#recoverFirstName", "Aitor");
        await page.fill("#recoverLastName", "Mentas");
        await page.fill("#recoverPinInput", pin);
        await page.click("#startRecoverBtn");
        await page.waitForSelector("#sessionModal", { state: "hidden", timeout: 5000 });

        const selectedAfter = await page
          .locator(`[data-task-id="${firstTask.id}"][data-option-id="${firstOpt.id}"]`)
          .getAttribute("aria-pressed");
        assert(selectedAfter === "true", "Selected World 1 answer must persist across reload recovery");

        console.log(
          "[E2E] phase7-recovery-pin-idle passed (PIN mask, SQL replay, txBanner, draft, W1 draft, 5m idle lock & reset).",
        );
      },
      { assertNoPii: /Aitor|Mentas/i },
    );
  },
};

if (import.meta.main) {
  runStandaloneSpec(phase7RecoveryPinIdleSpec).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
