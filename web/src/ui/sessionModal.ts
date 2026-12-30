/**
 * Stage-scoped identification and SHA-256-verified `.zip` resume modal overlay.
 *
 * Keeps `#stageLayout` inert while visible and preserves header/footer interactivity.
 */

import { LEVELS, TOTAL_LEVELS, TOTAL_MAX_STARS } from "../../../shared/curriculumManifest";
import { validateStudentProfile } from "../domain/studentIdentity";
import type { ParsedSaveZip, StudentProfile, SupportedLang } from "../domain/types";
import { MAX_SAVE_ZIP_BYTES, parseSaveZip, SaveZipError } from "../domain/zipArchiveCodec";
import { renderFlagSelectorHtml, type I18nStore } from "../i18n/i18nStore";
import { pickRandomPlaceholderName, type PlaceholderIdentity } from "../i18n/placeholderNames";
import { escapeHtml } from "./html";

export type SessionStartResult =
  | { readonly mode: "new"; readonly student: StudentProfile }
  | { readonly mode: "resume"; readonly saved: ParsedSaveZip };

export function mountSessionModal(
  stageHost: HTMLElement,
  i18n: I18nStore,
  onStart: (result: SessionStartResult) => void,
): { open: () => void; close: () => void } {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay modal-overlay--stage";
  overlay.id = "sessionModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-labelledby", "sessionModalTitle");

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
  setStageBlocked(true);

  overlay.innerHTML = `
    <div class="modal-card modal-card--session">
      <div class="modal-header">
        <div class="modal-header-row">
          <h2 id="sessionModalTitle" class="modal-title" data-i18n="modal_session_title">${escapeHtml(i18n.t("modal_session_title"))}</h2>
          ${renderFlagSelectorHtml(escapeHtml(i18n.t("lang_selector_aria")))}
        </div>
        <div class="mparamos-line"></div>
      </div>

      <div class="session-modal-grid">
        <aside class="session-info-pane" aria-labelledby="sessionInfoTitle">
          <h3 id="sessionInfoTitle" class="session-info-title" data-i18n="session_info_title">${escapeHtml(i18n.t("session_info_title"))}</h3>
          <div class="session-info-card">
            <h4 class="session-info-heading" data-i18n="session_info_what_title">${escapeHtml(i18n.t("session_info_what_title"))}</h4>
            <p class="session-info-text" data-i18n="session_info_what_body">${escapeHtml(i18n.t("session_info_what_body"))}</p>
          </div>
          <div class="session-info-card">
            <h4 class="session-info-heading" data-i18n="session_info_goals_title">${escapeHtml(i18n.t("session_info_goals_title"))}</h4>
            <p class="session-info-text" data-i18n="session_info_goals_body">${escapeHtml(i18n.t("session_info_goals_body"))}</p>
          </div>
          <div class="session-info-card">
            <h4 class="session-info-heading" data-i18n="session_info_how_title">${escapeHtml(i18n.t("session_info_how_title"))}</h4>
            <p class="session-info-text" data-i18n="session_info_how_body">${escapeHtml(i18n.t("session_info_how_body"))}</p>
          </div>
          <div class="session-info-card session-info-card--privacy">
            <h4 class="session-info-heading" data-i18n="session_info_privacy_title">${escapeHtml(i18n.t("session_info_privacy_title"))}</h4>
            <p class="session-info-text" data-i18n="session_info_privacy_body">${escapeHtml(i18n.t("session_info_privacy_body"))}</p>
          </div>
        </aside>

        <div class="session-form-pane">
          <div class="tab-bar" role="tablist">
            <button type="button" class="tab-btn is-active" data-tab="new" role="tab" aria-selected="true" data-i18n="tab_new_game">
              ${escapeHtml(i18n.t("tab_new_game"))}
            </button>
            <button type="button" class="tab-btn" data-tab="resume" role="tab" aria-selected="false" data-i18n="tab_resume_game">
              ${escapeHtml(i18n.t("tab_resume_game"))}
            </button>
          </div>

          <form id="newSessionForm" class="modal-form" autocomplete="off">
            <div class="field-group">
              <label for="studentFirstName"><span data-i18n="label_first_name">${escapeHtml(i18n.t("label_first_name"))}</span> <span class="req">*</span></label>
              <input id="studentFirstName" name="firstName" type="text" required maxlength="60" />
            </div>
            <div class="field-group">
              <label for="studentLastName"><span data-i18n="label_last_name">${escapeHtml(i18n.t("label_last_name"))}</span> <span class="req">*</span></label>
              <input id="studentLastName" name="lastName" type="text" required maxlength="80" />
            </div>
            <div class="field-group">
              <label for="studentGroup"><span data-i18n="label_group">${escapeHtml(i18n.t("label_group"))}</span> <span class="opt" data-i18n="label_optional">${escapeHtml(i18n.t("label_optional"))}</span></label>
              <input id="studentGroup" name="group" type="text" maxlength="40" />
            </div>
            <button type="submit" class="btn btn-primary btn-block" id="startNewBtn" data-i18n="btn_enter_dungeon">
              ${escapeHtml(i18n.t("btn_enter_dungeon"))}
            </button>
          </form>

          <div id="resumeSessionPane" class="modal-form is-hidden">
            <div class="field-group">
              <label for="resumeZipInput" data-i18n-html="label_select_zip">${i18n.t("label_select_zip")}</label>
              <input id="resumeZipInput" type="file" accept=".zip,application/zip" class="file-input" />
            </div>
            <div class="info-box" data-i18n="resume_drop_hint">${escapeHtml(i18n.t("resume_drop_hint"))}</div>
            <div id="resumePreview" class="resume-preview is-hidden"></div>
            <button type="button" class="btn btn-primary btn-block" id="startResumeBtn" disabled data-i18n="btn_resume_game">
              ${escapeHtml(i18n.t("btn_resume_game"))}
            </button>
          </div>

          <p id="sessionModalError" class="form-error is-hidden" role="alert"></p>
        </div>
      </div>
    </div>
  `;

  stageHost.appendChild(overlay);
  i18n.bindFlagButtons(overlay);

  const tabBtns = overlay.querySelectorAll<HTMLButtonElement>(".tab-btn");
  const newForm = overlay.querySelector<HTMLFormElement>("#newSessionForm")!;
  const resumePane = overlay.querySelector<HTMLDivElement>("#resumeSessionPane")!;
  const firstNameInput = overlay.querySelector<HTMLInputElement>("#studentFirstName")!;
  const lastNameInput = overlay.querySelector<HTMLInputElement>("#studentLastName")!;
  const groupInput = overlay.querySelector<HTMLInputElement>("#studentGroup")!;
  const zipInput = overlay.querySelector<HTMLInputElement>("#resumeZipInput")!;
  const resumePreview = overlay.querySelector<HTMLDivElement>("#resumePreview")!;
  const startResumeBtn = overlay.querySelector<HTMLButtonElement>("#startResumeBtn")!;
  const errorEl = overlay.querySelector<HTMLParagraphElement>("#sessionModalError")!;

  let currentPlaceholder: PlaceholderIdentity | undefined;
  let parsedResume: ParsedSaveZip | null = null;

  const setError = (msg: string) => {
    if (!msg) {
      errorEl.textContent = "";
      errorEl.classList.add("is-hidden");
    } else {
      errorEl.textContent = msg;
      errorEl.classList.remove("is-hidden");
    }
  };

  const refreshPlaceholders = () => {
    const picked = pickRandomPlaceholderName(i18n.getLang(), Math.random, currentPlaceholder);
    currentPlaceholder = picked;
    firstNameInput.placeholder = i18n.t("placeholder_example", { value: picked.firstName });
    lastNameInput.placeholder = i18n.t("placeholder_example", { value: picked.lastName });
    groupInput.placeholder = i18n.t("placeholder_group");
  };

  const renderResumePreview = () => {
    if (!parsedResume) return;
    const { student, savedAtIso, lang, levels } = parsedResume.state;
    const detectedLang: SupportedLang = lang === "en" || lang === "fr" ? lang : "es";
    const langLabel = i18n.t(
      detectedLang === "en" ? "lang_name_en" : detectedLang === "fr" ? "lang_name_fr" : "lang_name_es",
    );
    const totalStars = LEVELS.reduce((sum, entry) => sum + levels[entry.id].bestStars, 0);
    const clearedLevels = LEVELS.filter((entry) => levels[entry.id].bestStars >= 1).length;
    const groupText = student.group ? ` (${student.group})` : "";

    resumePreview.innerHTML = `
      <div><strong>${escapeHtml(i18n.t("resume_verified"))}</strong></div>
      <div>${escapeHtml(i18n.t("resume_student"))} <span data-resume-student></span></div>
      <div>${escapeHtml(i18n.t("resume_progress"))} <strong>${escapeHtml(
        i18n.t("resume_progress_value", {
          stars: totalStars,
          maxStars: TOTAL_MAX_STARS,
          cleared: clearedLevels,
          totalLevels: TOTAL_LEVELS,
        }),
      )}</strong></div>
      <div>${escapeHtml(i18n.t("resume_lang"))} <strong>${escapeHtml(langLabel)}</strong></div>
      <div>${escapeHtml(i18n.t("resume_saved_at"))} <code>${escapeHtml(
        new Date(savedAtIso).toLocaleString(i18n.t("locale_code")),
      )}</code></div>
    `;
    resumePreview.querySelector("[data-resume-student]")!.textContent =
      `${student.firstName} ${student.lastName}${groupText}`;
  };

  refreshPlaceholders();
  i18n.subscribe(() => {
    refreshPlaceholders();
    renderResumePreview();
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      tabBtns.forEach((b) => {
        const active = b.dataset.tab === target;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      newForm.classList.toggle("is-hidden", target !== "new");
      resumePane.classList.toggle("is-hidden", target !== "resume");
      setError("");
    });
  });

  newForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const check = validateStudentProfile({
      firstName: firstNameInput.value,
      lastName: lastNameInput.value,
      group: groupInput.value,
    });
    if (!check.valid) {
      setError(
        i18n.t(
          check.errorCode === "missing_first_name"
            ? "err_missing_first_name"
            : "err_missing_last_name",
        ),
      );
      return;
    }
    setError("");
    onStart({ mode: "new", student: check.profile });
    overlay.classList.add("is-hidden");
    setStageBlocked(false);
  });

  zipInput.addEventListener("change", async () => {
    setError("");
    parsedResume = null;
    startResumeBtn.disabled = true;
    resumePreview.classList.add("is-hidden");
    resumePreview.textContent = "";

    const file = zipInput.files?.[0];
    if (!file) return;
    if (file.size > MAX_SAVE_ZIP_BYTES) {
      setError(
        i18n.t("zip_err_too_large", {
          maxMb: Math.round(MAX_SAVE_ZIP_BYTES / (1024 * 1024)),
        }),
      );
      return;
    }

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const parsed = await parseSaveZip(bytes);
      parsedResume = parsed;
      if (i18n.getLang() !== parsed.state.lang) {
        i18n.setLang(parsed.state.lang, true);
      }
      renderResumePreview();
      resumePreview.classList.remove("is-hidden");
      startResumeBtn.disabled = false;
    } catch (err) {
      const msg =
        err instanceof SaveZipError
          ? i18n.t(err.code, err.vars)
          : err instanceof Error
            ? err.message
            : i18n.t("err_read_zip");
      setError(msg);
    }
  });

  startResumeBtn.addEventListener("click", () => {
    if (!parsedResume) return;
    setError("");
    onStart({ mode: "resume", saved: parsedResume });
    overlay.classList.add("is-hidden");
    setStageBlocked(false);
  });

  return {
    open: () => {
      refreshPlaceholders();
      overlay.classList.remove("is-hidden");
      setStageBlocked(true);
      firstNameInput.focus();
    },
    close: () => {
      overlay.classList.add("is-hidden");
      setStageBlocked(false);
    },
  };
}
