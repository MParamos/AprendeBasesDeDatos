/**
 * Pure in-memory session state controller.
 *
 * Maintains unlocked levels, best star scores, append-only attempt histories,
 * resumed session spans, telemetry, SQLite snapshots (via `SnapshotManager`),
 * audio mute preference, and dirty-state `beforeunload` protection — strictly
 * in browser RAM with zero persistence APIs.
 */

import {
  ALL_WORLD_IDS,
  LEVELS,
  WORLDS,
  getLevelById,
  getLevelsForWorld,
  getMaxStarsForWorlds,
  getNextLevelIdInSelection,
  getSelectedLevels,
  normalizeSelectedWorlds,
  type LevelId,
  type SupportedLang,
  type WorldId,
} from "../../../shared/curriculumManifest";
import { verifySessionPin } from "../domain/sessionPin";
import { buildSaveZip, type BuiltSaveZip } from "../domain/zipArchiveCodec";
import type {
  AttemptMode,
  BlindConceptResultSummary,
  CelebrationSummary,
  LevelAttemptRecord,
  LevelProgressState,
  ParsedSaveZip,
  SessionPinAuth,
  SessionProgressSnapshot,
  SessionTelemetry,
  StudentProfile,
  WorldChainRef,
} from "../domain/types";
import { SnapshotManager } from "../engine/snapshotManager";
import { base64ToUint8Array, type LocalRecoveryPayload } from "./localRecoveryVault";

export type SessionListener = (snapshot: SessionProgressSnapshot) => void;

function createEmptyTelemetry(): SessionTelemetry {
  return {
    totalSqlCommands: 0,
    externalPasteEvents: 0,
    externalPasteChars: 0,
    internalPasteEvents: 0,
    totalTypedSqlChars: 0,
  };
}

function createInitialLevelsState(
  firstUnlockedLevelId: LevelId = "N01",
): Record<LevelId, LevelProgressState> {
  const map = {} as Record<LevelId, LevelProgressState>;
  for (const level of LEVELS) {
    map[level.id] = {
      levelId: level.id,
      unlocked: level.id === firstUnlockedLevelId,
      bestStars: 0,
      attempts: [],
    };
  }
  return map;
}

export class GameSessionController {
  private snapshot: SessionProgressSnapshot;
  private readonly snapshotManager = new SnapshotManager();
  private readonly draftSqlByLevel = new Map<LevelId, string>();
  private readonly listeners = new Set<SessionListener>();
  private beforeUnloadHandler: ((event: BeforeUnloadEvent) => void) | null = null;

  constructor(initialLang: SupportedLang) {
    this.snapshot = {
      student: null,
      pinAuth: null,
      lang: initialLang,
      sessionStartedAtIso: null,
      resumedSessions: [],
      currentWorldId: "M1",
      currentLevelId: "N01",
      selectedMapWorldId: "M1",
      selectedWorlds: [...ALL_WORLD_IDS],
      activeAttemptMode: "initial",
      levels: createInitialLevelsState(),
      telemetry: createEmptyTelemetry(),
      hasUnsavedChanges: false,
      audioMuted: false,
    };
  }

  getSnapshot(): SessionProgressSnapshot {
    return this.snapshot;
  }

  getSnapshotManager(): SnapshotManager {
    return this.snapshotManager;
  }

  getDraftSql(levelId: LevelId): string {
    return this.draftSqlByLevel.get(levelId) ?? "";
  }

  setDraftSql(levelId: LevelId, draft: string): void {
    this.draftSqlByLevel.set(levelId, draft);
  }

