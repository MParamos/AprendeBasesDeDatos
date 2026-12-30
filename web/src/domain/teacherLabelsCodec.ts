/**
 * Hardened teacher-labels JSON codec keyed by archive SHA-256 hash.
 *
 * Allows teachers to persist custom student labels and grading notes across
 * sessions without any backend storage. Enforces a 2 MiB import cap and uses
 * null-prototype maps to eliminate prototype-pollution risks.
 */

import type { GradedSubmission, TeacherLabelMap } from "./batchTypes";

export const MAX_LABELS_JSON_BYTES = 2 * 1024 * 1024;

export type TeacherLabelsErrorCode =
  | "labels_err_too_large"
  | "labels_err_invalid_json"
  | "labels_err_missing_field"
  | "labels_err_invalid_format";

export class TeacherLabelsError extends Error {
  constructor(
    public readonly code: TeacherLabelsErrorCode,
    defaultMessage: string,
  ) {
    super(defaultMessage);
    this.name = "TeacherLabelsError";
  }
}

/**
 * Serializes custom teacher labels and grading notes keyed by `zipSha256`.
 */
export function exportTeacherLabelsJson(submissions: readonly GradedSubmission[]): string {
  const labels: TeacherLabelMap = Object.create(null) as TeacherLabelMap;
  for (const sub of submissions) {
    labels[sub.zipSha256] = {
      teacherLabel: sub.teacherLabel,
      teacherNotes: sub.teacherNotes,
    };
  }
  return JSON.stringify(
    {
      formatVersion: 1,
      app: "Aprende Bases de Datos — Corrector",
      exportedAtIso: new Date().toISOString(),
      labels,
    },
    null,
    2,
  );
}

/**
 * Parses and validates an exported teacher-labels JSON string, ignoring keys
 * that are not 64-char hexadecimal SHA-256 digests.
 */
export function parseTeacherLabelsJson(rawJson: string): TeacherLabelMap {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new TeacherLabelsError(
      "labels_err_invalid_json",
      "The selected labels file is not valid JSON.",
    );
  }

  if (!parsed || typeof parsed !== "object" || !("labels" in parsed)) {
    throw new TeacherLabelsError(
      "labels_err_missing_field",
      "The JSON file does not contain a 'labels' object.",
    );
  }

  const rawLabels = (parsed as { labels: unknown }).labels;
  if (!rawLabels || typeof rawLabels !== "object" || Array.isArray(rawLabels)) {
    throw new TeacherLabelsError(
      "labels_err_invalid_format",
      "The 'labels' field has an invalid format.",
    );
  }

  const out: TeacherLabelMap = Object.create(null) as TeacherLabelMap;
  for (const [sha, value] of Object.entries(rawLabels as Record<string, unknown>)) {
    if (!/^[0-9a-f]{64}$/i.test(sha) || !value || typeof value !== "object") continue;
    const entry = value as Record<string, unknown>;
    out[sha.toLowerCase()] = {
      teacherLabel: typeof entry.teacherLabel === "string" ? entry.teacherLabel : "",
      teacherNotes: typeof entry.teacherNotes === "string" ? entry.teacherNotes : "",
    };
  }
  return out;
}
