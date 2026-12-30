/**
 * @file Phase 0 Playwright E2E specification.
 *
 * Verifies security headers, custom hashed SVG logo loading, stage modal isolation,
 * trilingual switching (ES/EN/FR) with humorous placeholder names, exact `:hover`
 * animated gradient links (`rotarColores`) without affecting buttons or map nodes,
 * zero browser storage usage, 5-world star counters, Super Mario serpentine SVG map,
 * panoramic full-map modal, star celebration reveal, Improvement Mode popover,
 * and mobile Quick Help modal scrolling (360x640 and 360x480).
 */

import { PLACEHOLDER_NAMES } from "../../web/src/i18n/placeholderNames";
import { WORLD1_LEVELS } from "../../web/src/levels/world1";
import { assert, completeWorld1Level, runStandaloneSpec, type E2eSpec } from "./helpers";

export const phase0ShellMapSpec: E2eSpec = {
  name: "phase0-shell-map",
  async run(env) {
    await env.withTrackedPage(
      async (page, tracker) => {
        await page.goto(env.baseUrl, { waitUntil: "domcontentloaded" });

        // 1. Verify production security headers on the main HTML entrypoint.
        const mainDocRes = tracker.responses.find((r) => r.url().split("?")[0] === env.baseUrl);
        assert(mainDocRes, "Main document response not recorded");
        const docHeaders = await mainDocRes.allHeaders();
        assert(docHeaders["x-content-type-options"] === "nosniff", "Missing nosniff header");
        assert(docHeaders["referrer-policy"] === "no-referrer", "Missing no-referrer header");
        assert(
          Boolean(docHeaders["content-security-policy"]?.includes("wasm-unsafe-eval")),
          "Missing CSP wasm-unsafe-eval directive",
        );

        // 2. Verify custom hashed SVG logo rendered cleanly.
        const logoInfo = await page.locator("#appHeader img.brand-logo").evaluate((img: HTMLImageElement) => ({
          src: img.getAttribute("src") ?? "",
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        }));
        assert(
          /\/assets\/logo-aprende-bases-de-datos\.[a-f0-9]{10}\.svg$/.test(logoInfo.src) &&
            logoInfo.complete &&
            logoInfo.naturalWidth > 0 &&
            logoInfo.naturalHeight > 0,
          `Custom hashed SVG logo failed to load: ${JSON.stringify(logoInfo)}`,
        );

        // 3. Verify stage-scoped session modal blocks #stageLayout while leaving header/footer active.
        const modalMetrics = await page.evaluate(() => {
          const header = document.getElementById("appHeader")!.getBoundingClientRect();
          const footer = document.getElementById("appFooter")!.getBoundingClientRect();
          const modal = document.getElementById("sessionModal")!.getBoundingClientRect();
          const stage = document.getElementById("stageLayout")!;
          return {
            headerBottom: header.bottom,
            modalTop: modal.top,
            modalBottom: modal.bottom,
            footerTop: footer.top,
            stageInert: stage.inert,
            stageAriaHidden: stage.getAttribute("aria-hidden"),
          };
        });
        assert(
          modalMetrics.modalTop >= modalMetrics.headerBottom - 1 &&
            modalMetrics.modalBottom <= modalMetrics.footerTop + 1 &&
            modalMetrics.stageInert &&
            modalMetrics.stageAriaHidden === "true",
          `Session modal isolation check failed: ${JSON.stringify(modalMetrics)}`,
        );

        // 4. Switch ES -> EN -> FR -> ES and validate humorous placeholder names.
        await page.click('#appFooter .flag-btn[data-lang="en"]');
        assert(
          (await page.locator("#sessionModalTitle").textContent())?.trim() === "Student identification",
          "EN modal title mismatch",
        );
        const enFirst = (await page.locator("#studentFirstName").getAttribute("placeholder")) ?? "";
        const enLast = (await page.locator("#studentLastName").getAttribute("placeholder")) ?? "";
        assert(
          PLACEHOLDER_NAMES.en.some((n) => enFirst === `e.g. ${n.firstName}` && enLast === `e.g. ${n.lastName}`),
          `Unexpected EN humorous placeholders: ${enFirst} / ${enLast}`,
        );

        await page.click('#sessionModal .flag-btn[data-lang="fr"]');
        assert(
          (await page.locator("#sessionModalTitle").textContent())?.trim() === "Identification de l'élève",
          "FR modal title mismatch",
        );
        const frFirst = (await page.locator("#studentFirstName").getAttribute("placeholder")) ?? "";
        const frLast = (await page.locator("#studentLastName").getAttribute("placeholder")) ?? "";
        assert(
          PLACEHOLDER_NAMES.fr.some((n) => frFirst === `Ex. : ${n.firstName}` && frLast === `Ex. : ${n.lastName}`),
          `Unexpected FR humorous placeholders: ${frFirst} / ${frLast}`,
        );

        await page.click('#sessionModal .flag-btn[data-lang="es"]');

        // 5. Verify exact animated gradient link `:hover` rule (rotarColores) with zero layout shift.
        const rightFooter = page.locator("#appFooter .footer-right");
        await rightFooter.scrollIntoViewIfNeeded();
        const rectBefore = await rightFooter.boundingBox();
        const footerLink = rightFooter.locator("a.footer-link").first();
        await footerLink.hover();
        const rectAfter = await rightFooter.boundingBox();
        assert(
          rectBefore &&
            rectAfter &&
            Math.abs(rectBefore.y - rectAfter.y) < 0.5 &&
            Math.abs(rectBefore.width - rectAfter.width) < 0.5,
          "Footer link hover caused layout shift",
        );
        const hoverStyle = await footerLink.evaluate((el) => {
          const s = window.getComputedStyle(el);
          return {
            animationName: s.animationName,
            backgroundClip: s.backgroundClip,
            backgroundImage: s.backgroundImage,
          };
        });
        assert(
          hoverStyle.animationName === "rotarColores" &&
            hoverStyle.backgroundClip === "text" &&
            hoverStyle.backgroundImage.includes("linear-gradient"),
          `Footer link hover mismatch: ${JSON.stringify(hoverStyle)}`,
        );

        // Buttons must NEVER inherit text-clipped transparent hover styles.
        const helpBtnHover = await page.locator("#helpBtn").evaluate((el) => {
          el.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
          const s = window.getComputedStyle(el);
          return { animationName: s.animationName, backgroundClip: s.backgroundClip };
        });
        assert(
          helpBtnHover.animationName !== "rotarColores" && helpBtnHover.backgroundClip !== "text",
          `Button incorrectly inherited link hover style: ${JSON.stringify(helpBtnHover)}`,
        );

        // 6. Start a session with humorous student Esther Colero and verify zero storage usage.
        await page.fill("#studentFirstName", "Esther");
        await page.fill("#studentLastName", "Colero");
        await page.fill("#studentGroup", "1º DAW");
        await page.click("#startNewBtn");
        await page.waitForSelector("#sessionModal", { state: "hidden", timeout: 3000 });

        const storageCounts = await page.evaluate(() => ({
          local: window.localStorage.length,
          session: window.sessionStorage.length,
        }));
        assert(storageCounts.local === 0 && storageCounts.session === 0, "Browser storage must remain empty");

        // 7. Verify 5-world bar counters and global star ratio (0/84).
        const worldStarsText = await page.locator(".world-tab-stars").allTextContents();
        assert(
          JSON.stringify(worldStarsText) ===
            JSON.stringify(["0 / 21 ★", "0 / 24 ★", "0 / 12 ★", "0 / 12 ★", "0 / 15 ★"]),
          `Unexpected initial world star counters: ${JSON.stringify(worldStarsText)}`,
        );
        assert(
          (await page.locator("#globalStarsBadge").textContent())?.trim() === "★ 0/84",
          "Global star counter should start at ★ 0/84",
        );

        // Map node buttons must not inherit link text-clip hover rules.
        const nodeBtnStyle = await page.locator('#marioMapStrip [data-level-node="N01"]').evaluate((el) => {
          const s = window.getComputedStyle(el);
          return { animationName: s.animationName, backgroundClip: s.backgroundClip };
        });
        assert(
          nodeBtnStyle.animationName !== "rotarColores" && nodeBtnStyle.backgroundClip !== "text",
          `Map node button incorrectly inherited link hover style: ${JSON.stringify(nodeBtnStyle)}`,
        );

        // 8. Complete N01 with 2 stars (real guide + practice without bonus) -> advance to N02.
        await completeWorld1Level(page, WORLD1_LEVELS.N01, { withBonus: false });
        await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 3000 });
        await page.waitForTimeout(600);
        const earnedStarsCount = await page
          .locator("#levelCelebrationModal .celebration-star-slot.is-earned")
          .count();
        assert(earnedStarsCount === 2, `Expected 2 animated stars earned, got ${earnedStarsCount}`);
        await page.click("[data-celebration-next]");
        await page.waitForSelector("#levelCelebrationModal", { state: "hidden", timeout: 3000 });

        assert(
          (await page.locator("#globalStarsBadge").textContent())?.trim() === "★ 2/84",
          "Global star counter should update to ★ 2/84 after clearing N01",
        );
        assert(
          !(await page.locator('#marioMapStrip [data-level-node="N02"]').isDisabled()),
          "N02 should unlock after clearing N01",
        );

        // 9. Re-open N01 popover and confirm Improvement Mode replay copy.
        await page.click('#marioMapStrip [data-level-node="N01"]');
        await page.waitForSelector("#mapNodePopover:not(.is-hidden)", { timeout: 3000 });
        const popText = (await page.locator("#mapNodePopover").textContent()) ?? "";
        assert(
          popText.includes("Repetir pantalla (Modo Mejora)") && popText.includes("Intento 1: 2★"),
          `Unexpected N01 popover text: ${popText}`,
        );
        await page.click('[data-popover-launch="improve"]');
        await page.waitForSelector("#mapNodePopover", { state: "hidden", timeout: 3000 });

        // Complete N01 replay with 3 stars (with bonus) -> verify new record badge and global ★ 3/84.
        await completeWorld1Level(page, WORLD1_LEVELS.N01, { withBonus: true });
        await page.waitForSelector("#levelCelebrationModal:not(.is-hidden)", { timeout: 3000 });
        const recordBadgeText =
          (await page.locator("#levelCelebrationModal .celebration-record-badge").textContent()) ?? "";
        assert(recordBadgeText.includes("¡Nuevo récord!"), `Missing new record badge: ${recordBadgeText}`);
        await page.waitForTimeout(900);
        assert(
          (await page.locator("#levelCelebrationModal .celebration-star-slot.is-earned").count()) === 3,
          "Expected 3 animated stars earned on replay",
        );
        await page.click("[data-celebration-next]");
        assert(
          (await page.locator("#globalStarsBadge").textContent())?.trim() === "★ 3/84",
          "Global star counter should update to ★ 3/84 after improving N01",
        );

        // 10. Expand panoramic full map modal and verify all 5 worlds render.
        await page.click("#expandMapBtn");
        await page.waitForSelector("#fullMapModal:not(.is-hidden)", { timeout: 3000 });
        assert(
          (await page.locator("#fullMapModal .full-map-world-card").count()) === 5,
          "Full panoramic map must display all 5 worlds",
        );
        await page.click("#fullMapModal [data-close-full-map]");
        await page.waitForSelector("#fullMapModal", { state: "hidden", timeout: 3000 });

        // 11. Mobile Quick Help modal viewport checks (360x640 and 360x480).
        await page.setViewportSize({ width: 360, height: 640 });
        await page.click("#helpBtn");
        await page.waitForSelector("#helpModal:not(.is-hidden)", { timeout: 3000 });
        const mobileMetrics = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>("#helpModal .modal-card")!.getBoundingClientRect();
          const body = document.querySelector<HTMLElement>("#helpModal .modal-body")!;
          const closeBtn = document
            .querySelector<HTMLElement>("#helpModal .modal-actions [data-close-help]")!
            .getBoundingClientRect();
          return {
            vw: window.innerWidth,
            vh: window.innerHeight,
            cardTop: card.top,
            cardBottom: card.bottom,
            cardLeft: card.left,
            cardRight: card.right,
            closeBottom: closeBtn.bottom,
            overflowY: window.getComputedStyle(body).overflowY,
          };
        });
        assert(
          mobileMetrics.cardTop >= 0 &&
            mobileMetrics.cardBottom <= mobileMetrics.vh + 1 &&
            mobileMetrics.cardLeft >= 0 &&
            mobileMetrics.cardRight <= mobileMetrics.vw + 1 &&
            mobileMetrics.closeBottom <= mobileMetrics.vh + 1 &&
            (mobileMetrics.overflowY === "auto" || mobileMetrics.overflowY === "scroll"),
          `Mobile help modal layout failed at 360x640: ${JSON.stringify(mobileMetrics)}`,
        );

        await page.setViewportSize({ width: 360, height: 480 });
        const shortMetrics = await page.evaluate(() => {
          const body = document.querySelector<HTMLElement>("#helpModal .modal-body")!;
          const closeRect = document
            .querySelector<HTMLElement>("#helpModal .modal-actions [data-close-help]")!
            .getBoundingClientRect();
          body.scrollTop = 100;
          return {
            vh: window.innerHeight,
            scrollHeight: body.scrollHeight,
            clientHeight: body.clientHeight,
            scrollTop: body.scrollTop,
            closeBottom: closeRect.bottom,
          };
        });
        assert(
          shortMetrics.scrollHeight > shortMetrics.clientHeight &&
            shortMetrics.scrollTop > 0 &&
            shortMetrics.closeBottom <= shortMetrics.vh + 1,
          `Mobile help modal scroll failed at 360x480: ${JSON.stringify(shortMetrics)}`,
        );

        await page.click("#helpModal .modal-actions [data-close-help]");
        await page.waitForSelector("#helpModal", { state: "hidden", timeout: 3000 });

        // 12. Verify vendored sql.js WASM boots cleanly under strict CSP and evaluates SQL.
        const wasmCheck = await page.evaluate(async () => {
          const scriptEl = document.querySelector<HTMLScriptElement>('script[src*="sqljs-"]');
          const scriptSrc = scriptEl?.getAttribute("src") ?? "";
          const match = scriptSrc.match(/^(\.\/assets\/sqljs-[a-f0-9]{10})\/sql-wasm\.js$/);
          const init = (
            window as Window & {
              initSqlJs?: (cfg: { locateFile: () => string }) => Promise<{
                Database: new () => { exec: (sql: string) => Array<{ values: number[][] }>; close: () => void };
              }>;
            }
          ).initSqlJs;
          if (!match || !init) {
            return { ok: false, scriptSrc, hasInit: Boolean(init), sum: null };
          }
          const SQL = await init({ locateFile: () => `${match[1]}/sql-wasm.wasm` });
          const db = new SQL.Database();
          const res = db.exec("SELECT 1 + 1;");
          const sum = res[0]?.values[0]?.[0] ?? null;
          db.close();
          return { ok: sum === 2, scriptSrc, hasInit: true, sum };
        });
        assert(
          wasmCheck.ok,
          `Vendored sql.js WASM check failed under strict CSP: ${JSON.stringify(wasmCheck)}`,
        );

        console.log("[E2E] phase0-shell-map passed (headers, logo, i18n, hover, map, stars, mobile, sql.js WASM).");
      },
      { assertNoPii: /Esther|Colero/i },
    );
  },
};

if (import.meta.main) {
  runStandaloneSpec(phase0ShellMapSpec).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
