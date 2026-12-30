/**
 * Stage-scoped animated onboarding tutorial and selective-world picker shown
 * right after entering student details on a new session.
 *
 * Explains platform structure (Worlds and Zones), rule-of-three grading on stars,
 * encrypted temporary IndexedDB crash/reload recovery + mandatory `.zip` backups,
 * generates a unique one-time 6-digit PIN with a 10-second acknowledgment gate
 * before wiping the plaintext PIN from memory, and lets the student choose any
 * subset of worlds (or Full Experience).
 */

import {
  ALL_WORLD_IDS,
  WORLDS,
  formatWorldLabel,
  getMaxStarsForWorlds,
  getSelectedLevels,
  normalizeSelectedWorlds,
  type WorldId,
} from "../../../shared/curriculumManifest";
import { formatPinDisplay, generateSessionPin } from "../domain/sessionPin";
import type { SessionPinAuth, StudentProfile } from "../domain/types";
import type { I18nStore } from "../i18n/i18nStore";
import type { TranslationKey } from "../i18n/translations";
import {
  deriveRecoveryKey,
  generateRandomHex,
  type RecoveryVaultSessionKey,
} from "../session/localRecoveryVault";
import { escapeHtml } from "./html";
import { renderStickFigureSvg } from "./stickFigure";

const TOTAL_SLIDES = 5;
const PIN_SLIDE_INDEX = 3;
const PIN_CONFIRM_COUNTDOWN_SECONDS = 10;

export interface OnboardingCompletionResult {
  readonly student: StudentProfile;
  readonly selectedWorlds: readonly WorldId[];
  readonly pinAuth: SessionPinAuth;
  readonly vaultKey: RecoveryVaultSessionKey;
}

export interface OnboardingModalController {
  open(student: StudentProfile): void;
  close(): void;
}

function renderSlideVisual(
  slideIdx: number,
  i18n: I18nStore,
  pinState: { readonly pin: string | null; readonly acknowledged: boolean },
): string {
  switch (slideIdx) {
    case 0:
      return `
        <div class="onb-visual onb-visual--welcome" aria-hidden="true">
          <div class="onb-welcome-actor">
            ${renderStickFigureSvg({ className: "onb-stickman-svg", variant: "walker" })}
          </div>
          <div class="onb-welcome-db">
            <div class="onb-mini-sql-pill">SELECT * FROM aprendizaje;</div>
            <div class="onb-mini-grid">
              <span></span><span></span><span></span>
              <span></span><span></span><span></span>
            </div>
          </div>
        </div>
      `;
    case 1:
      return `
        <div class="onb-visual onb-visual--map" aria-hidden="true">
          <div class="onb-map-node is-done">💡</div>
          <div class="onb-map-connector"><span></span></div>
          <div class="onb-map-node is-active">💻</div>
          <div class="onb-map-connector"><span></span></div>
          <div class="onb-map-node is-locked">🔒</div>
        </div>
      `;
    case 2:
      return `
        <div class="onb-visual onb-visual--stars">
          <div class="onb-stars-row" aria-hidden="true">
            <span class="onb-star onb-star--1">★</span>
            <span class="onb-star onb-star--2">★</span>
            <span class="onb-star onb-star--3">★</span>
          </div>
          <div class="onb-formula-pill">${escapeHtml(i18n.t("onb_s3_formula"))}</div>
        </div>
      `;
    case 3:
      return `
        <div class="onb-visual onb-visual--zip">
          <div class="onb-zip-flow" aria-hidden="true">
            <div class="onb-flow-box">🧠 RAM</div>
            <div class="onb-flow-arrow">⇄</div>
            <div class="onb-flow-box is-vault">🔒 IndexedDB</div>
            <div class="onb-flow-arrow">⇄</div>
            <div class="onb-flow-box is-zip">💾 .zip</div>
          </div>
          <div class="onb-pin-card" data-onb-pin-box data-allow-copy="true">
            <div class="onb-pin-label">${escapeHtml(i18n.t("onb_s4_pin_label"))}</div>
            ${
              !pinState.acknowledged && pinState.pin
                ? `<div class="onb-pin-value" data-onb-pin-value>${escapeHtml(formatPinDisplay(pinState.pin))}</div>
                   <div class="onb-pin-warning">${escapeHtml(i18n.t("onb_s4_pin_warning"))}</div>`
                : `<div class="onb-pin-value is-masked" data-onb-pin-masked>••• •••</div>
                   <div class="onb-pin-hidden-note">${escapeHtml(i18n.t("onb_s4_pin_hidden"))}</div>`
            }
          </div>
          <div class="onb-warning-box">${escapeHtml(i18n.t("onb_s4_warning"))}</div>
        </div>
      `;
    default:
      return "";
  }
}

