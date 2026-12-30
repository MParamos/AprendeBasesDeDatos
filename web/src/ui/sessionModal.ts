/**
 * Stage-scoped identification, encrypted local recovery unlock (never
 * auto-resumed), and SHA-256 + PIN-verified `.zip` resume modal overlay.
 *
 * Keeps `#stageLayout` inert while visible and preserves header/footer interactivity.
 */

import {
  ALL_WORLD_IDS,
  formatWorldLabel,
  getMaxStarsForWorlds,
  getSelectedLevels,
  normalizeSelectedWorlds,
} from "../../../shared/curriculumManifest";
import { normalizePinInput, verifySessionPin } from "../domain/sessionPin";
import { validateStudentProfile } from "../domain/studentIdentity";
import type { ParsedSaveZip, StudentProfile, SupportedLang } from "../domain/types";
import { MAX_SAVE_ZIP_BYTES, parseSaveZip, SaveZipError } from "../domain/zipArchiveCodec";
import { renderFlagSelectorHtml, type I18nStore } from "../i18n/i18nStore";
import { pickRandomPlaceholderName, type PlaceholderIdentity } from "../i18n/placeholderNames";
import {
  clearLocalRecoveryVault,
  readRecoveryMetadata,
  unlockLocalRecoveryVault,
  type LocalRecoveryPayload,
  type RecoveryVaultMetadata,
  type RecoveryVaultSessionKey,
} from "../session/localRecoveryVault";
import { escapeHtml } from "./html";

