/**
 * Spoiler-free SQL quick-help modal with mobile-safe internal scrolling.
 */

import type { I18nStore } from "../i18n/i18nStore";
import { escapeHtml } from "./html";

export function mountHelpModal(
  root: HTMLElement,
  i18n: I18nStore,
): { openHelp: () => void } {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay is-hidden";
  overlay.id = "helpModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "helpModalTitle");
  overlay.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <div class="modal-header-row">
          <h2 class="modal-title" id="helpModalTitle" data-i18n="help_title">${escapeHtml(i18n.t("help_title"))}</h2>
          <button type="button" class="modal-close-btn" data-close-help data-i18n-aria-label="help_close_aria" aria-label="${escapeHtml(i18n.t("help_close_aria"))}">✕</button>
        </div>
        <div class="mparamos-line"></div>
      </div>
      <div class="modal-body">
        <p class="modal-intro" data-i18n="help_intro">${escapeHtml(i18n.t("help_intro"))}</p>
        <dl class="help-list">
          <dt><code>CREATE TABLE</code></dt>
          <dd data-i18n="help_create_desc">${escapeHtml(i18n.t("help_create_desc"))}</dd>
          <dt><code>INSERT INTO</code></dt>
          <dd data-i18n="help_insert_desc">${escapeHtml(i18n.t("help_insert_desc"))}</dd>
          <dt><code>SELECT</code></dt>
          <dd data-i18n="help_select_desc">${escapeHtml(i18n.t("help_select_desc"))}</dd>
          <dt><code>WHERE</code></dt>
          <dd data-i18n="help_where_desc">${escapeHtml(i18n.t("help_where_desc"))}</dd>
          <dt><code>UPDATE ... SET</code></dt>
          <dd data-i18n="help_update_desc">${escapeHtml(i18n.t("help_update_desc"))}</dd>
          <dt><code>DELETE FROM</code></dt>
          <dd data-i18n="help_delete_desc">${escapeHtml(i18n.t("help_delete_desc"))}</dd>
          <dt><code>ORDER BY / LIMIT</code></dt>
          <dd data-i18n="help_order_desc">${escapeHtml(i18n.t("help_order_desc"))}</dd>
          <dt><code>BEGIN / COMMIT / ROLLBACK</code></dt>
          <dd data-i18n="help_tx_desc">${escapeHtml(i18n.t("help_tx_desc"))}</dd>
          <dt><code>GROUP BY / HAVING</code></dt>
          <dd data-i18n="help_group_desc">${escapeHtml(i18n.t("help_group_desc"))}</dd>
          <dt><code>INNER / LEFT JOIN</code></dt>
          <dd data-i18n="help_join_desc">${escapeHtml(i18n.t("help_join_desc"))}</dd>
        </dl>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-primary" data-close-help data-i18n="help_close_btn">${escapeHtml(i18n.t("help_close_btn"))}</button>
      </div>
    </div>
  `;

  root.appendChild(overlay);

  const close = () => overlay.classList.add("is-hidden");

  overlay.querySelectorAll("[data-close-help]").forEach((btn) => {
    btn.addEventListener("click", close);
  });
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.classList.contains("is-hidden")) {
      close();
    }
  });

  return {
    openHelp: () => {
      overlay.classList.remove("is-hidden");
      overlay.querySelector<HTMLElement>(".modal-body")?.scrollTo({ top: 0 });
    },
  };
}
