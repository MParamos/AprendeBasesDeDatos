/**
 * Animated level-to-level transition overlay featuring the generic stick figure
 * walking from the origin node to the destination node and shattering the
 * padlock when entering a newly unlocked screen.
 */

import {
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
  options: { readonly isAudioMuted: () => boolean },
): LevelTransitionController {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay transition-overlay is-hidden";
  overlay.id = "levelTransitionOverlay";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  modalsRoot.appendChild(overlay);

  let timers: number[] = [];

  const clearTimers = () => {
    for (const timer of timers) {
      window.clearTimeout(timer);
    }
    timers = [];
  };

  const close = () => {
    clearTimers();
    overlay.classList.remove("is-fading");
    overlay.classList.add("is-hidden");
    overlay.innerHTML = "";
  };

  const play = ({ fromLevelId, toLevelId, unlockingPadlock }: LevelTransitionOptions) => {
    clearTimers();
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      close();
      return;
    }

    const lang = i18n.getLang();
    const fromLevel = getLevelById(fromLevelId);
    const toLevel = getLevelById(toLevelId);
    const toWorld = getWorldById(toLevel.worldId);

    const heading =
      unlockingPadlock && fromLevel.worldId !== toLevel.worldId
        ? i18n.t("transition_unlocking_world", { world: toWorld.id, title: toWorld.title[lang] })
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
        <div class="transition-kicker">${escapeHtml(`${toWorld.icon} ${toWorld.id} · ${toWorld.title[lang]}`)}</div>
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

        <button type="button" class="btn btn-secondary btn-sm transition-skip-btn" data-transition-skip>
          ${escapeHtml(i18n.t("transition_skip_hint"))}
        </button>
      </div>
    `;

    overlay.classList.remove("is-fading");
    overlay.classList.remove("is-hidden");

    overlay.querySelector("[data-transition-skip]")?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      close();
    });

    if (unlockingPadlock) {
      timers.push(
        window.setTimeout(() => {
          if (!options.isAudioMuted()) {
            playPadlockBreakSound();
          }
        }, 920),
      );
      timers.push(
        window.setTimeout(() => {
          overlay.classList.add("is-fading");
        }, 1420),
      );
      timers.push(window.setTimeout(close, 1650));
    } else {
      timers.push(
        window.setTimeout(() => {
          overlay.classList.add("is-fading");
        }, 720),
      );
      timers.push(window.setTimeout(close, 900));
    }
  };

  overlay.addEventListener("click", () => {
    close();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.classList.contains("is-hidden")) {
      close();
    }
  });

  return { play, close };
}
