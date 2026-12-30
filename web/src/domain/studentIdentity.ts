/**
 * Pure student identity normalization, validation, filename sanitization,
 * and anti-copy signature token helpers.
 */

import type { StudentProfile } from "./types";

const MAX_SLUG_SEGMENT_LEN = 48;
const MIN_SIGNATURE_TOKEN_LEN = 3;

export type StudentValidationErrorCode = "missing_first_name" | "missing_last_name";

export type StudentValidationResult =
  | { readonly valid: true; readonly profile: StudentProfile }
  | { readonly valid: false; readonly errorCode: StudentValidationErrorCode };

function collapseWhitespace(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

/**
 * Normalizes a raw student profile by trimming leading/trailing whitespace
 * and collapsing repeated internal spaces across all fields.
 */
export function normalizeStudentProfile(raw: StudentProfile): StudentProfile {
  return {
    firstName: collapseWhitespace(raw.firstName),
    lastName: collapseWhitespace(raw.lastName),
    group: collapseWhitespace(raw.group),
  };
}

/**
 * Validates that both first name and last name are non-empty after normalization.
 */
export function validateStudentProfile(raw: StudentProfile): StudentValidationResult {
  const profile = normalizeStudentProfile(raw);
  if (!profile.firstName) {
    return { valid: false, errorCode: "missing_first_name" };
  }
  if (!profile.lastName) {
    return { valid: false, errorCode: "missing_last_name" };
  }
  return { valid: true, profile };
}

/**
 * Converts free text into a filesystem-safe ASCII slug for portable `.zip` filenames.
 * Strips diacritics, ordinal indicators, path traversal characters, and punctuation.
 */
export function buildSafeFilenameSlug(text: string): string {
  const folded = text
    .replace(/[ºª]/g, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[/\\:*?"<>|.\0]+/g, "_")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "");
  return folded.slice(0, MAX_SLUG_SEGMENT_LEN).replace(/[_-]+$/g, "");
}

/**
 * Builds the deterministic portable save filename `<prefix>_<LastName>_<FirstName>.zip`.
 * Falls back to `Student` when name segments contain no ASCII alphanumeric characters.
 */
export function buildSaveZipFilename(student: StudentProfile, prefix = "Aprende_BD"): string {
  const safePrefix = buildSafeFilenameSlug(prefix) || "Aprende_BD";
  const lastSlug = buildSafeFilenameSlug(student.lastName);
  const firstSlug = buildSafeFilenameSlug(student.firstName);
  const identityParts = [lastSlug, firstSlug].filter((part) => part.length > 0);
  const suffix = identityParts.length > 0 ? identityParts.join("_") : "Student";
  return `${safePrefix}_${suffix}.zip`;
}

/**
 * Extracts unique lowercase, diacritic-free signature tokens (`length >= 3`) from the
 * student's first and last names for lightweight authorship checks in challenge levels.
 */
export function extractSignatureTokens(student: StudentProfile): readonly string[] {
  const combined = `${student.firstName} ${student.lastName}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const seen = new Set<string>();
  for (const part of combined.split(/[^a-z0-9]+/)) {
    if (part.length >= MIN_SIGNATURE_TOKEN_LEN) {
      seen.add(part);
    }
  }
  return [...seen];
}
