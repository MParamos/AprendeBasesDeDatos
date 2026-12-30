/**
 * Pure domain types shared across the session state, persistence codec,
 * evaluation engine, and UI layers.
 *
 * Strictly contains no runtime DOM, browser storage, or UI dependencies.
 */

export type {
  LevelId,
  LevelKind,
  PersistenceMode,
  SupportedLang,
  WorldId,
} from "../../../shared/curriculumManifest";

import type { LevelId, SupportedLang, WorldId } from "../../../shared/curriculumManifest";

export interface StudentProfile {
  readonly firstName: string;
  readonly lastName: string;
  readonly group: string;
}

export interface SessionPinAuth {
  readonly pinSalt: string;
  readonly pinHash: string;
}

export type AttemptMode = "initial" | "improve" | "branch_reset";

export interface SqlPasteMeta {
  readonly isExternal: boolean;
  readonly pastedChars: number;
}

export interface SqlLogEntry {
  readonly ts: string;
  readonly sql: string;
  readonly ok: boolean;
  readonly rowsAffected: number;
  readonly errorCode?: string;
  readonly pasteMeta?: SqlPasteMeta;
}

export interface LevelAttemptRecord {
  readonly attemptNumber: number;
  readonly mode: AttemptMode;
  readonly startedAtIso: string;
  readonly finishedAtIso: string;
  readonly durationSeconds: number;
  readonly stars: 0 | 1 | 2 | 3;
  readonly completedMissions: readonly string[];
  readonly bonusCompleted: boolean;
  readonly milestonesState: Readonly<Record<string, boolean>>;
  readonly hintsUsed: number;
  readonly revealedSolution: boolean;
  readonly criticalErrors: readonly string[];
  readonly sqlEntries: readonly SqlLogEntry[];
  readonly customDataSample?: readonly string[];
  readonly finalSnapshotHash?: string;
}

export interface LevelProgressState {
  readonly levelId: LevelId;
  readonly unlocked: boolean;
  readonly bestStars: 0 | 1 | 2 | 3;
  readonly attempts: readonly LevelAttemptRecord[];
}

export interface ResumedSessionSpan {
  readonly resumedAtIso: string;
  readonly savedAtIso: string;
}

export interface SessionTelemetry {
  readonly totalSqlCommands: number;
  readonly externalPasteEvents: number;
  readonly externalPasteChars: number;
  readonly internalPasteEvents: number;
  readonly totalTypedSqlChars: number;
}

export interface WorldChainRef {
  readonly activeLevelId: LevelId | null;
  readonly snapshotRefs: readonly string[];
}

export interface SavedDbStateJson {
  readonly formatVersion: 1;
  readonly app: "Aprende Bases de Datos";
  readonly lang: SupportedLang;
  readonly student: StudentProfile;
  readonly pinAuth?: SessionPinAuth;
  readonly sessionStartedAtIso: string;
  readonly savedAtIso: string;
  readonly resumedSessions: readonly ResumedSessionSpan[];
  readonly currentWorldId: WorldId;
  readonly currentLevelId: LevelId;
  readonly selectedWorlds?: readonly WorldId[];
  readonly worldChains: Readonly<Record<WorldId, WorldChainRef>>;
  readonly levels: Readonly<Record<LevelId, LevelProgressState>>;
  readonly telemetry: SessionTelemetry;
  readonly integritySha256: string;
}

export interface ParsedSaveZip {
  readonly state: SavedDbStateJson;
  readonly sqlLogText: string;
  readonly snapshotsByName: Readonly<Record<string, Uint8Array>>;
  readonly embeddedReportText: string | null;
  readonly integrityValid: boolean;
  readonly zipSha256: string;
}

export interface SessionProgressSnapshot {
  readonly student: StudentProfile | null;
  readonly pinAuth: SessionPinAuth | null;
  readonly lang: SupportedLang;
  readonly sessionStartedAtIso: string | null;
  readonly resumedSessions: readonly ResumedSessionSpan[];
  readonly currentWorldId: WorldId;
  readonly currentLevelId: LevelId;
  readonly selectedMapWorldId: WorldId;
  readonly selectedWorlds: readonly WorldId[];
  readonly activeAttemptMode: AttemptMode;
  readonly levels: Readonly<Record<LevelId, LevelProgressState>>;
  readonly telemetry: SessionTelemetry;
  readonly hasUnsavedChanges: boolean;
  readonly audioMuted: boolean;
}

export interface CelebrationChecklistItem {
  readonly labelKey: string;
  readonly passed: boolean;
}

export interface BlindConceptResultSummary {
  readonly failedCount: number;
  readonly totalEvaluated: number;
}

export interface CelebrationSummary {
  readonly levelId: LevelId;
  readonly stars: 0 | 1 | 2 | 3;
  readonly previousBestStars: 0 | 1 | 2 | 3;
  readonly attemptNumber: number;
  readonly isNewRecord: boolean;
  readonly checklist: readonly CelebrationChecklistItem[];
  readonly tipKey: string | null;
  readonly nextLevelId: LevelId | null;
  readonly nextWorldId: WorldId | null;
  readonly justUnlockedLevelId: LevelId | null;
  readonly blindConceptResult?: BlindConceptResultSummary;
}