export type SessionStartResult =
  | { readonly mode: "new"; readonly student: StudentProfile }
  | { readonly mode: "resume"; readonly saved: ParsedSaveZip; readonly pin: string | null }
  | {
      readonly mode: "recover";
      readonly payload: LocalRecoveryPayload;
      readonly vaultKey: RecoveryVaultSessionKey;
    };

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
          <div id="recoveryNoticeBanner" class="recovery-banner-notice is-hidden" role="status"></div>

          <div class="tab-bar" role="tablist">
            <button type="button" class="tab-btn is-hidden" data-tab="recover" role="tab" aria-selected="false" data-i18n="tab_recover_game">
              ${escapeHtml(i18n.t("tab_recover_game"))}
            </button>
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
            <div id="resumePinGroup" class="field-group is-hidden">
              <label for="resumePinInput"><span data-i18n="label_session_pin">${escapeHtml(i18n.t("label_session_pin"))}</span> <span class="req">*</span></label>
              <input id="resumePinInput" type="password" inputmode="numeric" maxlength="12" autocomplete="off" />
            </div>
            <button type="button" class="btn btn-primary btn-block" id="startResumeBtn" disabled data-i18n="btn_resume_game">
              ${escapeHtml(i18n.t("btn_resume_game"))}
            </button>
          </div>

          <form id="recoverSessionForm" class="modal-form is-hidden" autocomplete="off">
            <p class="session-info-text" data-i18n="recover_intro">${escapeHtml(i18n.t("recover_intro"))}</p>
            <div class="field-group">
              <label for="recoverFirstName"><span data-i18n="label_first_name">${escapeHtml(i18n.t("label_first_name"))}</span> <span class="req">*</span></label>
              <input id="recoverFirstName" type="text" required maxlength="60" />
            </div>
            <div class="field-group">
              <label for="recoverLastName"><span data-i18n="label_last_name">${escapeHtml(i18n.t("label_last_name"))}</span> <span class="req">*</span></label>
              <input id="recoverLastName" type="text" required maxlength="80" />
            </div>
            <div class="field-group">
              <label for="recoverGroup"><span data-i18n="label_group">${escapeHtml(i18n.t("label_group"))}</span> <span id="recoverGroupHint" class="opt"></span></label>
              <input id="recoverGroup" type="text" maxlength="40" />
            </div>
            <div class="field-group">
              <label for="recoverPinInput"><span data-i18n="label_session_pin">${escapeHtml(i18n.t("label_session_pin"))}</span> <span class="req">*</span></label>
              <input id="recoverPinInput" type="password" inputmode="numeric" maxlength="12" required autocomplete="off" />
            </div>
            <button type="submit" class="btn btn-primary btn-block" id="startRecoverBtn" data-i18n="btn_recover_game">
              ${escapeHtml(i18n.t("btn_recover_game"))}
            </button>
            <button type="button" class="btn btn-secondary btn-block btn-sm" id="discardRecoveryBtn" data-i18n="btn_discard_recovery">
              ${escapeHtml(i18n.t("btn_discard_recovery"))}
            </button>
          </form>

          <p id="sessionModalError" class="form-error is-hidden" role="alert"></p>
        </div>
      </div>
    </div>
  `;

  stageHost.appendChild(overlay);
  i18n.bindFlagButtons(overlay);

  const modalCard = overlay.querySelector<HTMLDivElement>(".modal-card--session")!;
  const tabBar = overlay.querySelector<HTMLDivElement>(".tab-bar")!;
  const tabBtns = overlay.querySelectorAll<HTMLButtonElement>(".tab-btn");
  const recoverTabBtn = overlay.querySelector<HTMLButtonElement>('.tab-btn[data-tab="recover"]')!;
  const recoveryNoticeBanner = overlay.querySelector<HTMLDivElement>("#recoveryNoticeBanner")!;
  const newForm = overlay.querySelector<HTMLFormElement>("#newSessionForm")!;
  const resumePane = overlay.querySelector<HTMLDivElement>("#resumeSessionPane")!;
  const recoverForm = overlay.querySelector<HTMLFormElement>("#recoverSessionForm")!;
  const firstNameInput = overlay.querySelector<HTMLInputElement>("#studentFirstName")!;
  const lastNameInput = overlay.querySelector<HTMLInputElement>("#studentLastName")!;
  const groupInput = overlay.querySelector<HTMLInputElement>("#studentGroup")!;
  const zipInput = overlay.querySelector<HTMLInputElement>("#resumeZipInput")!;
  const resumePreview = overlay.querySelector<HTMLDivElement>("#resumePreview")!;
  const resumePinGroup = overlay.querySelector<HTMLDivElement>("#resumePinGroup")!;
  const resumePinInput = overlay.querySelector<HTMLInputElement>("#resumePinInput")!;
  const startResumeBtn = overlay.querySelector<HTMLButtonElement>("#startResumeBtn")!;
  const recoverFirstNameInput = overlay.querySelector<HTMLInputElement>("#recoverFirstName")!;
  const recoverLastNameInput = overlay.querySelector<HTMLInputElement>("#recoverLastName")!;
  const recoverGroupInput = overlay.querySelector<HTMLInputElement>("#recoverGroup")!;
  const recoverGroupHint = overlay.querySelector<HTMLSpanElement>("#recoverGroupHint")!;
  const recoverPinInput = overlay.querySelector<HTMLInputElement>("#recoverPinInput")!;
  const discardRecoveryBtn = overlay.querySelector<HTMLButtonElement>("#discardRecoveryBtn")!;
  const errorEl = overlay.querySelector<HTMLParagraphElement>("#sessionModalError")!;

  let currentPlaceholder: PlaceholderIdentity | undefined;
  let parsedResume: ParsedSaveZip | null = null;
  let activeRecoveryMeta: RecoveryVaultMetadata | null = null;

  const setError = (msg: string) => {
    if (!msg) {
      errorEl.textContent = "";
      errorEl.classList.add("is-hidden");
    } else {
      errorEl.textContent = msg;
      errorEl.classList.remove("is-hidden");
    }
  };

  const switchTab = (target: "new" | "resume" | "recover") => {
    tabBtns.forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
    });
    newForm.classList.toggle("is-hidden", target !== "new");
    resumePane.classList.toggle("is-hidden", target !== "resume");
    recoverForm.classList.toggle("is-hidden", target !== "recover");
    setError("");
  };

  const refreshPlaceholders = () => {
    const picked = pickRandomPlaceholderName(i18n.getLang(), Math.random, currentPlaceholder);
    currentPlaceholder = picked;
    firstNameInput.placeholder = i18n.t("placeholder_example", { value: picked.firstName });
    lastNameInput.placeholder = i18n.t("placeholder_example", { value: picked.lastName });
    groupInput.placeholder = i18n.t("placeholder_group");
    recoverFirstNameInput.placeholder = i18n.t("placeholder_example", { value: picked.firstName });
    recoverLastNameInput.placeholder = i18n.t("placeholder_example", { value: picked.lastName });
    recoverGroupInput.placeholder = i18n.t("placeholder_group");
    resumePinInput.placeholder = i18n.t("placeholder_session_pin");
    recoverPinInput.placeholder = i18n.t("placeholder_session_pin");
  };

  const renderRecoveryMeta = (autoSelectRecoverTab = false) => {
    const hasMeta = Boolean(activeRecoveryMeta);
    modalCard.classList.toggle("has-recovery", hasMeta);
    tabBar.classList.toggle("has-three-tabs", hasMeta);

    if (!activeRecoveryMeta) {
      recoveryNoticeBanner.classList.add("is-hidden");
      recoveryNoticeBanner.textContent = "";
      recoverTabBtn.classList.add("is-hidden");
      if (!recoverForm.classList.contains("is-hidden")) {
        switchTab("new");
      }
      return;
    }
    const minsAgo = Math.max(0, Math.round((Date.now() - activeRecoveryMeta.savedAtMs) / 60_000));
    recoveryNoticeBanner.textContent = i18n.t("recover_notice_banner", {
      initials: activeRecoveryMeta.initials,
      mins: minsAgo,
    });
    recoveryNoticeBanner.classList.remove("is-hidden");
    recoverTabBtn.classList.remove("is-hidden");
    recoverGroupHint.textContent = activeRecoveryMeta.hasGroup
      ? i18n.t("recover_group_was_set")
      : i18n.t("label_optional");

    if (autoSelectRecoverTab) {
      switchTab("recover");
      if (!overlay.classList.contains("is-hidden")) {
        recoverFirstNameInput.focus();
      }
    }
  };

  const refreshRecoveryAvailability = async (autoSelectRecoverTab = false) => {
    activeRecoveryMeta = await readRecoveryMetadata();
    renderRecoveryMeta(autoSelectRecoverTab);
  };

  const renderResumePreview = () => {
    if (!parsedResume) return;
    const { student, savedAtIso, lang, levels, selectedWorlds } = parsedResume.state;
    const detectedLang: SupportedLang = lang === "en" || lang === "fr" ? lang : "es";
    const activeUiLang = i18n.getLang();
    const langLabel = i18n.t(
      detectedLang === "en" ? "lang_name_en" : detectedLang === "fr" ? "lang_name_fr" : "lang_name_es",
    );
    const chosenWorlds = normalizeSelectedWorlds(selectedWorlds);
    const selectedLevels = getSelectedLevels(chosenWorlds);
    const totalStars = selectedLevels.reduce((sum, entry) => sum + levels[entry.id].bestStars, 0);
    const maxStars = getMaxStarsForWorlds(chosenWorlds);
    const clearedLevels = selectedLevels.filter((entry) => levels[entry.id].bestStars >= 1).length;
    const worldsSummaryText =
      chosenWorlds.length === ALL_WORLD_IDS.length
        ? i18n.t("resume_worlds_all")
        : chosenWorlds.map((w) => formatWorldLabel(w, activeUiLang)).join(", ");
    const groupText = student.group ? ` (${student.group})` : "";

    resumePreview.innerHTML = `
      <div><strong>${escapeHtml(i18n.t("resume_verified"))}</strong></div>
      <div>${escapeHtml(i18n.t("resume_student"))} <span data-resume-student></span></div>
      <div>${escapeHtml(i18n.t("resume_worlds_label"))} <strong>${escapeHtml(worldsSummaryText)}</strong></div>
      <div>${escapeHtml(i18n.t("resume_progress"))} <strong>${escapeHtml(
        i18n.t("resume_progress_value", {
          stars: totalStars,
          maxStars,
          cleared: clearedLevels,
          totalLevels: selectedLevels.length,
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
  void refreshRecoveryAvailability(true);

  i18n.subscribe(() => {
    refreshPlaceholders();
    renderRecoveryMeta(false);
    renderResumePreview();
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab as "new" | "resume" | "recover" | undefined;
      if (target) switchTab(target);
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
    overlay.classList.add("is-hidden");
    setStageBlocked(false);
    onStart({ mode: "new", student: check.profile });
  });

  zipInput.addEventListener("change", async () => {
    setError("");
    parsedResume = null;
    startResumeBtn.disabled = true;
    resumePreview.classList.add("is-hidden");
    resumePreview.textContent = "";
    resumePinGroup.classList.add("is-hidden");
    resumePinInput.value = "";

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
      if (parsed.state.pinAuth) {
        resumePinGroup.classList.remove("is-hidden");
        resumePinInput.focus();
      }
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
    let verifiedPin: string | null = null;
    if (parsedResume.state.pinAuth) {
      const norm = normalizePinInput(resumePinInput.value);
      if (!norm) {
        setError(i18n.t("err_pin_required"));
        resumePinInput.focus();
        return;
      }
      if (!verifySessionPin(parsedResume.state.student, norm, parsedResume.state.pinAuth)) {
        setError(i18n.t("err_pin_invalid"));
        resumePinInput.select();
        return;
      }
      verifiedPin = norm;
      resumePinInput.value = "";
    }
    setError("");
    overlay.classList.add("is-hidden");
    setStageBlocked(false);
    onStart({ mode: "resume", saved: parsedResume, pin: verifiedPin });
  });

  recoverForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const check = validateStudentProfile({
      firstName: recoverFirstNameInput.value,
      lastName: recoverLastNameInput.value,
      group: recoverGroupInput.value,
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
    const normPin = normalizePinInput(recoverPinInput.value);
    if (!normPin) {
      setError(i18n.t("err_pin_required"));
      recoverPinInput.focus();
      return;
    }
    setError("");
    void unlockLocalRecoveryVault(check.profile, normPin).then((unlocked) => {
      if (!unlocked) {
        setError(i18n.t("err_recover_failed"));
        recoverPinInput.select();
        return;
      }
      recoverFirstNameInput.value = "";
      recoverLastNameInput.value = "";
      recoverGroupInput.value = "";
      recoverPinInput.value = "";
      overlay.classList.add("is-hidden");
      setStageBlocked(false);
      onStart({ mode: "recover", payload: unlocked.payload, vaultKey: unlocked.vaultKey });
    });
  });

  discardRecoveryBtn.addEventListener("click", () => {
    void clearLocalRecoveryVault().then(async () => {
      recoverFirstNameInput.value = "";
      recoverLastNameInput.value = "";
      recoverGroupInput.value = "";
      recoverPinInput.value = "";
      await refreshRecoveryAvailability();
      switchTab("new");
    });
  });

  return {
    open: () => {
      refreshPlaceholders();
      overlay.classList.remove("is-hidden");
      setStageBlocked(true);
      firstNameInput.focus();
      void refreshRecoveryAvailability(true);
    },
    close: () => {
      overlay.classList.add("is-hidden");
      setStageBlocked(false);
    },
  };
}
