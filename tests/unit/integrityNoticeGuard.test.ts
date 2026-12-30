/**
 * Unit tests for `web/src/ui/integrityNoticeGuard.ts` helpers and trilingual
 * integrity banner translations.
 */

import { describe, expect, test } from "bun:test";
import type { SupportedLang } from "../../web/src/domain/types";
import { SUPPORTED_LANGS, TRANSLATIONS } from "../../web/src/i18n/translations";
import {
  classifyBlockedShortcut,
  isEditableInputDescriptor,
} from "../../web/src/ui/integrityNoticeGuard";

describe("integrityNoticeGuard helpers", () => {
  test("isEditableInputDescriptor allows text fields and rejects non-editable controls", () => {
    expect(isEditableInputDescriptor("TEXTAREA", false)).toBe(true);
    expect(isEditableInputDescriptor("textarea", false)).toBe(true);
    expect(isEditableInputDescriptor("INPUT", false, "text")).toBe(true);
    expect(isEditableInputDescriptor("INPUT", false, "search")).toBe(true);
    expect(isEditableInputDescriptor("INPUT", false, "email")).toBe(true);
    expect(isEditableInputDescriptor("INPUT", false, "url")).toBe(true);
    expect(isEditableInputDescriptor("INPUT", false, "tel")).toBe(true);
    expect(isEditableInputDescriptor("INPUT", false, "password")).toBe(true);
    expect(isEditableInputDescriptor("INPUT", false, "number")).toBe(true);
    expect(isEditableInputDescriptor("INPUT", false, "")).toBe(true);
    expect(isEditableInputDescriptor("DIV", true)).toBe(true);

    expect(isEditableInputDescriptor("INPUT", false, "file")).toBe(false);
    expect(isEditableInputDescriptor("INPUT", false, "checkbox")).toBe(false);
    expect(isEditableInputDescriptor("INPUT", false, "radio")).toBe(false);
    expect(isEditableInputDescriptor("INPUT", false, "button")).toBe(false);
    expect(isEditableInputDescriptor("BUTTON", false)).toBe(false);
    expect(isEditableInputDescriptor("DIV", false)).toBe(false);
    expect(isEditableInputDescriptor("P", false)).toBe(false);
    expect(isEditableInputDescriptor("SPAN", false)).toBe(false);
  });

  test("classifyBlockedShortcut catches screenshots, print, and non-editable copy shortcuts", () => {
    expect(classifyBlockedShortcut("PrintScreen", false, false, false, false)).toBe("screenshot");
    expect(classifyBlockedShortcut("PrintScreen", false, false, false, true)).toBe("screenshot");
    expect(classifyBlockedShortcut("3", false, true, true, false)).toBe("screenshot");
    expect(classifyBlockedShortcut("4", false, true, true, true)).toBe("screenshot");
    expect(classifyBlockedShortcut("5", false, true, true, false)).toBe("screenshot");
    expect(classifyBlockedShortcut("3", true, false, true, false)).toBeNull();

    expect(classifyBlockedShortcut("p", true, false, false, false)).toBe("print");
    expect(classifyBlockedShortcut("P", false, true, false, true)).toBe("print");

    for (const key of ["c", "C", "x", "X", "a", "A", "s", "S"]) {
      expect(classifyBlockedShortcut(key, true, false, false, false)).toBe("copy");
      expect(classifyBlockedShortcut(key, false, true, false, false)).toBe("copy");
      expect(classifyBlockedShortcut(key, true, false, false, true)).toBeNull();
      expect(classifyBlockedShortcut(key, false, true, false, true)).toBeNull();
    }

    expect(classifyBlockedShortcut("v", true, false, false, false)).toBeNull();
    expect(classifyBlockedShortcut("v", true, false, false, true)).toBeNull();
    expect(classifyBlockedShortcut("Enter", true, false, false, true)).toBeNull();
    expect(classifyBlockedShortcut("Escape", false, false, false, false)).toBeNull();
  });

  test("all integrity_* translation keys exist across ES, EN, and FR and mention AI/IA + Miguel", () => {
    const keys = [
      "integrity_banner_aria",
      "integrity_banner_text",
      "integrity_alert_copy",
      "integrity_alert_screenshot",
      "integrity_alert_print",
      "integrity_print_notice",
    ] as const;

    for (const lang of SUPPORTED_LANGS as readonly SupportedLang[]) {
      const dict = TRANSLATIONS[lang];
      for (const key of keys) {
        expect(dict[key].trim().length, `Missing ${lang}.${key}`).toBeGreaterThan(0);
      }
      const aiPattern = lang === "en" ? /\bAI\b/ : /\bIA\b/;
      expect(dict.integrity_banner_text).toMatch(aiPattern);
      expect(dict.integrity_banner_text).toMatch(/Miguel/);
      expect(dict.integrity_print_notice).toMatch(aiPattern);
      expect(dict.integrity_print_notice).toMatch(/Miguel/);
      expect(dict.integrity_alert_copy).toMatch(aiPattern);
      expect(dict.integrity_alert_screenshot).toMatch(aiPattern);
      expect(dict.integrity_alert_print).toMatch(aiPattern);
    }
  });
});
