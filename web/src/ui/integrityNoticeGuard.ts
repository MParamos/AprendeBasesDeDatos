/**
 * Persistent no-AI pedagogical notice, deterrent anti-copy listeners, passive
 * screenshot-key detection, and print-blocking overlay for the student app.
 *
 * Intentionally keeps editable inputs and the SQL editor (`textarea`) fully
 * selectable and paste-capable so normal editing and `high_paste_ratio`
 * forensic telemetry remain intact. Never mounted on `/corrector`.
 */

import type { I18nStore } from "../i18n/i18nStore";
import type { TranslationKey } from "../i18n/translations";

export type IntegrityTriggerReason = "copy" | "screenshot" | "print";

const HIGHLIGHT_DURATION_MS = 3600;
const EDITABLE_INPUT_TYPES = new Set([
  "",
  "text",
  "search",
  "email",
  "url",
  "tel",
  "password",
  "number",
]);

const REASON_ALERT_KEYS: Record<IntegrityTriggerReason, TranslationKey> = {
  copy: "integrity_alert_copy",
  screenshot: "integrity_alert_screenshot",
  print: "integrity_alert_print",
};

export interface IntegrityNoticeGuardController {
  highlight(reason: IntegrityTriggerReason): void;
  render(): void;
  destroy(): void;
}

/**
 * Determines whether a DOM control descriptor represents an editable text field
 * where selection, context menu, and clipboard shortcuts must stay enabled.
 */
export function isEditableInputDescriptor(
  tagName: string,
  isContentEditable: boolean,
  inputType?: string,
): boolean {
  if (isContentEditable) return true;
  const tag = tagName.toUpperCase();
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") {
    const normalizedType = (inputType ?? "").trim().toLowerCase();
    return EDITABLE_INPUT_TYPES.has(normalizedType);
  }
  return false;
}

/**
 * Classifies keyboard shortcuts that should trigger the persistent notice
 * (and be prevented when appropriate). Editable fields retain standard editing
 * and clipboard shortcuts (`Ctrl+C`, `Ctrl+X`, `Ctrl+V`, `Ctrl+A`, `Ctrl+Enter`).
 */
export function classifyBlockedShortcut(
  key: string,
  ctrlKey: boolean,
  metaKey: boolean,
  shiftKey: boolean,
  inEditableTarget: boolean,
): IntegrityTriggerReason | null {
  if (key === "PrintScreen") return "screenshot";
  if (metaKey && shiftKey && (key === "3" || key === "4" || key === "5")) {
    return "screenshot";
  }

  const lower = key.toLowerCase();
  if ((ctrlKey || metaKey) && lower === "p") return "print";

  if (!inEditableTarget && (ctrlKey || metaKey)) {
    if (lower === "c" || lower === "x" || lower === "a" || lower === "s") {
      return "copy";
    }
  }

  return null;
}

function isEventInEditableTarget(ev: Event): boolean {
  const rawTarget = ev.target;
  const candidate =
    rawTarget instanceof Element &&
    rawTarget !== document.documentElement &&
    rawTarget !== document.body
      ? rawTarget
      : document.activeElement;

  if (!(candidate instanceof Element)) return false;
  if (candidate.closest('[data-allow-copy="true"]')) return true;

  const control = candidate.closest("textarea, input") ?? candidate;
  const isContentEditable =
    control instanceof HTMLElement ? control.isContentEditable : false;
  const inputType = control instanceof HTMLInputElement ? control.type : undefined;
  return isEditableInputDescriptor(control.tagName, isContentEditable, inputType);
}

