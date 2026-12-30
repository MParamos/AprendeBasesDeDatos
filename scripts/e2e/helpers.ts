/**
 * @file Shared Playwright E2E harness for Aprende Bases de Datos.
 *
 * Serves `dist/` under `/aprende-bases-de-datos/` with production security headers
 * (and proxies `/video/` + `/img/` from the sibling `../Main` site folder), launches
 * headless Chromium, and asserts zero console errors, zero page errors, zero 4xx/5xx
 * responses, and zero PII/non-GET leaks.
 */

import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import type { Browser, Page, Response } from "playwright-core";
import { chromium } from "playwright-core";
import { verifyConceptChoice } from "../../web/src/domain/answerHash";

export const PROJECT_ROOT = resolve(import.meta.dir, "../..");
export const DIST_DIR = join(PROJECT_ROOT, "dist");
export const MPARAMOS_MAIN_DIR = resolve(PROJECT_ROOT, "../Main");
export const SUBPATH = "/aprende-bases-de-datos";

const CHROMIUM_CANDIDATES = [
  process.env.CHROMIUM_PATH,
  join(homedir(), ".cache/ms-playwright/chromium-1200/chrome-linux64/chrome"),
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
].filter((p): p is string => Boolean(p));

const MIME_MAP: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
};

const CSP_HEADER =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://stats.miguelparamos.es; worker-src 'self' blob:; media-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://stats.miguelparamos.es; object-src 'none'; frame-ancestors 'self'; base-uri 'self'";

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`E2E ASSERTION FAILED: ${message}`);
  }
}

export interface E2eTracker {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
  readonly piiLeakRequests: string[];
  readonly failedRequests: string[];
  readonly responses: Response[];
}

export interface E2eEnvironment {
  readonly browser: Browser;
  readonly baseUrl: string;
  readonly tempDownloadDir: string;
  withTrackedPage(
    run: (page: Page, tracker: E2eTracker) => Promise<void>,
    options?: { readonly assertNoPii?: RegExp },
  ): Promise<void>;
}

export interface E2eSpec {
  readonly name: string;
  readonly run: (env: E2eEnvironment) => Promise<void>;
}

