/**
 * Unit tests for `web/src/i18n/translations.ts` and `web/src/i18n/placeholderNames.ts`.
 */

import { describe, expect, test } from "bun:test";
import type { SupportedLang } from "../../web/src/domain/types";
import {
  PLACEHOLDER_NAMES,
  pickRandomPlaceholderName,
} from "../../web/src/i18n/placeholderNames";
import {
  SUPPORTED_LANGS,
  TRANSLATIONS,
  detectInitialLang,
  t,
  type TranslationKey,
} from "../../web/src/i18n/translations";

const FORBIDDEN_GENERIC_NAMES = new Set([
  "Juan Pérez",
  "María García",
  "John Doe",
  "Jane Smith",
  "Jean Dupont",
]);

describe("i18n (translations and placeholderNames)", () => {
  test("each locale defines exactly 30 unique humorous placeholder identities", () => {
    for (const lang of SUPPORTED_LANGS) {
      const list = PLACEHOLDER_NAMES[lang];
      expect(list.length).toBe(30);

      const seen = new Set<string>();
      for (const item of list) {
        expect(item.firstName.trim().length).toBeGreaterThan(0);
        expect(item.lastName.trim().length).toBeGreaterThan(0);
        const full = `${item.firstName} ${item.lastName}`;
        expect(FORBIDDEN_GENERIC_NAMES.has(full)).toBe(false);
        expect(seen.has(full)).toBe(false);
        seen.add(full);
      }
      expect(seen.size).toBe(30);
    }
  });

  test("pickRandomPlaceholderName honors language pool and exclusion", () => {
    expect(pickRandomPlaceholderName("es", () => 0)).toEqual(PLACEHOLDER_NAMES.es[0]!);
    expect(pickRandomPlaceholderName("en", () => 0.9999)).toEqual(PLACEHOLDER_NAMES.en[29]!);

    const excluded = PLACEHOLDER_NAMES.fr[0]!;
    const picked = pickRandomPlaceholderName("fr", () => 0, excluded);
    expect(picked).not.toEqual(excluded);
    expect(PLACEHOLDER_NAMES.fr).toContainEqual(picked);
  });

  test("every translation key exists and is non-empty across es, en, and fr", () => {
    const esKeys = Object.keys(TRANSLATIONS.es) as TranslationKey[];
    for (const lang of SUPPORTED_LANGS as readonly SupportedLang[]) {
      const dict = TRANSLATIONS[lang];
      expect(Object.keys(dict).sort()).toEqual([...esKeys].sort());
      for (const key of esKeys) {
        expect(dict[key].trim().length, `Empty translation ${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  test("detectInitialLang parses ?lang=es|en|fr with safe fallback to es", () => {
    expect(detectInitialLang("")).toBe("es");
    expect(detectInitialLang("?lang=en")).toBe("en");
    expect(detectInitialLang("?foo=1&lang=FR")).toBe("fr");
    expect(detectInitialLang("?lang=de")).toBe("es");
  });

  test("t() interpolates variables cleanly in all locales", () => {
    expect(t("es", "placeholder_example", { value: "Aitor" })).toBe("Ej.: Aitor");
    expect(t("en", "placeholder_example", { value: "Justin" })).toBe("e.g. Justin");
    expect(t("fr", "placeholder_example", { value: "Alain" })).toBe("Ex. : Alain");
    expect(t("es", "stars_global_label", { earned: 12, total: 84 })).toBe("★ 12/84");
    expect(t("en", "zip_filename_prefix")).toBe("Learn_DB");
    expect(t("fr", "zip_filename_prefix")).toBe("Apprendre_BD");
  });

  test("session_info_goals_body covers relational SQL, NoSQL, progression, and WIP scope in all locales", () => {
    expect(TRANSLATIONS.es.session_info_goals_body).toMatch(/relacionales.*SQL/i);
    expect(TRANSLATIONS.es.session_info_goals_body).toMatch(/NoSQL/i);
    expect(TRANSLATIONS.es.session_info_goals_body).toMatch(/novato a avanzado/i);
    expect(TRANSLATIONS.es.session_info_goals_body).toMatch(/no está todo implementado/i);

    expect(TRANSLATIONS.en.session_info_goals_body).toMatch(/relational.*SQL/i);
    expect(TRANSLATIONS.en.session_info_goals_body).toMatch(/NoSQL/i);
    expect(TRANSLATIONS.en.session_info_goals_body).toMatch(/beginner to advanced/i);
    expect(TRANSLATIONS.en.session_info_goals_body).toMatch(/not everything is implemented yet/i);

    expect(TRANSLATIONS.fr.session_info_goals_body).toMatch(/relationnelles.*SQL/i);
    expect(TRANSLATIONS.fr.session_info_goals_body).toMatch(/NoSQL/i);
    expect(TRANSLATIONS.fr.session_info_goals_body).toMatch(/débutant à avancé/i);
    expect(TRANSLATIONS.fr.session_info_goals_body).toMatch(/pas encore implémenté/i);
  });
});
