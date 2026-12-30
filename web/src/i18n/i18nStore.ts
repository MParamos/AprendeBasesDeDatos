/**
 * In-memory reactive internationalization store (zero `localStorage` or cookies).
 *
 * Manages the active `SupportedLang` (`es` | `en` | `fr`), synchronizes `?lang=`
 * in the URL query string via `history.replaceState`, and updates declarative
 * `[data-i18n*]` DOM attributes and flag buttons when the language changes.
 */

import type { SupportedLang } from "../domain/types";
import { detectInitialLang, isSupportedLang, t, type TranslationKey } from "./translations";

export type LangChangeListener = (lang: SupportedLang) => void;

export interface I18nStoreOptions {
  readonly pageTitle?: (lang: SupportedLang) => string;
}

export class I18nStore {
  private currentLang: SupportedLang;
  private readonly listeners = new Set<LangChangeListener>();
  private readonly pageTitleResolver?: (lang: SupportedLang) => string;

  constructor(
    initialSearch = typeof window !== "undefined" ? window.location.search : "",
    options?: I18nStoreOptions,
  ) {
    this.currentLang = detectInitialLang(initialSearch);
    this.pageTitleResolver = options?.pageTitle;
  }

  getLang(): SupportedLang {
    return this.currentLang;
  }

  t(key: TranslationKey, vars?: Record<string, string | number>): string {
    return t(this.currentLang, key, vars);
  }

  setLang(lang: SupportedLang, syncUrl = true): void {
    this.currentLang = lang;
    this.applyToDocument(syncUrl);
    for (const listener of [...this.listeners]) {
      listener(lang);
    }
  }

  subscribe(listener: LangChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  applyToDocument(syncUrl = false): void {
    if (typeof document === "undefined") return;

    document.documentElement.lang = this.currentLang;
    document.title = this.pageTitleResolver
      ? this.pageTitleResolver(this.currentLang)
      : this.t("page_title");

    if (syncUrl && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("lang", this.currentLang);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }

    document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
      const key = el.dataset.i18n as TranslationKey | undefined;
      if (key) el.textContent = this.t(key);
    });

    document.querySelectorAll<HTMLElement>("[data-i18n-html]").forEach((el) => {
      const key = el.dataset.i18nHtml as TranslationKey | undefined;
      if (key) el.innerHTML = this.t(key);
    });

    document.querySelectorAll<HTMLElement>("[data-i18n-aria-label]").forEach((el) => {
      const key = el.dataset.i18nAriaLabel as TranslationKey | undefined;
      if (key) el.setAttribute("aria-label", this.t(key));
    });

    document.querySelectorAll<HTMLElement>("[data-i18n-title]").forEach((el) => {
      const key = el.dataset.i18nTitle as TranslationKey | undefined;
      if (key) el.setAttribute("title", this.t(key));
    });

    document.querySelectorAll<HTMLButtonElement>(".flag-btn[data-lang]").forEach((btn) => {
      const btnLang = btn.dataset.lang;
      const active = btnLang === this.currentLang;
      btn.classList.toggle("active", active);
      btn.classList.toggle("is-dimmed", !active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  bindFlagButtons(container: ParentNode): void {
    container.querySelectorAll<HTMLButtonElement>(".flag-btn[data-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lang = btn.dataset.lang;
        if (isSupportedLang(lang)) {
          this.setLang(lang, true);
        }
      });
    });
  }
}

/**
 * Renders the accessible ES/EN/FR CSS flag selector shared across header/modal/footer.
 */
export function renderFlagSelectorHtml(ariaLabel: string): string {
  return `
    <div class="lang-selector" role="group" data-i18n-aria-label="lang_selector_aria" aria-label="${ariaLabel}">
      <button type="button" class="flag-btn flag-es" data-lang="es" title="Español" aria-label="Español"></button>
      <button type="button" class="flag-btn flag-en" data-lang="en" title="English / USA" aria-label="English"></button>
      <button type="button" class="flag-btn flag-fr" data-lang="fr" title="Français" aria-label="Français"></button>
    </div>
  `;
}
