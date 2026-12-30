/**
 * Pure domain types shared across batch grading, cross-student forensic checks,
 * spreadsheet export, teacher-label persistence, and the `/corrector` UI.
 */

import type { WorldId } from "../../../shared/curriculumManifest";
import type { LevelProgressState, StudentProfile, SupportedLang } from "./types";
import type { SaveZipErrorCode } from "./zipArchiveCodec";

export type SubmissionWarningCode =
  | "integrity_mismatch"
  | "snapshot_mismatch"
  | "zero_history_with_progress"
  | "fast_completion"
  | "fast_concept_completion"
  | "excessive_retries"
  | "suspiciously_perfect_sql"
  | "high_paste_ratio"
  | "signature_name_mismatch"
  | "duplicate_zip"
  | "duplicate_sql_history"
  | "duplicate_custom_data";

export interface VerifiedSqliteSnapshot {
  readonly validSqlite: boolean;
  readonly tables: readonly string[];
  readonly totalRows: number;
  readonly stringSamples: readonly string[];
  readonly error?: string;
}

export type SqliteSnapshotInspector = (
  bytes: Uint8Array,
  snapshotName: string,
) => Promise<VerifiedSqliteSnapshot>;

export type SubmissionErrorCode = SaveZipErrorCode | "zip_err_too_large_preflight";

export interface SubmissionWarning {
  readonly code: SubmissionWarningCode;
  readonly severity: "warn" | "error";
  readonly message: string;
  readonly params?: Readonly<Record<string, string | number>>;
}

export interface ChallengeMilestoneProgress {
  readonly levelId: "N15" | "N19" | "N23" | "N28";
  readonly done: number;
  readonly total: number;
}

export interface WorldStarsSummary {
  readonly worldId: WorldId;
  readonly earned: number;
  readonly max: number;
}

export interface GradedSubmissionBase {
  readonly id: string;
  readonly fileName: string;
  readonly fileSizeBytes: number;
  readonly zipSha256: string;
  readonly teacherLabel: string;
  readonly teacherNotes: string;
  readonly loadedAtOrder: number;
  readonly localWarnings: readonly SubmissionWarning[];
  readonly batchWarnings: readonly SubmissionWarning[];
}

export interface GradedSubmissionOk extends GradedSubmissionBase {
  readonly status: "ok";
  readonly student: StudentProfile;
  readonly lang: SupportedLang;
  readonly integrityValid: boolean;
  readonly sessionStartedAtIso: string;
  readonly savedAtIso: string;
  readonly resumedCount: number;
  readonly durationSeconds: number | null;
  readonly totalStars: number;
  readonly maxStars: number;
  readonly selectedWorlds?: readonly WorldId[];
  readonly starsByWorld: readonly WorldStarsSummary[];
  readonly clearedLevelsCount: number;
  readonly totalLevelsCount: number;
  readonly challenges: readonly ChallengeMilestoneProgress[];
  readonly totalChallengeMilestones: number;
  readonly maxChallengeMilestones: number;
  readonly percent: number;
  readonly scoreOutOf10: number;
  readonly totalAttempts: number;
  readonly totalSqlCommands: number;
  readonly externalPasteRatioPct: number;
  readonly externalPasteChars: number;
  readonly levels: Readonly<Record<string, LevelProgressState>>;
  readonly sqlHistoryHash: string | null;
  readonly customDataHash: string | null;
  readonly embeddedReportText: string | null;
}

export interface GradedSubmissionError extends GradedSubmissionBase {
  readonly status: "error";
  readonly errorMessage: string;
  readonly errorCode?: SubmissionErrorCode;
  readonly errorVars?: Readonly<Record<string, string | number>>;
}

export type GradedSubmission = GradedSubmissionOk | GradedSubmissionError;

export interface TeacherLabelEntry {
  readonly teacherLabel: string;
  readonly teacherNotes: string;
}

export type TeacherLabelMap = Record<string, TeacherLabelEntry>;

export interface BatchSummary {
  readonly total: number;
  readonly validCount: number;
  readonly errorCount: number;
  readonly completed100Count: number;
  readonly warningCount: number;
  readonly avgScoreAll: number | null;
}

export interface FilterCounts {
  readonly all: number;
  readonly completed100: number;
  readonly warnings: number;
  readonly errors: number;
}

export interface BatchExportLabels {
  readonly colLabel: string;
  readonly colFirstName: string;
  readonly colLastName: string;
  readonly colGroup: string;
  readonly colIntegrity: string;
  readonly colTotalStars: string;
  readonly colM1: string;
  readonly colM2: string;
  readonly colM3: string;
  readonly colM4: string;
  readonly colM5: string;
  readonly colN15: string;
  readonly colN19: string;
  readonly colN23: string;
  readonly colN28: string;
  readonly colAttempts: string;
  readonly colDuration: string;
  readonly colSqlCommands: string;
  readonly colExternalPastePct: string;
  readonly colAlerts: string;
  readonly colScore: string;
  readonly colNotes: string;
  readonly integrityOk: string;
  readonly integrityAltered: string;
  readonly errorValue: string;
  readonly formatWarning?: (warning: SubmissionWarning) => string;
  readonly formatError?: (sub: GradedSubmissionError) => string;
}

/** Combines single-submission and cross-batch warnings for a graded entry. */
export function allWarnings(sub: GradedSubmission): readonly SubmissionWarning[] {
  return [...sub.localWarnings, ...sub.batchWarnings];
}

/** Formats elapsed seconds as a compact human-readable duration (`45s`, `3m 12s`, `1h 05m`). */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const rounded = Math.round(seconds);
  if (rounded < 60) return `${rounded}s`;
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (mins < 60) return `${mins}m ${String(secs).padStart(2, "0")}s`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hours}h ${String(remMins).padStart(2, "0")}m`;
}