export async function withE2eEnvironment(fn: (env: E2eEnvironment) => Promise<void>): Promise<void> {
  const executablePath = CHROMIUM_CANDIDATES.find((p) => existsSync(p));
  assert(executablePath, "No Chromium binary found to run Playwright E2E tests.");

  const externalTargetUrl = process.env.E2E_TARGET_URL?.trim();
  const server = externalTargetUrl
    ? null
    : Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        fetch(req) {
          const url = new URL(req.url);
          if (url.pathname === SUBPATH) {
            return new Response(null, { status: 301, headers: { Location: `${SUBPATH}/` } });
          }
          if (url.pathname.startsWith(`${SUBPATH}/`)) {
            let rel = url.pathname.slice(`${SUBPATH}/`.length);
            if (!rel || rel.endsWith("/")) rel += "index.html";
            else if (rel === "corrector") rel = "corrector.html";
            const filePath = resolve(DIST_DIR, rel);
            if (!filePath.startsWith(DIST_DIR) || !existsSync(filePath)) {
              return new Response("Not Found", { status: 404 });
            }
            const mime = MIME_MAP[extname(filePath)] || "application/octet-stream";
            return new Response(Bun.file(filePath), {
              headers: {
                "Content-Type": mime,
                "X-Content-Type-Options": "nosniff",
                "Referrer-Policy": "no-referrer",
                "Content-Security-Policy": CSP_HEADER,
              },
            });
          }
          if (url.pathname.startsWith("/video/") || url.pathname.startsWith("/img/")) {
            const decoded = decodeURIComponent(url.pathname.slice(1));
            const filePath = resolve(MPARAMOS_MAIN_DIR, decoded);
            if (filePath.startsWith(MPARAMOS_MAIN_DIR) && existsSync(filePath)) {
              const mime = MIME_MAP[extname(filePath)] || "application/octet-stream";
              return new Response(Bun.file(filePath), { headers: { "Content-Type": mime } });
            }
            return new Response(null, { status: 204 });
          }
          return new Response("Not Found", { status: 404 });
        },
      });

  const baseUrl = externalTargetUrl || `http://127.0.0.1:${server!.port}${SUBPATH}/`;
  const tempDownloadDir = mkdtempSync(join(tmpdir(), "aprende-bd-e2e-"));
  const browser = await chromium.launch({ executablePath, headless: true });

  const env: E2eEnvironment = {
    browser,
    baseUrl,
    tempDownloadDir,
    async withTrackedPage(run, options = {}) {
      const ctx = await browser.newContext({ acceptDownloads: true });
      const page = await ctx.newPage();
      const tracker: E2eTracker = {
        consoleErrors: [],
        pageErrors: [],
        piiLeakRequests: [],
        failedRequests: [],
        responses: [],
      };
      page.on("console", (msg) => {
        if (msg.type() === "error") tracker.consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => tracker.pageErrors.push(err.message));
      page.on("request", (req) => {
        if (req.url().startsWith("https://stats.miguelparamos.es/")) return;
        const payload = `${req.url()} ${req.postData() ?? ""}`;
        const piiMatch = options.assertNoPii ? options.assertNoPii.test(payload) : false;
        if (piiMatch || req.method() !== "GET") {
          tracker.piiLeakRequests.push(`${req.method()} ${req.url()}`);
        }
      });
      page.on("response", (res) => {
        tracker.responses.push(res);
        if (res.status() >= 400) {
          tracker.failedRequests.push(`${res.status()} ${res.url()}`);
        }
      });

      try {
        await run(page, tracker);
        assert(
          tracker.piiLeakRequests.length === 0,
          `PII leak or non-GET request detected: ${tracker.piiLeakRequests.join(", ")}`,
        );
        assert(
          tracker.failedRequests.length === 0,
          `Failed HTTP requests: ${tracker.failedRequests.join(", ")}`,
        );
        assert(
          tracker.consoleErrors.length === 0,
          `Browser console errors: ${tracker.consoleErrors.join(" | ")}`,
        );
        assert(
          tracker.pageErrors.length === 0,
          `Uncaught page errors: ${tracker.pageErrors.join(" | ")}`,
        );
      } finally {
        await ctx.close();
      }
    },
  };

  try {
    await fn(env);
  } finally {
    await browser.close();
    server?.stop(true);
    rmSync(tempDownloadDir, { recursive: true, force: true });
  }
}

export async function runStandaloneSpec(spec: E2eSpec): Promise<void> {
  await withE2eEnvironment(async (env) => {
    await spec.run(env);
  });
}

/**
 * Shared Playwright helper that completes any World 1 level (`N01`–`N07`)
 * through the real stepper, optional N05 anomaly cells, practice tasks,
 * and optional bonus tasks.
 */
export async function completeWorld1Level(
  page: Page,
  def: import("../../web/src/levels/world1/types").World1LevelDefinition,
  options: {
    readonly withBonus?: boolean;
    readonly useHint?: boolean;
    readonly wrongPracticeCount?: number;
  } = {},
): Promise<void> {
  // Walk all stepper steps until the guide completion badge appears (skip if already done).
  const nextStepBtn = page.locator("[data-step-next]");
  for (let i = 1; i < def.steps.length; i++) {
    if (await nextStepBtn.isDisabled()) break;
    await nextStepBtn.click();
  }

  // Handle N05 flat-table anomaly cell clicking if present (idempotent toggle).
  if (def.cellAnomalyChallenge) {
    const expectedAnomalyCells = new Set(["r1-c4", "r2-c4"]);
    for (const row of def.cellAnomalyChallenge.rows) {
      for (const cell of row.cells) {
        const btn = page.locator(`[data-anomaly-cell="${cell.cellId}"]`);
        const isSelected = (await btn.getAttribute("aria-pressed")) === "true";
        if (expectedAnomalyCells.has(cell.cellId) !== isSelected) {
          await btn.click();
        }
      }
    }
  }

  if (options.useHint && def.practiceTasks[0]) {
    await page.click(`[data-hint-task="${def.practiceTasks[0].id}"]`);
  }

  const wrongCount = options.wrongPracticeCount ?? 0;
  for (let idx = 0; idx < def.practiceTasks.length; idx++) {
    const task = def.practiceTasks[idx]!;
    const correctOpt = task.options.find((opt) =>
      verifyConceptChoice(def.id, task.id, opt.id, task.answerHash),
    )!;
    const wrongOpt = task.options.find((opt) => opt.id !== correctOpt.id) ?? correctOpt;
    const targetOptionId = idx < wrongCount ? wrongOpt.id : correctOpt.id;
    await page.click(`[data-task-id="${task.id}"][data-option-id="${targetOptionId}"]`);
  }

  if (options.withBonus) {
    for (const task of def.bonusTasks) {
      const correctOpt = task.options.find((opt) =>
        verifyConceptChoice(def.id, task.id, opt.id, task.answerHash),
      )!;
      await page.click(`[data-task-id="${task.id}"][data-option-id="${correctOpt.id}"]`);
    }
  }

  await page.click("#completeWorld1Btn");
}

