/**
 * Animated level-to-level transition overlay featuring the generic stick figure
 * walking from the origin node to the destination node and shattering the
 * padlock when entering a newly unlocked screen.
 *
 * Uses a relaxed animation pace and waits for the student to click the
 * "Continue" button (or press Escape/Enter) rather than auto-dismissing.
 */

import {
  formatWorldLabel,
  getLevelById,
  getWorldById,
  type LevelId,
  type LevelManifestEntry,
} from "../../../shared/curriculumManifest";
import type { I18nStore } from "../i18n/i18nStore";
import { playPadlockBreakSound } from "./celebrationFanfare";
import { escapeHtml } from "./html";
import { renderBreakingPadlockSvg, renderStickFigureSvg } from "./stickFigure";

export interface LevelTransitionOptions {
  readonly fromLevelId: LevelId;
  readonly toLevelId: LevelId;
  readonly unlockingPadlock: boolean;
}

export interface LevelTransitionController {
  play(options: LevelTransitionOptions): void;
  close(): void;
}

function getTransitionNodeIcon(kind: LevelManifestEntry["kind"]): string {
  if (kind === "challenge") return "🏆";
  if (kind === "sql_guided") return "💻";
  return "💡";
}

export function mountLevelTransitionOverlay(
  modalsRoot: HTMLElement,
  i18n: I18nStore,
  options: {
    readonly isAudioMuted: () => boolean;
    readonly onSaveZip: () => Promise<boolean>;
  },
): LevelTransitionController {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay transition-overlay is-hidden";
  overlay.id = "levelTransitionOverlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-live", "polite");
  modalsRoot.appendChild(overlay);

  let soundTimer: number | null = null;

  const clearTimers = () => {
    if (soundTimer !== null) {
      window.clearTimeout(soundTimer);
      soundTimer = null;
    }
  };

  const close = () => {
    clearTimers();
    overlay.classList.remove("is-fading");
    overlay.classList.add("is-hidden");
    overlay.innerHTML = "";
  };

  const play = ({ fromLevelId, toLevelId, unlockingPadlock }: LevelTransitionOptions) => {
    clearTimers();

    const lang = i18n.getLang();
    const fromLevel = getLevelById(fromLevelId);
    const toLevel = getLevelById(toLevelId);
    const toWorld = getWorldById(toLevel.worldId);
    const toWorldLabel = formatWorldLabel(toWorld.id, lang);

    const heading =
      unlockingPadlock && fromLevel.worldId !== toLevel.worldId
        ? i18n.t("transition_unlocking_world", { world: toWorldLabel, title: toWorld.title[lang] })
        : unlockingPadlock
          ? i18n.t("transition_unlocking_level", {
              code: toLevel.code,
              title: toLevel.title[lang],
            })
          : i18n.t("transition_moving_level", {
              code: toLevel.code,
              title: toLevel.title[lang],
            });

    overlay.innerHTML = `
      <div
        class="transition-stage-card"
        data-from-level="${fromLevel.id}"
        data-to-level="${toLevel.id}"
        data-unlocking="${String(unlockingPadlock)}"
      >
        <div class="transition-kicker">${escapeHtml(`${toWorld.icon} ${toWorldLabel} · ${toWorld.title[lang]}`)}</div>
        <h2 class="transition-title">${escapeHtml(heading)}</h2>

        <div class="transition-track-scene${unlockingPadlock ? " is-unlocking" : " is-moving"}">
          <div class="transition-node transition-node--from">
            <span class="transition-node-icon" aria-hidden="true">${getTransitionNodeIcon(fromLevel.kind)}</span>
            <span class="transition-node-code">${fromLevel.code}</span>
          </div>

          <div class="transition-path-bar" aria-hidden="true">
            <div class="transition-path-fill"></div>
          </div>

          <div class="transition-node transition-node--to${unlockingPadlock ? " is-sealed" : ""}">
            <span class="transition-node-icon" aria-hidden="true">${getTransitionNodeIcon(toLevel.kind)}</span>
            <span class="transition-node-code">${toLevel.code}</span>
            ${
              unlockingPadlock
                ? `<div class="transition-padlock-wrap">${renderBreakingPadlockSvg()}</div>`
                : ""
            }
          </div>

          <div class="transition-stickman">
            ${renderStickFigureSvg({ className: "transition-stickman-svg", variant: "walker" })}
          </div>
        </div>

        <p class="transition-save-reminder" data-transition-save-reminder>
          ${escapeHtml(i18n.t("transition_save_reminder"))}
        </p>

        <div class="transition-save-feedback is-hidden" data-transition-save-feedback role="status" aria-live="polite"></div>

        <div class="transition-actions">
          <button type="button" class="btn btn-secondary transition-save-btn" data-transition-save-zip>
            ${escapeHtml(i18n.t("transition_save_zip_btn"))}
          </button>
          <button type="button" class="btn btn-primary transition-continue-btn" data-transition-continue>
            ${escapeHtml(i18n.t("transition_continue_btn"))}
          </button>
        </div>
      </div>
    `;

    overlay.classList.remove("is-fading");
    overlay.classList.remove("is-hidden");

    const saveBtn = overlay.querySelector<HTMLButtonElement>("[data-transition-save-zip]");
    const feedbackEl = overlay.querySelector<HTMLDivElement>("[data-transition-save-feedback]");
    saveBtn?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      void options.onSaveZip().then((ok) => {
        if (!feedbackEl) return;
        feedbackEl.textContent = i18n.t(ok ? "transition_save_done" : "toast_save_error");
        feedbackEl.classList.toggle("is-error", !ok);
        feedbackEl.classList.remove("is-hidden");
      });
    });

    const continueBtn = overlay.querySelector<HTMLButtonElement>("[data-transition-continue]");
    continueBtn?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      close();
    });
    continueBtn?.focus();

    if (
      unlockingPadlock &&
      typeof window !== "undefined" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      soundTimer = window.setTimeout(() => {
        if (!options.isAudioMuted()) {
          playPadlockBreakSound();
        }
        soundTimer = null;
      }, 2380);
    }
  };

  window.addEventListener("keydown", (event) => {
    if ((event.key === "Escape" || event.key === "Enter") && !overlay.classList.contains("is-hidden")) {
      event.preventDefault();
      close();
    }
  });

  return { play, close };
}
