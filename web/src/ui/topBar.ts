/**
 * Top header and toolbar component.
 *
 * Displays branding, active student badge, global star counter, sound mute toggle,
 * full-map button, SQL quick-help button, primary Save (.zip) action, and inline toast.
 */

import { TOTAL_MAX_STARS } from "../../../shared/curriculumManifest";
import { APP_CONFIG, resolveRelativeAsset } from "../config";
import type { StudentProfile } from "../domain/types";
import type { I18nStore } from "../i18n/i18nStore";
import type { TranslationKey } from "../i18n/translations";
import { escapeHtml } from "./html";

export interface TopBarCallbacks {
  readonly onToggleMute: () => void;
  readonly onOpenMap: () => void;
  readonly onOpenHelp: () => void;
  readonly onSaveZip: () => void;
}

export interface TopBarController {
  setStudent(student: StudentProfile | null): void;
  setTotalStars(earnedStars: number): void;
  setAudioMuted(muted: boolean): void;
  setSessionActive(active: boolean): void;
  showToast(key: TranslationKey, vars?: Record<string, string | number>): void;
}

export function mountTopBar(
  headerEl: HTMLElement,
  i18n: I18nStore,
  callbacks: TopBarCallbacks,
): TopBarController {
  const headerLogoUrl = resolveRelativeAsset(APP_CONFIG.assets.headerLogo);
  headerEl.className = "site-header";
  headerEl.innerHTML = `
    <div class="header-inner">
      <div class="brand-row">
        <a href="./" class="brand-logo-link" title="${escapeHtml(APP_CONFIG.title)}">
          <img src="${headerLogoUrl}" alt="Logo MPáramos - ${escapeHtml(APP_CONFIG.title)}" class="brand-logo" />
        </a>
        <div class="brand-titles">
          <h1 class="site-title">
            <span data-i18n="app_title">${escapeHtml(i18n.t("app_title"))}</span> —
            <a href="${APP_CONFIG.authorUrl}" target="_blank" rel="noopener noreferrer" class="mparamos-link">${escapeHtml(APP_CONFIG.authorName)}</a>
          </h1>
          <div class="mparamos-line"></div>
          <p class="site-subtitle" data-i18n="app_subtitle">${escapeHtml(i18n.t("app_subtitle"))}</p>
        </div>
      </div>

      <div class="toolbar">
        <div class="toolbar-meta">
          <span id="studentBadge" class="badge badge-student is-hidden"></span>
          <span id="globalStarsBadge" class="badge badge-stars"></span>
        </div>
        <div class="toolbar-actions">
          <button type="button" id="muteAudioBtn" class="btn btn-secondary btn-sm" data-i18n-aria-label="btn_mute_aria" aria-label="${escapeHtml(i18n.t("btn_mute_aria"))}" aria-pressed="false"></button>
          <button type="button" id="mapBtn" class="btn btn-secondary btn-sm" data-i18n="btn_map" disabled>${escapeHtml(i18n.t("btn_map"))}</button>
          <button type="button" id="helpBtn" class="btn btn-secondary btn-sm" data-i18n="btn_help">${escapeHtml(i18n.t("btn_help"))}</button>
          <button type="button" id="saveZipBtn" class="btn btn-primary btn-sm" data-i18n="btn_save_zip" disabled>${escapeHtml(i18n.t("btn_save_zip"))}</button>
        </div>
      </div>
    </div>
    <div id="topBarToast" class="topbar-toast is-hidden" role="status" aria-live="polite"></div>
  `;

  const studentBadge = headerEl.querySelector<HTMLSpanElement>("#studentBadge")!;
  const globalStarsBadge = headerEl.querySelector<HTMLSpanElement>("#globalStarsBadge")!;
  const muteAudioBtn = headerEl.querySelector<HTMLButtonElement>("#muteAudioBtn")!;
  const mapBtn = headerEl.querySelector<HTMLButtonElement>("#mapBtn")!;
  const helpBtn = headerEl.querySelector<HTMLButtonElement>("#helpBtn")!;
  const saveZipBtn = headerEl.querySelector<HTMLButtonElement>("#saveZipBtn")!;
  const toastEl = headerEl.querySelector<HTMLDivElement>("#topBarToast")!;

  let currentStars = 0;
  let audioMuted = false;
  let toastTimer: number | null = null;
  let activeToastKey: TranslationKey | null = null;
  let activeToastVars: Record<string, string | number> | undefined;

  const renderStars = () => {
    globalStarsBadge.textContent = i18n.t("stars_global_label", {
      earned: currentStars,
      total: TOTAL_MAX_STARS,
    });
    globalStarsBadge.setAttribute(
      "aria-label",
      i18n.t("stars_global_aria", { earned: currentStars, total: TOTAL_MAX_STARS }),
    );
  };

  const renderMute = () => {
    muteAudioBtn.textContent = i18n.t(audioMuted ? "btn_unmute_audio" : "btn_mute_audio");
    muteAudioBtn.setAttribute("aria-pressed", String(audioMuted));
  };

  const renderToast = () => {
    if (!activeToastKey) {
      toastEl.classList.add("is-hidden");
      toastEl.textContent = "";
      return;
    }
    toastEl.textContent = i18n.t(activeToastKey, activeToastVars);
    toastEl.classList.remove("is-hidden");
  };

  renderStars();
  renderMute();

  i18n.subscribe(() => {
    renderStars();
    renderMute();
    renderToast();
  });

  muteAudioBtn.addEventListener("click", callbacks.onToggleMute);
  mapBtn.addEventListener("click", callbacks.onOpenMap);
  helpBtn.addEventListener("click", callbacks.onOpenHelp);
  saveZipBtn.addEventListener("click", callbacks.onSaveZip);

  return {
    setStudent(student) {
      if (!student) {
        studentBadge.classList.add("is-hidden");
        studentBadge.textContent = "";
        return;
      }
      const groupPart = student.group ? ` · ${student.group}` : "";
      studentBadge.textContent = `${student.firstName} ${student.lastName}${groupPart}`;
      studentBadge.classList.remove("is-hidden");
    },
    setTotalStars(earnedStars) {
      currentStars = earnedStars;
      renderStars();
    },
    setAudioMuted(muted) {
      audioMuted = muted;
      renderMute();
    },
    setSessionActive(active) {
      mapBtn.disabled = !active;
      saveZipBtn.disabled = !active;
    },
    showToast(key, vars) {
      activeToastKey = key;
      activeToastVars = vars;
      renderToast();
      if (toastTimer !== null) {
        window.clearTimeout(toastTimer);
      }
      toastTimer = window.setTimeout(() => {
        activeToastKey = null;
        activeToastVars = undefined;
        renderToast();
        toastTimer = null;
      }, 3600);
    },
  };
}