/**
 * Walks through the 5-step animated onboarding modal, reads the unique one-time
 * 6-digit PIN from Slide 4, waits for the 10-second acknowledgment countdown,
 * optionally picks a subset of worlds (or clicks Full Experience), and starts
 * the session.
 */
export async function completeOnboarding(
  page: Page,
  options: {
    readonly selectedWorlds?: readonly import("../../shared/curriculumManifest").WorldId[];
    readonly clickFullExperience?: boolean;
  } = {},
): Promise<{ readonly pin: string }> {
  await page.waitForSelector("#onboardingModal:not(.is-hidden)", { timeout: 4000 });
  // Slides 1 -> 2 -> 3 -> 4
  for (let step = 1; step < 4; step++) {
    await page.click("#onboardingNextBtn");
  }
  await page.waitForSelector('[data-onb-slide="4"]', { timeout: 4000 });

  const pinDisplay = ((await page.locator("[data-onb-pin-value]").textContent()) ?? "").trim();
  assert(/^\d{3}\s\d{3}$/.test(pinDisplay), `Unexpected Slide 4 PIN format: "${pinDisplay}"`);
  assert(
    await page.locator("#onboardingPinConfirmBtn").isDisabled(),
    "Slide 4 PIN confirmation button must start disabled during 10s countdown",
  );
  assert(
    await page.locator('[data-onb-dot="4"]').isDisabled(),
    "Slide 5 dot must stay disabled until Slide 4 PIN is acknowledged",
  );

  await page.waitForSelector("#onboardingPinConfirmBtn:not([disabled])", { timeout: 15000 });
  await page.click("#onboardingPinConfirmBtn");

  await page.waitForSelector('[data-onb-slide="5"]', { timeout: 4000 });
  await page.waitForSelector("[data-onb-worlds-warning]", { state: "visible", timeout: 4000 });

  if (options.clickFullExperience) {
    await page.click("#selectAllWorldsBtn");
  } else if (options.selectedWorlds) {
    const desired = new Set<string>(options.selectedWorlds);
    for (const id of ["M1", "M2", "M3", "M4", "M5"] as const) {
      const btn = page.locator(`[data-pick-world="${id}"]`);
      const pressed = (await btn.getAttribute("aria-pressed")) === "true";
      if (desired.has(id) !== pressed) {
        await btn.click();
      }
    }
  }

  await page.click("#startAdventureBtn");
  await page.waitForSelector("#onboardingModal", { state: "hidden", timeout: 4000 });
  return { pin: pinDisplay.replace(/\s+/g, "") };
}

/**
 * Waits for the manual-continue level transition overlay and clicks Continue.
 */
export async function dismissLevelTransition(page: Page): Promise<void> {
  await page.waitForSelector("#levelTransitionOverlay:not(.is-hidden) [data-transition-continue]", {
    timeout: 4000,
  });
  await page.click("[data-transition-continue]");
  await page.waitForSelector("#levelTransitionOverlay", { state: "hidden", timeout: 4000 });
}