export function mountIntegrityNoticeGuard(
  bannerHost: HTMLElement,
  i18n: I18nStore,
): IntegrityNoticeGuardController {
  document.body.classList.add("anti-copy-enabled");

  bannerHost.setAttribute("role", "note");
  bannerHost.innerHTML = `
    <div class="integrity-banner-inner">
      <span class="integrity-banner-icon" aria-hidden="true">✋</span>
      <span class="integrity-banner-text" data-integrity-text></span>
      <span class="integrity-alert-pill is-hidden" data-integrity-pill role="status" aria-live="polite"></span>
    </div>
  `;

  const textEl = bannerHost.querySelector<HTMLSpanElement>("[data-integrity-text]")!;
  const pillEl = bannerHost.querySelector<HTMLSpanElement>("[data-integrity-pill]")!;

  const printNotice = document.createElement("div");
  printNotice.id = "integrityPrintNotice";
  printNotice.className = "integrity-print-notice";
  printNotice.setAttribute("aria-hidden", "true");
  document.body.appendChild(printNotice);

  let activeReason: IntegrityTriggerReason | null = null;
  let clearTimer: number | null = null;

  const render = () => {
    bannerHost.setAttribute("aria-label", i18n.t("integrity_banner_aria"));
    textEl.textContent = i18n.t("integrity_banner_text");
    printNotice.textContent = i18n.t("integrity_print_notice");

    if (activeReason) {
      pillEl.textContent = i18n.t(REASON_ALERT_KEYS[activeReason]);
      pillEl.classList.remove("is-hidden");
      bannerHost.dataset.alertReason = activeReason;
    } else {
      pillEl.textContent = "";
      pillEl.classList.add("is-hidden");
      delete bannerHost.dataset.alertReason;
    }
  };

  const highlight = (reason: IntegrityTriggerReason) => {
    activeReason = reason;
    render();
    bannerHost.classList.remove("is-highlighted");
    void bannerHost.offsetWidth;
    bannerHost.classList.add("is-highlighted");

    if (clearTimer !== null) {
      window.clearTimeout(clearTimer);
    }
    clearTimer = window.setTimeout(() => {
      activeReason = null;
      clearTimer = null;
      bannerHost.classList.remove("is-highlighted");
      render();
    }, HIGHLIGHT_DURATION_MS);
  };

  const handleCopyOrCut = (ev: ClipboardEvent) => {
    if (isEventInEditableTarget(ev)) return;
    ev.preventDefault();
    try {
      ev.clipboardData?.setData("text/plain", "");
    } catch {
      // Some browsers restrict clipboard writes outside direct copy gestures.
    }
    highlight("copy");
  };

  const handleContextMenu = (ev: MouseEvent) => {
    if (isEventInEditableTarget(ev)) return;
    ev.preventDefault();
    highlight("copy");
  };

  const handleSelectStart = (ev: Event) => {
    if (isEventInEditableTarget(ev)) return;
    ev.preventDefault();
  };

  const handleDragStart = (ev: DragEvent) => {
    if (isEventInEditableTarget(ev)) return;
    ev.preventDefault();
  };

  const handleKeyDown = (ev: KeyboardEvent) => {
    const reason = classifyBlockedShortcut(
      ev.key,
      ev.ctrlKey,
      ev.metaKey,
      ev.shiftKey,
      isEventInEditableTarget(ev),
    );
    if (!reason) return;
    ev.preventDefault();
    highlight(reason);
  };

  const handleKeyUp = (ev: KeyboardEvent) => {
    if (ev.key === "PrintScreen") {
      highlight("screenshot");
    }
  };

  const handleBeforePrint = () => {
    highlight("print");
  };

  document.addEventListener("copy", handleCopyOrCut);
  document.addEventListener("cut", handleCopyOrCut);
  document.addEventListener("contextmenu", handleContextMenu);
  document.addEventListener("selectstart", handleSelectStart);
  document.addEventListener("dragstart", handleDragStart);
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("beforeprint", handleBeforePrint);

  const unsubscribe = i18n.subscribe(() => render());
  render();

  return {
    highlight,
    render,
    destroy: () => {
      if (clearTimer !== null) {
        window.clearTimeout(clearTimer);
        clearTimer = null;
      }
      unsubscribe();
      document.removeEventListener("copy", handleCopyOrCut);
      document.removeEventListener("cut", handleCopyOrCut);
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("selectstart", handleSelectStart);
      document.removeEventListener("dragstart", handleDragStart);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("beforeprint", handleBeforePrint);
      document.body.classList.remove("anti-copy-enabled");
      printNotice.remove();
      bannerHost.innerHTML = "";
      bannerHost.classList.remove("is-highlighted");
      delete bannerHost.dataset.alertReason;
    },
  };
}