export function mountOnboardingModal(
  stageHost: HTMLElement,
  i18n: I18nStore,
  onComplete: (result: OnboardingCompletionResult) => void,
): OnboardingModalController {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay modal-overlay--stage is-hidden";
  overlay.id = "onboardingModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "onboardingTitle");
  stageHost.appendChild(overlay);

  const stageLayout = stageHost.querySelector<HTMLElement>("#stageLayout");
  const setStageBlocked = (blocked: boolean): void => {
    if (!stageLayout) return;
    stageLayout.inert = blocked;
    if (blocked) {
      stageLayout.setAttribute("aria-hidden", "true");
    } else {
      stageLayout.removeAttribute("aria-hidden");
    }
  };

  let pendingStudent: StudentProfile | null = null;
  let pendingPin: string | null = null;
  let pendingPinAuth: SessionPinAuth | null = null;
  let derivedVaultKey: RecoveryVaultSessionKey | null = null;
  let pinAcknowledged = false;
  let pinCountdownRemaining = PIN_CONFIRM_COUNTDOWN_SECONDS;
  let countdownTimer: number | null = null;
  let slideIdx = 0;
  let selectedSet = new Set<WorldId>(ALL_WORLD_IDS);

  const stopCountdown = () => {
    if (countdownTimer !== null) {
      window.clearInterval(countdownTimer);
      countdownTimer = null;
    }
  };

  const updateConfirmButtonLabel = () => {
    const btn = overlay.querySelector<HTMLButtonElement>("#onboardingPinConfirmBtn");
    if (!btn) return;
    if (pinCountdownRemaining > 0) {
      btn.disabled = true;
      btn.textContent = i18n.t("onb_s4_confirm_pin_wait", { sec: pinCountdownRemaining });
    } else {
      btn.disabled = false;
      btn.textContent = i18n.t("onb_s4_confirm_pin_ready");
    }
  };

  const startCountdownIfNeeded = () => {
    stopCountdown();
    if (slideIdx !== PIN_SLIDE_INDEX || pinAcknowledged || pinCountdownRemaining <= 0) return;
    countdownTimer = window.setInterval(() => {
      pinCountdownRemaining = Math.max(0, pinCountdownRemaining - 1);
      updateConfirmButtonLabel();
      if (pinCountdownRemaining <= 0) {
        stopCountdown();
      }
    }, 1000);
  };

  const close = () => {
    stopCountdown();
    pendingStudent = null;
    pendingPin = null;
    pendingPinAuth = null;
    derivedVaultKey = null;
    pinAcknowledged = false;
    pinCountdownRemaining = PIN_CONFIRM_COUNTDOWN_SECONDS;
    overlay.classList.add("is-hidden");
    overlay.innerHTML = "";
    setStageBlocked(false);
  };

  const render = () => {
    if (!pendingStudent) return;
    const lang = i18n.getLang();
    const isLast = slideIdx === TOTAL_SLIDES - 1;
    const isPinSlide = slideIdx === PIN_SLIDE_INDEX;
    const chosenList = ALL_WORLD_IDS.filter((id) => selectedSet.has(id));
    const allSelected = chosenList.length === ALL_WORLD_IDS.length;
    const hasValidSelection = chosenList.length > 0;
    const totalLevels = hasValidSelection ? getSelectedLevels(chosenList).length : 0;
    const totalStars = hasValidSelection ? getMaxStarsForWorlds(chosenList) : 0;

    let bodyHtml = "";
    if (!isLast) {
      const titleKey = `onb_s${slideIdx + 1}_title` as TranslationKey;
      const bodyKey = `onb_s${slideIdx + 1}_body` as TranslationKey;
      const extraDetailsHtml =
        slideIdx === 0
          ? `<div class="onb-warning-box" data-onb-integrity-note>${escapeHtml(
              i18n.t("integrity_banner_text"),
            )}</div>`
          : isPinSlide
            ? `<p class="onb-slide-body onb-slide-detail">${escapeHtml(i18n.t("onb_s4_recovery_detail"))}</p>
               <p class="onb-slide-body onb-slide-detail onb-slide-detail--guarantee">${escapeHtml(
                 i18n.t("onb_s4_zip_guarantee"),
               )}</p>`
            : "";

      bodyHtml = `
        <div class="onb-slide" data-onb-slide="${slideIdx + 1}">
          ${renderSlideVisual(slideIdx, i18n, { pin: pendingPin, acknowledged: pinAcknowledged })}
          <h3 class="onb-slide-title">${escapeHtml(i18n.t(titleKey))}</h3>
          <p class="onb-slide-body">${escapeHtml(i18n.t(bodyKey))}</p>
          ${extraDetailsHtml}
        </div>
      `;
    } else {
      const cardsHtml = WORLDS.map((world) => {
        const isPicked = selectedSet.has(world.id);
        const descKey = `onb_desc_${world.id}` as TranslationKey;
        return `
          <button
            type="button"
            class="world-pick-card${isPicked ? " is-selected" : ""}"
            data-pick-world="${world.id}"
            aria-pressed="${String(isPicked)}"
          >
            <div class="world-pick-top">
              <span class="world-pick-label">${world.icon} ${escapeHtml(formatWorldLabel(world.id, lang))}</span>
              <span class="world-pick-status">${escapeHtml(
                isPicked ? `✓ ${i18n.t("onb_world_selected")}` : i18n.t("onb_world_excluded"),
              )}</span>
            </div>
            <div class="world-pick-title">${escapeHtml(world.title[lang])}</div>
            <div class="world-pick-desc">${escapeHtml(i18n.t(descKey))}</div>
            <div class="world-pick-meta">${escapeHtml(
              i18n.t("onb_world_meta", {
                levels: world.levelIds.length,
                stars: world.maxStars,
              }),
            )}</div>
          </button>
        `;
      }).join("");

      bodyHtml = `
        <div class="onb-slide onb-slide--picker" data-onb-slide="5">
          <h3 class="onb-slide-title">${escapeHtml(i18n.t("onb_s5_title"))}</h3>
          <p class="onb-slide-body">${escapeHtml(i18n.t("onb_s5_body"))}</p>

          <button
            type="button"
            id="selectAllWorldsBtn"
            class="btn onboarding-full-btn${allSelected ? " is-all-selected" : " btn-secondary"}"
            aria-pressed="${String(allSelected)}"
          >
            ${escapeHtml(i18n.t("onb_btn_full_experience"))}
          </button>

          <div class="onboarding-worlds-grid">${cardsHtml}</div>

          <div id="onboardingSelectionSummary" class="onb-selection-summary${hasValidSelection ? "" : " is-error"}">
            ${escapeHtml(
              hasValidSelection
                ? i18n.t("onb_worlds_summary", {
                    worlds: chosenList.length,
                    levels: totalLevels,
                    stars: totalStars,
                  })
                : i18n.t("onb_worlds_empty_err"),
            )}
          </div>

          <div class="onb-warning-box" data-onb-worlds-warning>
            ${escapeHtml(i18n.t("onb_s5_warning"))}
          </div>
        </div>
      `;
    }

    const dotsHtml = Array.from({ length: TOTAL_SLIDES }, (_, idx) => {
      const active = idx === slideIdx;
      const locked = idx > PIN_SLIDE_INDEX && !pinAcknowledged;
      return `<button type="button" class="onb-dot${active ? " is-active" : ""}" data-onb-dot="${idx}" ${
        locked ? "disabled" : ""
      } aria-label="${escapeHtml(
        i18n.t("onb_step_of", { curr: idx + 1, total: TOTAL_SLIDES }),
      )}"></button>`;
    }).join("");

    const rightActionHtml = isLast
      ? `<button type="button" id="startAdventureBtn" class="btn btn-primary" ${hasValidSelection ? "" : "disabled"}>${escapeHtml(
          i18n.t("onb_btn_start"),
        )}</button>`
      : isPinSlide && !pinAcknowledged
        ? `<button type="button" id="onboardingPinConfirmBtn" class="btn btn-primary onb-pin-confirm-btn" ${
            pinCountdownRemaining > 0 ? "disabled" : ""
          }>${escapeHtml(
            pinCountdownRemaining > 0
              ? i18n.t("onb_s4_confirm_pin_wait", { sec: pinCountdownRemaining })
              : i18n.t("onb_s4_confirm_pin_ready"),
          )}</button>`
        : `<button type="button" id="onboardingNextBtn" class="btn btn-primary btn-sm">${escapeHtml(
            i18n.t("onb_btn_next"),
          )}</button>`;

    overlay.innerHTML = `
      <div class="modal-card onboarding-card">
        <div class="modal-header">
          <div class="modal-header-row">
            <h2 id="onboardingTitle" class="modal-title">${escapeHtml(i18n.t("onb_title"))}</h2>
            <span class="badge">${escapeHtml(
              i18n.t("onb_step_of", { curr: slideIdx + 1, total: TOTAL_SLIDES }),
            )}</span>
          </div>
          <div class="mparamos-line"></div>
        </div>

        <div class="modal-body onboarding-body">
          ${bodyHtml}
        </div>

        <div class="onboarding-footer${isPinSlide && !pinAcknowledged ? " is-pin-gate" : ""}">
          <button type="button" id="onboardingPrevBtn" class="btn btn-secondary btn-sm" ${slideIdx === 0 ? "disabled" : ""}>
            ${escapeHtml(i18n.t("onb_btn_prev"))}
          </button>
          <div class="onb-dots" role="tablist" aria-label="${escapeHtml(i18n.t("onb_title"))}">${dotsHtml}</div>
          ${rightActionHtml}
        </div>
      </div>
    `;

    overlay.querySelector("#onboardingPrevBtn")?.addEventListener("click", () => {
      if (slideIdx > 0) {
        stopCountdown();
        slideIdx--;
        render();
      }
    });
    overlay.querySelector("#onboardingNextBtn")?.addEventListener("click", () => {
      if (slideIdx < TOTAL_SLIDES - 1) {
        slideIdx++;
        render();
        startCountdownIfNeeded();
      }
    });
    overlay.querySelector("#onboardingPinConfirmBtn")?.addEventListener("click", () => {
      if (pinCountdownRemaining > 0 || !pendingStudent || !pendingPin) return;
      const btn = overlay.querySelector<HTMLButtonElement>("#onboardingPinConfirmBtn");
      if (btn) btn.disabled = true;
      const student = pendingStudent;
      const rawPin = pendingPin;
      stopCountdown();
      void deriveRecoveryKey(student, rawPin)
        .then((vaultKey) => {
          if (pendingStudent !== student) return;
          derivedVaultKey = vaultKey;
          // Wipe plaintext PIN immediately once acknowledged and key is derived.
          pendingPin = null;
          pinAcknowledged = true;
          slideIdx = TOTAL_SLIDES - 1;
          render();
        })
        .catch(() => {
          if (pendingStudent !== student) return;
          if (btn) btn.disabled = false;
        });
    });

    overlay.querySelectorAll<HTMLButtonElement>("[data-onb-dot]").forEach((dot) => {
      dot.addEventListener("click", () => {
        const target = Number(dot.dataset.onbDot);
        if (target > PIN_SLIDE_INDEX && !pinAcknowledged) return;
        if (Number.isInteger(target) && target >= 0 && target < TOTAL_SLIDES) {
          stopCountdown();
          slideIdx = target;
          render();
          startCountdownIfNeeded();
        }
      });
    });

    overlay.querySelector("#selectAllWorldsBtn")?.addEventListener("click", () => {
      selectedSet = new Set<WorldId>(ALL_WORLD_IDS);
      render();
    });

    overlay.querySelectorAll<HTMLButtonElement>("[data-pick-world]").forEach((card) => {
      card.addEventListener("click", () => {
        const worldId = card.dataset.pickWorld as WorldId | undefined;
        if (!worldId) return;
        if (selectedSet.has(worldId)) {
          selectedSet.delete(worldId);
        } else {
          selectedSet.add(worldId);
        }
        render();
      });
    });

    overlay.querySelector("#startAdventureBtn")?.addEventListener("click", () => {
      if (!pendingStudent || !pendingPinAuth || !derivedVaultKey || selectedSet.size === 0) return;
      const student = pendingStudent;
      const pinAuth = pendingPinAuth;
      const vaultKey = derivedVaultKey;
      const finalWorlds = normalizeSelectedWorlds([...selectedSet]);
      close();
      onComplete({ student, selectedWorlds: finalWorlds, pinAuth, vaultKey });
    });
  };

  i18n.subscribe(() => {
    if (pendingStudent && !overlay.classList.contains("is-hidden")) {
      render();
      startCountdownIfNeeded();
    }
  });

  return {
    open(student: StudentProfile) {
      stopCountdown();
      const generated = generateSessionPin(student, generateRandomHex(16));
      pendingStudent = student;
      pendingPin = generated.pin;
      pendingPinAuth = generated.pinAuth;
      derivedVaultKey = null;
      pinAcknowledged = false;
      pinCountdownRemaining = PIN_CONFIRM_COUNTDOWN_SECONDS;
      slideIdx = 0;
      selectedSet = new Set<WorldId>(ALL_WORLD_IDS);
      overlay.classList.remove("is-hidden");
      setStageBlocked(true);
      render();
    },
    close,
  };
}
