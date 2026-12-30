/**
 * Shared footer renderer preserving Miguel Páramos branding, GPLv3 license links,
 * third-party attributions, ES/EN/FR language switcher, and zero-backend privacy notice.
 */

import { APP_CONFIG } from "../config";
import { renderFlagSelectorHtml, type I18nStore } from "../i18n/i18nStore";
import { escapeHtml } from "./html";

/**
 * Builds the localized HTML markup for the main application footer.
 */
export function buildGameFooterHtml(i18n: I18nStore): string {
  const { licenses } = APP_CONFIG;
  return `
    <div class="footer-inner">
      <div class="footer-top">
        <div class="footer-left">
          <div class="footer-left-row">
            <a href="${APP_CONFIG.authorUrl}" target="_blank" rel="noopener noreferrer" class="brand-logo-link footer-logo-link" title="miguelparamos.com">
              <img src="${APP_CONFIG.logoUrl}" alt="Logo ${escapeHtml(APP_CONFIG.authorName)}" class="footer-logo" />
            </a>
            <span>
              <span data-i18n="footer_by">${escapeHtml(i18n.t("footer_by"))}</span>
              <a href="${APP_CONFIG.authorUrl}" target="_blank" rel="noopener noreferrer" class="mparamos-link">${escapeHtml(APP_CONFIG.authorName)}</a>
              © ${APP_CONFIG.copyrightYear} ·
              <a href="${APP_CONFIG.licenseUrl}" target="_blank" rel="noopener noreferrer" class="mparamos-link footer-link">${escapeHtml(APP_CONFIG.licenseName)}</a> ·
              <a href="${APP_CONFIG.repoUrl}" target="_blank" rel="noopener noreferrer" class="mparamos-link footer-link" data-i18n="footer_source_code">${escapeHtml(i18n.t("footer_source_code"))}</a>
            </span>
            ${renderFlagSelectorHtml(escapeHtml(i18n.t("lang_selector_aria")))}
          </div>
        </div>
        <div class="footer-right">
          <p>
            <span data-i18n="footer_engine">${escapeHtml(i18n.t("footer_engine"))}</span>
            <strong>SQLite</strong> (<a href="${licenses.publicDomain}" target="_blank" rel="noopener noreferrer" class="mparamos-link footer-link">Public Domain</a>) ·
            <strong>sql.js</strong> (<a href="${licenses.mit}" target="_blank" rel="noopener noreferrer" class="mparamos-link footer-link">MIT</a>) ·
            <span data-i18n="footer_zip_lib">${escapeHtml(i18n.t("footer_zip_lib"))}</span>
            <strong>fflate</strong> (<a href="${licenses.mit}" target="_blank" rel="noopener noreferrer" class="mparamos-link footer-link">MIT</a>)
          </p>
        </div>
      </div>
      <div class="footer-bottom">
        <span data-i18n="footer_cookies_notice">${escapeHtml(i18n.t("footer_cookies_notice"))}</span>
        <span class="footer-sep">·</span>
        <span data-i18n="footer_contact_prompt">${escapeHtml(i18n.t("footer_contact_prompt"))}</span>
        <a href="mailto:${APP_CONFIG.contactEmail}" class="mparamos-link footer-contact-link">${APP_CONFIG.contactEmail}</a>
      </div>
    </div>
  `;
}

/**
 * Mounts the shared footer into `footerEl` and binds its ES/EN/FR flag buttons.
 */
export function mountFooter(footerEl: HTMLElement, i18n: I18nStore): void {
  footerEl.className = "site-footer";
  footerEl.innerHTML = buildGameFooterHtml(i18n);
  i18n.bindFlagButtons(footerEl);
}
