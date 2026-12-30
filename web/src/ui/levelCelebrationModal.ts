/**
 * Celebratory level-completion modal with sequential star reveals (150ms / 450ms / 750ms),
 * lightweight canvas confetti burst (honoring `prefers-reduced-motion`), optional Web Audio
 * chimes, transparent evaluation breakdown, and next/replay/save actions.
 */

import { formatWorldLabel, getLevelById } from "../../../shared/curriculumManifest";
import type { CelebrationSummary, LevelId } from "../domain/types";
import type { I18nStore } from "../i18n/i18nStore";
import type { TranslationKey } from "../i18n/translations";
import { playCelebrationChord, playStarChime } from "./celebrationFanfare";
import { escapeHtml } from "./html";

export interface CelebrationCallbacks {
  readonly isAudioMuted: () => boolean;
  readonly onNext: (nextLevelId: LevelId) => void;
  readonly onReplay: (levelId: LevelId) => void;
  readonly onRetryFailed?: (levelId: LevelId) => void;
  readonly onSaveZip: () => void;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  angle: number;
  spin: number;
}

const CONFETTI_COLORS = ["#fbbf24", "#10b981", "#3b82f6", "#f59e0b", "#34d399"] as const;

export function mountLevelCelebrationModal(
  modalsRoot: HTMLElement,
  i18n: I18nStore,
  callbacks: CelebrationCallbacks,
): { open: (summary: CelebrationSummary) => void; close: () => void } {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay celebration-modal-overlay is-hidden";
  overlay.id = "levelCelebrationModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "celebrationTitle");

  const canvas = document.createElement("canvas");
  canvas.className = "celebration-confetti-canvas";
  canvas.setAttribute("aria-hidden", "true");
  overlay.appendChild(canvas);

  const card = document.createElement("div");
  card.className = "modal-card modal-card--celebration";
  overlay.appendChild(card);

  modalsRoot.appendChild(overlay);

  let starTimers: number[] = [];
  let confettiRaf: number | null = null;

  const clearAnimations = () => {
    for (const timer of starTimers) {
      window.clearTimeout(timer);
    }
    starTimers = [];
    if (confettiRaf !== null) {
      window.cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const launchConfetti = (intensity: 1 | 2 | 3) => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const count = intensity === 3 ? 68 : 34;
    const particles: ConfettiParticle[] = Array.from({ length: count }, (_, idx) => ({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.18 + Math.random() * 40,
      vx: (Math.random() - 0.5) * 6.5,
      vy: -3 - Math.random() * 4.5,
      w: 6 + Math.random() * 5,
      h: 9 + Math.random() * 6,
      color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length]!,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.22,
    }));

    const startMs = performance.now();
    const durationMs = 2000;

    const tick = (now: number) => {
      const elapsed = now - startMs;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fade = Math.max(0, 1 - elapsed / durationMs);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        p.angle += p.spin;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (elapsed < durationMs) {
        confettiRaf = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiRaf = null;
      }
    };

    confettiRaf = window.requestAnimationFrame(tick);
  };

  const close = () => {
    clearAnimations();
    overlay.classList.add("is-hidden");
  };

  const open = (summary: CelebrationSummary) => {
    clearAnimations();
    const level = getLevelById(summary.levelId);
    const isFailed = summary.stars === 0;
    const isPerfect = summary.stars === 3;
    const isBlind = Boolean(summary.blindConceptResult);

    card.className = `modal-card modal-card--celebration${isPerfect ? " is-perfect" : ""}${isFailed ? " is-failed" : ""}`;

    const titleText = isFailed
      ? i18n.t("celebration_failed_title", { code: level.code })
      : i18n.t("celebration_title", { code: level.code });

    const recordText = isFailed
      ? i18n.t("celebration_failed_attempt", { num: summary.attemptNumber })
      : summary.attemptNumber === 1
        ? i18n.t("celebration_first_clear", { stars: summary.stars })
        : summary.isNewRecord
          ? i18n.t("celebration_new_record", {
              prev: summary.previousBestStars,
              next: summary.stars,
            })
          : i18n.t("celebration_attempt_saved", {
              num: summary.attemptNumber,
              best: Math.max(summary.previousBestStars, summary.stars),
            });

    let detailsHtml = "";
    if (isBlind && summary.blindConceptResult) {
      const { failedCount, totalEvaluated } = summary.blindConceptResult;
      detailsHtml = `
        <div class="celebration-blind-summary" data-blind-failures="${failedCount}/${totalEvaluated}">
          ${escapeHtml(
            i18n.t("celebration_blind_failures", {
              failed: failedCount,
              total: totalEvaluated,
            }),
          )}
        </div>
      `;
    } else {
      const checklistHtml = summary.checklist
        .map(
          (item) => `
            <li class="celebration-check-item ${item.passed ? "is-passed" : "is-missed"}">
              <span aria-hidden="true">${item.passed ? "✅" : "○"}</span>
              <span>${escapeHtml(i18n.t(item.labelKey as TranslationKey))}</span>
            </li>
          `,
        )
        .join("");
      const tipText = summary.tipKey ? i18n.t(summary.tipKey as TranslationKey) : "";
      detailsHtml = `
        <div>
          <h3 class="workspace-panel-title" style="text-align:left;margin-bottom:0.35rem;">
            ${escapeHtml(i18n.t("celebration_checklist_title"))}
          </h3>
          <ul class="celebration-checklist">${checklistHtml}</ul>
        </div>
        ${tipText ? `<p class="celebration-tip">${escapeHtml(tipText)}</p>` : ""}
      `;
    }

    const nextLabel = summary.nextLevelId
      ? summary.nextWorldId && summary.nextWorldId !== level.worldId
        ? i18n.t("celebration_btn_next_world", {
            world: formatWorldLabel(summary.nextWorldId, i18n.getLang()),
          })
        : i18n.t("celebration_btn_next")
      : i18n.t("celebration_btn_finish");

    const actionsHtml = isFailed
      ? `
        <button type="button" class="btn btn-primary" data-celebration-retry>
          ${escapeHtml(i18n.t("celebration_btn_retry"))}
        </button>
        <button type="button" class="btn btn-secondary" data-celebration-save>
          ${escapeHtml(i18n.t("btn_save_zip"))}
        </button>
      `
      : `
        ${
          summary.stars < 3
            ? `<button type="button" class="btn btn-gold" data-celebration-replay>${escapeHtml(
                i18n.t("celebration_btn_replay"),
              )}</button>`
            : ""
        }
        <button type="button" class="btn btn-secondary" data-celebration-save>
          ${escapeHtml(i18n.t("btn_save_zip"))}
        </button>
        <button type="button" class="btn btn-primary" data-celebration-next>
          ${escapeHtml(nextLabel)}
        </button>
      `;

    card.innerHTML = `
      <div class="modal-header">
        <h2 class="modal-title" id="celebrationTitle">${escapeHtml(titleText)}</h2>
        <div class="mparamos-line"></div>
      </div>

      <div class="celebration-stars-row" aria-label="${summary.stars}/3 ★">
        ${[1, 2, 3]
          .map(
            (slot) => `
              <div class="celebration-star-slot" data-star-slot="${slot}">
                <span class="celebration-star-flash" aria-hidden="true"></span>
                <span class="celebration-star" aria-hidden="true">☆</span>
              </div>
            `,
          )
          .join("")}
      </div>

      <span class="celebration-record-badge${summary.isNewRecord ? " is-record" : ""}">
        ${escapeHtml(recordText)}
      </span>

      ${detailsHtml}

      <div class="modal-actions celebration-actions">
        ${actionsHtml}
      </div>
    `;

    overlay.classList.remove("is-hidden");

    if (!isFailed) {
      launchConfetti(summary.stars as 1 | 2 | 3);
      const revealDelays: ReadonlyArray<readonly [1 | 2 | 3, number]> = [
        [1, 150],
        [2, 450],
        [3, 750],
      ];
      for (const [slot, delayMs] of revealDelays) {
        if (slot > summary.stars) break;
        const timer = window.setTimeout(() => {
          const slotEl = card.querySelector<HTMLElement>(`[data-star-slot="${slot}"]`);
          const starGlyph = slotEl?.querySelector<HTMLElement>(".celebration-star");
          if (slotEl && starGlyph) {
            slotEl.classList.add("is-earned");
            starGlyph.textContent = "★";
          }
          if (!callbacks.isAudioMuted()) {
            if (slot === summary.stars && summary.stars === 3) {
              playCelebrationChord(3);
            } else {
              playStarChime(slot);
            }
          }
        }, delayMs);
        starTimers.push(timer);
      }
    }

    card.querySelector("[data-celebration-retry]")?.addEventListener("click", () => {
      close();
      callbacks.onRetryFailed?.(summary.levelId);
    });
    card.querySelector("[data-celebration-replay]")?.addEventListener("click", () => {
      close();
      callbacks.onReplay(summary.levelId);
    });
    card.querySelector("[data-celebration-save]")?.addEventListener("click", () => {
      callbacks.onSaveZip();
    });
    card.querySelector("[data-celebration-next]")?.addEventListener("click", () => {
      close();
      if (summary.nextLevelId) {
        callbacks.onNext(summary.nextLevelId);
      }
    });
  };

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.classList.contains("is-hidden")) {
      close();
    }
  });

  return { open, close };
}
