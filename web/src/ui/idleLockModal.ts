/**
 * Viewport-scoped 5-minute inactivity lock overlay requiring the session's
 * 6-digit PIN to resume, or letting the user discard temporary browser storage
 * and start/load a fresh session on shared classroom PCs.
 */

import type { I18nStore } from "../i18n/i18nStore";
import { escapeHtml } from "./html";

export const DEFAULT_IDLE_LOCK_MS = 5 * 60 * 1000;

export interface IdleLockCallbacks {
  readonly canLock: () => boolean;
  readonly onBeforeLock: () => void;
  readonly onVerifyPin: (rawPin: string) => boolean;
  readonly onDiscardAndReset: () => Promise<void>;
}

export interface IdleLockController {
  resetTimer(): void;
  isLocked(): boolean;
  close(): void;
  destroy(): void;
}

export function mountIdleLockModal(
  modalsRoot: HTMLElement,
  stageLayout: HTMLElement,
  i18n: I18nStore,
  callbacks: IdleLockCallbacks,
  idleTimeoutMs: number = DEFAULT_IDLE_LOCK_MS,
): IdleLockController {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay idle-lock-overlay is-hidden";
  overlay.id = "idleLockModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "idleLockTitle");
  modalsRoot.appendChild(overlay);

  let locked = false;
  let lastActivityMs = Date.now();
  let errorKey: "err_pin_required" | "err_pin_invalid" | null = null;

  const setStageBlocked = (blocked: boolean) => {
    stageLayout.inert = blocked;
    if (blocked) {
      stageLayout.setAttribute("aria-hidden", "true");
    } else {
      stageLayout.removeAttribute("aria-hidden");
    }
  };

  const render = () => {
    if (!locked) return;
    overlay.innerHTML = `
      <div class="modal-card idle-lock-card">
        <div class="modal-header">
          <div class="modal-header-row">
            <h2 id="idleLockTitle" class="modal-title">${escapeHtml(i18n.t("idle_lock_title"))}</h2>
          </div>
          <div class="mparamos-line"></div>
        </div>
        <p class="idle-lock-body">${escapeHtml(i18n.t("idle_lock_body"))}</p>
        <form id="idleLockForm" class="modal-form" autocomplete="off">
          <div class="field-group">
            <label for="idleLockPinInput">${escapeHtml(i18n.t("label_session_pin"))}</label>
            <input
              id="idleLockPinInput"
              type="password"
              inputmode="numeric"
              maxlength="12"
              autocomplete="off"
              placeholder="${escapeHtml(i18n.t("placeholder_session_pin"))}"
            />
          </div>
          <p id="idleLockError" class="form-error${errorKey ? "" : " is-hidden"}" role="alert">${
            errorKey ? escapeHtml(i18n.t(errorKey)) : ""
          }</p>
          <button type="submit" id="idleLockUnlockBtn" class="btn btn-primary btn-block">
            ${escapeHtml(i18n.t("idle_lock_unlock_btn"))}
          </button>
        </form>
        <div class="idle-lock-reset-zone">
          <p class="idle-lock-reset-hint">${escapeHtml(i18n.t("idle_lock_reset_hint"))}</p>
          <button type="button" id="idleLockResetBtn" class="btn btn-secondary btn-block btn-sm">
            ${escapeHtml(i18n.t("idle_lock_reset_btn"))}
          </button>
        </div>
      </div>
    `;

    const form = overlay.querySelector<HTMLFormElement>("#idleLockForm")!;
    const pinInput = overlay.querySelector<HTMLInputElement>("#idleLockPinInput")!;
    const errorEl = overlay.querySelector<HTMLParagraphElement>("#idleLockError")!;
    const resetBtn = overlay.querySelector<HTMLButtonElement>("#idleLockResetBtn")!;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const raw = pinInput.value.trim();
      if (!raw) {
        errorKey = "err_pin_required";
        errorEl.textContent = i18n.t(errorKey);
        errorEl.classList.remove("is-hidden");
        pinInput.focus();
        return;
      }
      if (!callbacks.onVerifyPin(raw)) {
        errorKey = "err_pin_invalid";
        errorEl.textContent = i18n.t(errorKey);
        errorEl.classList.remove("is-hidden");
        pinInput.select();
        return;
      }
      pinInput.value = "";
      errorKey = null;
      locked = false;
      lastActivityMs = Date.now();
      overlay.classList.add("is-hidden");
      overlay.innerHTML = "";
      setStageBlocked(false);
    });

    resetBtn.addEventListener("click", () => {
      resetBtn.disabled = true;
      pinInput.value = "";
      errorKey = null;
      locked = false;
      lastActivityMs = Date.now();
      overlay.classList.add("is-hidden");
      overlay.innerHTML = "";
      setStageBlocked(false);
      void callbacks.onDiscardAndReset();
    });

    pinInput.focus();
  };

  const lock = () => {
    if (locked || !callbacks.canLock()) return;
    callbacks.onBeforeLock();
    locked = true;
    errorKey = null;
    overlay.classList.remove("is-hidden");
    setStageBlocked(true);
    render();
  };

  const checkIdle = () => {
    if (locked || !callbacks.canLock()) return;
    if (Date.now() - lastActivityMs >= idleTimeoutMs) {
      lock();
    }
  };

  const handleActivity = () => {
    if (locked || !callbacks.canLock()) return;
    lastActivityMs = Date.now();
  };

  const activityEvents = ["pointerdown", "keydown", "input", "scroll", "touchstart", "wheel"] as const;
  for (const evName of activityEvents) {
    window.addEventListener(evName, handleActivity, { passive: true });
  }
  document.addEventListener("visibilitychange", checkIdle);
  const timerId = window.setInterval(checkIdle, 1000);
  const unsubI18n = i18n.subscribe(() => {
    if (locked) render();
  });

  return {
    resetTimer: () => {
      lastActivityMs = Date.now();
    },
    isLocked: () => locked,
    close: () => {
      locked = false;
      errorKey = null;
      lastActivityMs = Date.now();
      overlay.classList.add("is-hidden");
      overlay.innerHTML = "";
      setStageBlocked(false);
    },
    destroy: () => {
      window.clearInterval(timerId);
      unsubI18n();
      for (const evName of activityEvents) {
        window.removeEventListener(evName, handleActivity);
      }
      document.removeEventListener("visibilitychange", checkIdle);
      overlay.remove();
    },
  };
}
