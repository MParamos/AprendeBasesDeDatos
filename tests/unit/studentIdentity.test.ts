/**
 * Unit tests for `web/src/domain/studentIdentity.ts`.
 */

import { describe, expect, test } from "bun:test";
import {
  buildSafeFilenameSlug,
  buildSaveZipFilename,
  extractSignatureTokens,
  normalizeStudentProfile,
  validateStudentProfile,
} from "../../web/src/domain/studentIdentity";

describe("studentIdentity", () => {
  test("normalizes whitespace and validates required first and last names", () => {
    const normalized = normalizeStudentProfile({
      firstName: "  Esther   María ",
      lastName: "  Colero\tRuiz ",
      group: " 1º   DAW ",
    });
    expect(normalized).toEqual({
      firstName: "Esther María",
      lastName: "Colero Ruiz",
      group: "1º DAW",
    });

    expect(validateStudentProfile({ firstName: "   ", lastName: "Tilla", group: "" })).toEqual({
      valid: false,
      errorCode: "missing_first_name",
    });
    expect(validateStudentProfile({ firstName: "Aitor", lastName: " ", group: "" })).toEqual({
      valid: false,
      errorCode: "missing_last_name",
    });

    const ok = validateStudentProfile({ firstName: "Aitor", lastName: "Tilla", group: "4º ESO" });
    expect(ok.valid).toBe(true);
  });

  test("sanitizes filenames against diacritics, punctuation, and traversal characters", () => {
    expect(buildSafeFilenameSlug("../Alain/Proviste: 1º A*")).toBe("Alain_Proviste_1_A");
    expect(
      buildSaveZipFilename({ firstName: "Zacaría", lastName: "Flores", group: "1º DAW" }),
    ).toBe("Aprende_BD_Flores_Zacaria.zip");
    expect(
      buildSaveZipFilename(
        { firstName: "Justin", lastName: "Case", group: "" },
        "Learn_DB",
      ),
    ).toBe("Learn_DB_Case_Justin.zip");
    expect(buildSaveZipFilename({ firstName: "!!!", lastName: "???", group: "" })).toBe(
      "Aprende_BD_Student.zip",
    );
  });

  test("extracts normalized lowercase signature tokens of length >= 3", () => {
    expect(
      extractSignatureTokens({ firstName: "Ana", lastName: "Crónica de la Rosa", group: "4º ESO" }),
    ).toEqual(["ana", "cronica", "rosa"]);
    expect(
      extractSignatureTokens({ firstName: "Al", lastName: "Gebra", group: "" }),
    ).toEqual(["gebra"]);
  });
});