  exportAllDraftSql(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [levelId, draft] of this.draftSqlByLevel.entries()) {
      out[levelId] = draft;
    }
    return out;
  }

  verifyPin(rawPin: string): boolean {
    if (!this.snapshot.student || !this.snapshot.pinAuth) return false;
    return verifySessionPin(this.snapshot.student, rawPin, this.snapshot.pinAuth);
  }

  /**
   * Accumulates SQL command and paste-audit telemetry into session RAM totals.
   */
  recordSqlTelemetry(delta: Partial<SessionTelemetry>): void {
    const cur = this.snapshot.telemetry;
    this.snapshot = {
      ...this.snapshot,
      telemetry: {
        totalSqlCommands: cur.totalSqlCommands + (delta.totalSqlCommands ?? 0),
        externalPasteEvents: cur.externalPasteEvents + (delta.externalPasteEvents ?? 0),
        externalPasteChars: cur.externalPasteChars + (delta.externalPasteChars ?? 0),
        internalPasteEvents: cur.internalPasteEvents + (delta.internalPasteEvents ?? 0),
        totalTypedSqlChars: cur.totalTypedSqlChars + (delta.totalTypedSqlChars ?? 0),
      },
      hasUnsavedChanges: true,
    };
  }

  /**
   * Explicitly switches the active level to `branch_reset` mode so completing
   * it updates the chain snapshot and resets downstream levels in the same World.
   */
  propagateBranchReset(levelId: LevelId): void {
    if (this.snapshot.currentLevelId !== levelId) return;
    this.snapshot = {
      ...this.snapshot,
      activeAttemptMode: "branch_reset",
    };
    this.emit();
  }

  getTotalEarnedStars(): number {
    return getSelectedLevels(this.snapshot.selectedWorlds).reduce(
      (sum, entry) => sum + this.snapshot.levels[entry.id].bestStars,
      0,
    );
  }

  getMaxPossibleStars(): number {
    return getMaxStarsForWorlds(this.snapshot.selectedWorlds);
  }

  subscribe(listener: SessionListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of [...this.listeners]) {
      listener(this.snapshot);
    }
  }

  attachBeforeUnloadGuard(): void {
    if (typeof window === "undefined" || this.beforeUnloadHandler) return;
    this.beforeUnloadHandler = (event) => {
      if (this.snapshot.student) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", this.beforeUnloadHandler);
  }

  startNewSession(
    student: StudentProfile,
    selectedWorlds?: readonly WorldId[],
    pinAuth?: SessionPinAuth | null,
  ): void {
    const chosen = normalizeSelectedWorlds(selectedWorlds);
    const firstWorldId = chosen[0]!;
    const firstLevelId = getLevelsForWorld(firstWorldId)[0]!.id;
    this.snapshotManager.importAllSnapshots({});
    this.draftSqlByLevel.clear();
    this.snapshot = {
      student,
      pinAuth: pinAuth ?? null,
      lang: this.snapshot.lang,
      sessionStartedAtIso: new Date().toISOString(),
      resumedSessions: [],
      currentWorldId: firstWorldId,
      currentLevelId: firstLevelId,
      selectedMapWorldId: firstWorldId,
      selectedWorlds: chosen,
      activeAttemptMode: "initial",
      levels: createInitialLevelsState(firstLevelId),
      telemetry: createEmptyTelemetry(),
      hasUnsavedChanges: false,
      audioMuted: this.snapshot.audioMuted,
    };
    this.emit();
  }

  /**
   * Restores a verified save archive into memory, preserving all historical
   * attempts, stars, selected worlds, SQLite snapshots, and appending a resumed-session span.
   */
  resumeFromParsedZip(parsed: ParsedSaveZip): void {
    const { state } = parsed;
    const chosen = normalizeSelectedWorlds(state.selectedWorlds);
    const chosenSet = new Set<WorldId>(chosen);
    const fallbackWorldId = chosen[0]!;
    const fallbackLevelId = getLevelsForWorld(fallbackWorldId)[0]!.id;

    const effectiveLevelId = chosenSet.has(getLevelById(state.currentLevelId).worldId)
      ? state.currentLevelId
      : fallbackLevelId;
    const effectiveWorldId = getLevelById(effectiveLevelId).worldId;

    const restoredLevels: Record<LevelId, LevelProgressState> = { ...state.levels };
    if (!restoredLevels[fallbackLevelId].unlocked) {
      restoredLevels[fallbackLevelId] = {
        ...restoredLevels[fallbackLevelId],
        unlocked: true,
      };
    }

    this.snapshotManager.importAllSnapshots(parsed.snapshotsByName);
    this.draftSqlByLevel.clear();
    const resumedAtIso = new Date().toISOString();
    const levelState = restoredLevels[effectiveLevelId];
    const mode: AttemptMode = levelState.bestStars >= 1 ? "improve" : "initial";

    this.snapshot = {
      student: state.student,
      pinAuth: state.pinAuth ?? null,
      lang: state.lang,
      sessionStartedAtIso: state.sessionStartedAtIso,
      resumedSessions: [
        ...state.resumedSessions,
        { resumedAtIso, savedAtIso: state.savedAtIso },
      ],
      currentWorldId: effectiveWorldId,
      currentLevelId: effectiveLevelId,
      selectedMapWorldId: effectiveWorldId,
      selectedWorlds: chosen,
      activeAttemptMode: mode,
      levels: restoredLevels,
      telemetry: state.telemetry,
      hasUnsavedChanges: false,
      audioMuted: this.snapshot.audioMuted,
    };
    this.emit();
  }

  /**
   * Restores a decrypted temporary classroom recovery vault into memory,
   * preserving SQLite snapshots, drafts, PIN auth, and marking unsaved changes
   * so students remember to download a `.zip`.
   */
  restoreFromLocalRecovery(payload: LocalRecoveryPayload): void {
    const decodedSnapshots: Record<string, Uint8Array> = {};
    for (const [name, b64] of Object.entries(payload.snapshotsBase64)) {
      decodedSnapshots[name] = base64ToUint8Array(b64);
    }
    this.snapshotManager.importAllSnapshots(decodedSnapshots);
    this.draftSqlByLevel.clear();
    for (const [levelId, draft] of Object.entries(payload.draftSqlByLevel)) {
      this.draftSqlByLevel.set(levelId as LevelId, draft);
    }
    const s = payload.session;
    const chosen = normalizeSelectedWorlds(s.selectedWorlds);
    this.snapshot = {
      student: s.student,
      pinAuth: s.pinAuth,
      lang: s.lang,
      sessionStartedAtIso: s.sessionStartedAtIso,
      resumedSessions: [...s.resumedSessions],
      currentWorldId: s.currentWorldId,
      currentLevelId: s.currentLevelId,
      selectedMapWorldId: s.selectedMapWorldId,
      selectedWorlds: chosen,
      activeAttemptMode: s.activeAttemptMode,
      levels: { ...s.levels },
      telemetry: { ...s.telemetry },
      hasUnsavedChanges: true,
      audioMuted: s.audioMuted,
    };
    this.emit();
  }

  /**
   * Clears the active session in RAM and returns to the initial empty state.
   */
  resetToEmpty(): void {
    this.snapshotManager.importAllSnapshots({});
    this.draftSqlByLevel.clear();
    this.snapshot = {
      student: null,
      pinAuth: null,
      lang: this.snapshot.lang,
      sessionStartedAtIso: null,
      resumedSessions: [],
      currentWorldId: "M1",
      currentLevelId: "N01",
      selectedMapWorldId: "M1",
      selectedWorlds: [...ALL_WORLD_IDS],
      activeAttemptMode: "initial",
      levels: createInitialLevelsState(),
      telemetry: createEmptyTelemetry(),
      hasUnsavedChanges: false,
      audioMuted: this.snapshot.audioMuted,
    };
    this.emit();
  }

  /**
   * Builds a SHA-256-signed portable `.zip` save archive and clears the dirty flag.
   */
  async exportSaveArchive(filePrefix = "Aprende_BD"): Promise<BuiltSaveZip> {
    if (!this.snapshot.student || !this.snapshot.sessionStartedAtIso) {
      throw new Error("Cannot export save archive without an active session.");
    }

    const snapshotsByName = this.snapshotManager.exportAllSnapshots();
    const worldChains = {} as Record<WorldId, WorldChainRef>;
    for (const world of WORLDS) {
      const worldLevelSet = new Set<string>(world.levelIds);
      const refs = Object.keys(snapshotsByName)
        .filter((name) => {
          const levelPrefix = name.slice(0, 3);
          return worldLevelSet.has(levelPrefix);
        })
        .sort();
      worldChains[world.id] = {
        activeLevelId: this.snapshot.currentWorldId === world.id ? this.snapshot.currentLevelId : null,
        snapshotRefs: refs,
      };
    }

    const built = await buildSaveZip({
      student: this.snapshot.student,
      ...(this.snapshot.pinAuth ? { pinAuth: this.snapshot.pinAuth } : {}),
      lang: this.snapshot.lang,
      filePrefix,
      sessionStartedAtIso: this.snapshot.sessionStartedAtIso,
      savedAtIso: new Date().toISOString(),
      resumedSessions: this.snapshot.resumedSessions,
      currentWorldId: this.snapshot.currentWorldId,
      currentLevelId: this.snapshot.currentLevelId,
      selectedWorlds: this.snapshot.selectedWorlds,
      worldChains,
      levels: this.snapshot.levels,
      telemetry: this.snapshot.telemetry,
      snapshotsByName,
    });

    this.snapshot = { ...this.snapshot, hasUnsavedChanges: false };
    this.emit();
    return built;
  }

  setLanguage(lang: SupportedLang): void {
    if (this.snapshot.lang === lang) return;
    this.snapshot = { ...this.snapshot, lang };
    this.emit();
  }

  toggleAudioMuted(): boolean {
    const nextMuted = !this.snapshot.audioMuted;
    this.snapshot = { ...this.snapshot, audioMuted: nextMuted };
    this.emit();
    return nextMuted;
  }

  selectMapWorld(worldId: WorldId): void {
    if (!this.snapshot.selectedWorlds.includes(worldId)) return;
    if (this.snapshot.selectedMapWorldId === worldId) return;
    this.snapshot = { ...this.snapshot, selectedMapWorldId: worldId };
    this.emit();
  }

  selectLevel(levelId: LevelId, mode: AttemptMode): void {
    const current = this.snapshot.levels[levelId];
    const level = getLevelById(levelId);
    if (!current.unlocked || !this.snapshot.selectedWorlds.includes(level.worldId)) return;
    this.snapshot = {
      ...this.snapshot,
      currentWorldId: level.worldId,
      currentLevelId: levelId,
      selectedMapWorldId: level.worldId,
      activeAttemptMode: mode,
    };
    this.emit();
  }

  /**
   * Records a completed attempt in append-only history, updates `bestStars`,
   * unlocks the next sequential level when `stars >= 1`, and returns a summary
   * ready for `levelCelebrationModal`.
   */
  recordAttempt(
    levelId: LevelId,
    stars: 0 | 1 | 2 | 3,
    mode?: AttemptMode,
    details?: Partial<
      Pick<
        LevelAttemptRecord,
        | "durationSeconds"
        | "completedMissions"
        | "bonusCompleted"
        | "milestonesState"
        | "hintsUsed"
        | "revealedSolution"
        | "criticalErrors"
        | "sqlEntries"
        | "customDataSample"
      >
    > & { readonly blindConceptResult?: BlindConceptResultSummary },
  ): CelebrationSummary {
    const levelState = this.snapshot.levels[levelId];
    const previousBestStars = levelState.bestStars;
    const attemptNumber = levelState.attempts.length + 1;
    const effectiveMode: AttemptMode =
      mode ?? (previousBestStars >= 1 ? "improve" : this.snapshot.activeAttemptMode);
    const nowIso = new Date().toISOString();

    const hintsUsed = details?.hintsUsed ?? (stars >= 2 ? 0 : 2);
    const revealedSolution = details?.revealedSolution ?? false;
    const bonusCompleted = details?.bonusCompleted ?? stars === 3;
    const criticalErrors = details?.criticalErrors ?? [];

    const newAttempt: LevelAttemptRecord = {
      attemptNumber,
      mode: effectiveMode,
      startedAtIso: nowIso,
      finishedAtIso: nowIso,
      durationSeconds: details?.durationSeconds ?? 0,
      stars,
      completedMissions: details?.completedMissions ?? ["core"],
      bonusCompleted,
      milestonesState: details?.milestonesState ?? {},
      hintsUsed,
      revealedSolution,
      criticalErrors,
      sqlEntries: details?.sqlEntries ?? [],
      ...(details?.customDataSample ? { customDataSample: details.customDataSample } : {}),
    };

    const nextBest = (stars > previousBestStars ? stars : previousBestStars) as 0 | 1 | 2 | 3;
    const nextLevelId = getNextLevelIdInSelection(levelId, this.snapshot.selectedWorlds);
    const wasNextUnlocked = nextLevelId ? this.snapshot.levels[nextLevelId].unlocked : true;
    const updatedLevels: Record<LevelId, LevelProgressState> = {
      ...this.snapshot.levels,
      [levelId]: {
        ...levelState,
        bestStars: nextBest,
        attempts: [...levelState.attempts, newAttempt],
      },
    };

    const justUnlockedLevelId: LevelId | null =
      nextLevelId && stars >= 1 && !wasNextUnlocked ? nextLevelId : null;
    if (justUnlockedLevelId) {
      updatedLevels[justUnlockedLevelId] = {
        ...updatedLevels[justUnlockedLevelId],
        unlocked: true,
      };
    }

    this.snapshot = {
      ...this.snapshot,
      levels: updatedLevels,
      hasUnsavedChanges: true,
    };
    this.emit();

    const nextWorldId = nextLevelId ? getLevelById(nextLevelId).worldId : null;
    const isNewRecord = attemptNumber > 1 && stars > previousBestStars;
    const tipKey =
      stars === 0
        ? null
        : stars === 1
          ? "celebration_tip_for_2"
          : stars === 2
            ? "celebration_tip_for_3"
            : "celebration_tip_perfect";

    return {
      levelId,
      stars,
      previousBestStars,
      attemptNumber,
      isNewRecord,
      checklist: [
        { labelKey: "celebration_check_core", passed: stars >= 1 },
        {
          labelKey: "celebration_check_accuracy",
          passed: hintsUsed <= 1 && !revealedSolution && criticalErrors.length === 0 && stars >= 2,
        },
        {
          labelKey: "celebration_check_bonus",
          passed: bonusCompleted && !revealedSolution && stars === 3,
        },
      ],
      tipKey,
      nextLevelId,
      nextWorldId,
      justUnlockedLevelId,
      ...(details?.blindConceptResult
        ? { blindConceptResult: details.blindConceptResult }
        : {}),
    };
  }
}
