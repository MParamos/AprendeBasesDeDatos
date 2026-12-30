/**
 * Application bootstrap for Aprende Bases de Datos.
 *
 * Mounts the header, persistent 5-world bar, Super Mario serpentine map,
 * interactive World 1 infographic levels (`N01`–`N07`), full SQLite WASM
 * workshop (`N08`–`N28`), footer, session modal, SQL quick help modal,
 * and sequential star celebration modal.
 */

import type { LevelId } from "../../shared/curriculumManifest";
import type { AttemptMode, SessionProgressSnapshot } from "./domain/types";
import { I18nStore } from "./i18n/i18nStore";
import { getSqlLevel, isSqlLevelId } from "./levels/sqlLevelsRegistry";
import { isWorld1LevelId } from "./levels/world1";
import type { World1LevelId } from "./levels/world1/types";
import { GameSessionController } from "./session/gameSessionController";
import {
  clearLocalRecoveryVault,
  deriveRecoveryKey,
  saveLocalRecoveryVault,
  uint8ArrayToBase64,
  type LocalRecoveryPayload,
  type RecoveryVaultSessionKey,
  type SerializedSqlInProgress,
} from "./session/localRecoveryVault";
import { mountFooter } from "./ui/footer";
import { escapeHtml } from "./ui/html";
import { mountIdleLockModal } from "./ui/idleLockModal";
import { mountIntegrityNoticeGuard } from "./ui/integrityNoticeGuard";
import { mountLevelCelebrationModal } from "./ui/levelCelebrationModal";
import { mountLevelTransitionOverlay } from "./ui/levelTransitionOverlay";
import { mountMarioPathMap } from "./ui/marioPathMap";
import { mountMultiTabGuard } from "./ui/multiTabGuard";
import { mountOnboardingModal } from "./ui/onboardingModal";
import { mountSessionModal } from "./ui/sessionModal";
import {
  createInitialSqlWorkspaceState,
  renderSqlWorkspace,
  restoreSqlWorkspaceFromRecovery,
  serializeSqlWorkspaceState,
  type SqlWorkspaceState,
} from "./ui/sqlWorkspace";
import { mountTopBar } from "./ui/topBar";
import {
  createInitialWorld1State,
  deserializeWorld1State,
  renderWorld1Screen,
  resetWorld1AnswersForRetry,
  serializeWorld1State,
  type World1ScreenState,
} from "./ui/world1Screen";
import { mountWorldMapBar } from "./ui/worldMapBar";

function triggerZipDownload(filename: string, zipBytes: Uint8Array): void {
  const safeCopy = new Uint8Array(zipBytes);
  const blob = new Blob([safeCopy], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bootstrap(): void {
  const headerEl = document.getElementById("appHeader")!;
  const integrityBannerEl = document.getElementById("integrityNoticeBanner")!;
  const footerEl = document.getElementById("appFooter")!;
  const mainStageEl = document.getElementById("mainStage")!;
  const worldMapBarEl = document.getElementById("worldMapBar")!;
  const marioMapStripEl = document.getElementById("marioMapStrip")!;
  const levelWorkspaceEl = document.getElementById("levelWorkspace")!;
  const modalsRootEl = document.getElementById("modalsRoot")!;
  const stageLayoutEl = document.getElementById("stageLayout")!;

  const i18n = new I18nStore();
  mountIntegrityNoticeGuard(integrityBannerEl, i18n);
  const multiTabGuard = mountMultiTabGuard(stageLayoutEl, i18n);
  const session = new GameSessionController(i18n.getLang());
  session.attachBeforeUnloadGuard();

  // Keep transient in-memory UI state per active World 1 / SQL level across language switches.
  let activeWorld1State: World1ScreenState | null = null;
  let activeWorld1Key = "";
  let activeSqlState: SqlWorkspaceState | null = null;
  let activeSqlKey = "";
  let openingSqlKey = "";
  let sqlNonceCounter = 0;
  let pendingUnlockAnimationLevelId: LevelId | null = null;
  let activeVaultKey: RecoveryVaultSessionKey | null = null;
  let vaultSaveTimer: number | null = null;
  let pendingRecoveredSql: SerializedSqlInProgress | null = null;

  const buildRecoveryPayloadNow = (): LocalRecoveryPayload | null => {
    const snap = session.getSnapshot();
    if (!snap.student || !snap.pinAuth || !snap.sessionStartedAtIso) return null;
    const rawSnapshots = session.getSnapshotManager().exportAllSnapshots();
    const snapshotsBase64: Record<string, string> = {};
    for (const [name, bytes] of Object.entries(rawSnapshots)) {
      snapshotsBase64[name] = uint8ArrayToBase64(bytes);
    }
    return {
      version: 1,
      savedAtIso: new Date().toISOString(),
      session: {
        student: snap.student,
        pinAuth: snap.pinAuth,
        lang: snap.lang,
        sessionStartedAtIso: snap.sessionStartedAtIso,
        resumedSessions: snap.resumedSessions,
        currentWorldId: snap.currentWorldId,
        currentLevelId: snap.currentLevelId,
        selectedMapWorldId: snap.selectedMapWorldId,
        selectedWorlds: snap.selectedWorlds,
        activeAttemptMode: snap.activeAttemptMode,
        levels: snap.levels,
        telemetry: snap.telemetry,
        audioMuted: snap.audioMuted,
      },
      snapshotsBase64,
      draftSqlByLevel: session.exportAllDraftSql(),
      activeWorld1:
        activeWorld1State && activeWorld1State.levelId === snap.currentLevelId
          ? serializeWorld1State(activeWorld1State)
          : null,
      activeSql:
        activeSqlState && activeSqlState.levelId === snap.currentLevelId
          ? serializeSqlWorkspaceState(activeSqlState)
          : null,
    };
  };

  const flushVaultSaveNow = async (): Promise<void> => {
    if (vaultSaveTimer !== null) {
      window.clearTimeout(vaultSaveTimer);
      vaultSaveTimer = null;
    }
    if (!activeVaultKey) return;
    const payload = buildRecoveryPayloadNow();
    if (!payload) return;
    await saveLocalRecoveryVault(payload, activeVaultKey);
  };

  const scheduleVaultSave = () => {
    if (!activeVaultKey) return;
    if (vaultSaveTimer !== null) {
      window.clearTimeout(vaultSaveTimer);
    }
    vaultSaveTimer = window.setTimeout(() => {
      vaultSaveTimer = null;
      void flushVaultSaveNow();
    }, 150);
  };

  window.addEventListener("pagehide", () => {
    void flushVaultSaveNow();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      void flushVaultSaveNow();
    }
  });

  const resetWorld1StateFor = (levelId: World1LevelId, nonce: string) => {
    activeWorld1State = createInitialWorld1State(levelId);
    activeWorld1Key = `${levelId}:${nonce}`;
  };

  const resetSqlStateToken = (levelId: LevelId) => {
    activeSqlState = null;
    activeSqlKey = `${levelId}:${++sqlNonceCounter}`;
    openingSqlKey = "";
  };

  const handleSaveZip = async (): Promise<boolean> => {
    try {
      const built = await session.exportSaveArchive(i18n.t("zip_filename_prefix"));
      triggerZipDownload(built.filename, built.zipBytes);
      topBar.showToast("toast_save_success", { filename: built.filename });
      void flushVaultSaveNow();
      return true;
    } catch {
      topBar.showToast("toast_save_error");
      return false;
    }
  };

  const levelTransition = mountLevelTransitionOverlay(modalsRootEl, i18n, {
    isAudioMuted: () => session.getSnapshot().audioMuted,
    onSaveZip: handleSaveZip,
  });
  let marioMap: ReturnType<typeof mountMarioPathMap>;

  const navigateToLevel = (targetLevelId: LevelId, mode: AttemptMode) => {
    const fromLevelId = session.getSnapshot().currentLevelId;
    pendingRecoveredSql = null;
    if (isWorld1LevelId(targetLevelId)) {
      resetWorld1StateFor(targetLevelId, `${mode}-${Date.now()}`);
    } else if (isSqlLevelId(targetLevelId)) {
      resetSqlStateToken(targetLevelId);
    }
    session.selectLevel(targetLevelId, mode);
    if (fromLevelId !== targetLevelId) {
      const unlockingPadlock = pendingUnlockAnimationLevelId === targetLevelId;
      if (unlockingPadlock) {
        pendingUnlockAnimationLevelId = null;
      }
      levelTransition.play({ fromLevelId, toLevelId: targetLevelId, unlockingPadlock });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const topBar = mountTopBar(headerEl, i18n, {
    onToggleMute: () => {
      const muted = session.toggleAudioMuted();
      topBar.showToast(muted ? "toast_audio_muted" : "toast_audio_unmuted");
    },
    onOpenMap: () => marioMap.openFullMap(),
    onSaveZip: () => {
      void handleSaveZip();
    },
  });

  const celebrationModal = mountLevelCelebrationModal(modalsRootEl, i18n, {
    isAudioMuted: () => session.getSnapshot().audioMuted,
    onNext: (nextLevelId) => {
      const nextState = session.getSnapshot().levels[nextLevelId];
      navigateToLevel(nextLevelId, nextState.bestStars >= 1 ? "improve" : "initial");
    },
    onReplay: (levelId) => {
      if (isWorld1LevelId(levelId)) {
        resetWorld1StateFor(levelId, `replay-${Date.now()}`);
      } else if (isSqlLevelId(levelId)) {
        resetSqlStateToken(levelId);
      }
      session.selectLevel(levelId, "improve");
    },
    onRetryFailed: () => {
      if (activeWorld1State) {
        resetWorld1AnswersForRetry(activeWorld1State);
        renderAll(session.getSnapshot());
      }
    },
    onSaveZip: () => {
      void handleSaveZip();
    },
  });

  const worldMapBar = mountWorldMapBar(worldMapBarEl, i18n, (worldId) => {
    session.selectMapWorld(worldId);
  });

  marioMap = mountMarioPathMap(marioMapStripEl, modalsRootEl, i18n, {
    onSelectLevel: (levelId, mode) => {
      navigateToLevel(levelId, mode);
    },
  });

  mountFooter(footerEl, i18n);

  const renderAll = (snapshot: SessionProgressSnapshot) => {
    topBar.setStudent(snapshot.student);
    topBar.setTotalStars(session.getTotalEarnedStars(), session.getMaxPossibleStars());
    topBar.setAudioMuted(snapshot.audioMuted);
    topBar.setSessionActive(snapshot.student !== null);
    worldMapBar.render(snapshot);
    marioMap.render(snapshot);

    if (isWorld1LevelId(snapshot.currentLevelId)) {
      if (!activeWorld1State || !activeWorld1Key.startsWith(`${snapshot.currentLevelId}:`)) {
        resetWorld1StateFor(snapshot.currentLevelId, "init");
      }
      renderWorld1Screen(levelWorkspaceEl, snapshot, activeWorld1State!, i18n, {
        onRerender: () => {
          renderAll(session.getSnapshot());
          void flushVaultSaveNow();
        },
        onComplete: (payload) => {
          const summary = session.recordAttempt(snapshot.currentLevelId, payload.stars, undefined, {
            hintsUsed: payload.hintsUsed,
            revealedSolution: payload.revealedSolution,
            bonusCompleted: payload.bonusCompleted,
            completedMissions: payload.completedMissions,
            durationSeconds: payload.durationSeconds,
            blindConceptResult: {
              failedCount: payload.failedCount,
              totalEvaluated: payload.totalEvaluated,
            },
          });
          if (summary.justUnlockedLevelId) {
            pendingUnlockAnimationLevelId = summary.justUnlockedLevelId;
            marioMap.highlightUnlockedNode(summary.justUnlockedLevelId);
          }
          celebrationModal.open(summary);
        },
      });
      return;
    }

    if (isSqlLevelId(snapshot.currentLevelId)) {
      const levelId = snapshot.currentLevelId;
      const desiredKey = activeSqlKey.startsWith(`${levelId}:`)
        ? activeSqlKey
        : `${levelId}:${++sqlNonceCounter}`;
      activeSqlKey = desiredKey;

      const snapshotManager = session.getSnapshotManager();
      const ready =
        activeSqlState !== null &&
        activeSqlState.levelId === levelId &&
        snapshotManager.getActiveLevelId() === levelId &&
        snapshotManager.getActiveSession() !== null;

      if (!ready) {
        levelWorkspaceEl.innerHTML = `<div class="live-tables-empty">${escapeHtml(i18n.t("sql_loading_engine"))}</div>`;
        if (openingSqlKey !== desiredKey) {
          openingSqlKey = desiredKey;
          const def = getSqlLevel(levelId);
          void snapshotManager
            .openLevel(levelId, snapshot.activeAttemptMode, def.seedFn)
            .then((dbSession) => {
              if (!dbSession || activeSqlKey !== desiredKey) return;
              const recovered =
                pendingRecoveredSql && pendingRecoveredSql.levelId === levelId
                  ? pendingRecoveredSql
                  : null;
              if (recovered) {
                pendingRecoveredSql = null;
                activeSqlState = restoreSqlWorkspaceFromRecovery(
                  def,
                  dbSession,
                  session.getSnapshot(),
                  snapshotManager,
                  recovered,
                  i18n,
                );
              } else {
                activeSqlState = createInitialSqlWorkspaceState(
                  def,
                  dbSession,
                  snapshot.activeAttemptMode,
                  session.getDraftSql(levelId),
                );
              }
              renderAll(session.getSnapshot());
            })
            .catch(() => {
              if (activeSqlKey === desiredKey) {
                openingSqlKey = "";
              }
            });
        }
        return;
      }

      renderSqlWorkspace(levelWorkspaceEl, snapshot, snapshotManager, activeSqlState!, i18n, {
        onDraftChange: (id, draft) => {
          session.setDraftSql(id, draft);
          scheduleVaultSave();
        },
        onBranchResetRequested: (id) => session.propagateBranchReset(id),
        onRerender: () => {
          renderAll(session.getSnapshot());
          void flushVaultSaveNow();
        },
        onComplete: (payload) => {
          snapshotManager.completeLevel(payload.levelId, payload.mode);
          session.recordSqlTelemetry(payload.telemetryDelta);
          const summary = session.recordAttempt(payload.levelId, payload.stars, payload.mode, {
            durationSeconds: payload.durationSeconds,
            completedMissions: payload.completedMissions,
            bonusCompleted: payload.bonusCompleted,
            milestonesState: payload.milestonesState,
            hintsUsed: payload.hintsUsed,
            revealedSolution: payload.revealedSolution,
            criticalErrors: payload.criticalErrors,
            sqlEntries: payload.sqlEntries,
            customDataSample: payload.customDataSample,
          });
          if (summary.justUnlockedLevelId) {
            pendingUnlockAnimationLevelId = summary.justUnlockedLevelId;
            marioMap.highlightUnlockedNode(summary.justUnlockedLevelId);
          }
          celebrationModal.open(summary);
        },
      });
      return;
    }

    levelWorkspaceEl.innerHTML = `<div class="live-tables-empty">${escapeHtml(snapshot.currentLevelId)}</div>`;
  };

  session.subscribe((snap) => {
    renderAll(snap);
    void flushVaultSaveNow();
  });
  i18n.subscribe((lang) => {
    multiTabGuard.render();
    session.setLanguage(lang);
    renderAll(session.getSnapshot());
  });

  let sessionModal!: ReturnType<typeof mountSessionModal>;

  const idleLockModal = mountIdleLockModal(modalsRootEl, stageLayoutEl, i18n, {
    canLock: () => Boolean(session.getSnapshot().student && session.getSnapshot().pinAuth),
    onBeforeLock: () => {
      void flushVaultSaveNow();
    },
    onVerifyPin: (rawPin) => session.verifyPin(rawPin),
    onDiscardAndReset: async () => {
      if (vaultSaveTimer !== null) {
        window.clearTimeout(vaultSaveTimer);
        vaultSaveTimer = null;
      }
      activeVaultKey = null;
      activeWorld1State = null;
      activeWorld1Key = "";
      activeSqlState = null;
      activeSqlKey = "";
      openingSqlKey = "";
      pendingRecoveredSql = null;
      pendingUnlockAnimationLevelId = null;
      levelTransition.close();
      celebrationModal.close();
      await clearLocalRecoveryVault();
      session.resetToEmpty();
      sessionModal.open();
    },
  });

  const onboardingModal = mountOnboardingModal(mainStageEl, i18n, (result) => {
    activeVaultKey = result.vaultKey;
    pendingRecoveredSql = null;
    session.startNewSession(result.student, result.selectedWorlds, result.pinAuth);
    idleLockModal.resetTimer();
  });

  sessionModal = mountSessionModal(mainStageEl, i18n, (result) => {
    activeSqlState = null;
    activeSqlKey = "";
    openingSqlKey = "";
    activeWorld1State = null;
    activeWorld1Key = "";
    pendingRecoveredSql = null;
    pendingUnlockAnimationLevelId = null;
    levelTransition.close();
    if (result.mode === "new") {
      onboardingModal.open(result.student);
      return;
    }
    onboardingModal.close();
    if (result.mode === "resume") {
      activeVaultKey = null;
      session.resumeFromParsedZip(result.saved);
      idleLockModal.resetTimer();
      void (async () => {
        if (result.saved.state.pinAuth && result.pin) {
          activeVaultKey = await deriveRecoveryKey(result.saved.state.student, result.pin);
          void flushVaultSaveNow();
        } else {
          await clearLocalRecoveryVault();
        }
      })();
      return;
    }
    // mode === "recover"
    activeVaultKey = result.vaultKey;
    if (result.payload.activeWorld1) {
      const restoredW1 = deserializeWorld1State(result.payload.activeWorld1);
      if (restoredW1 && restoredW1.levelId === result.payload.session.currentLevelId) {
        activeWorld1State = restoredW1;
        activeWorld1Key = `${restoredW1.levelId}:recover-${Date.now()}`;
      }
    }
    if (result.payload.activeSql) {
      pendingRecoveredSql = result.payload.activeSql;
    }
    if (i18n.getLang() !== result.payload.session.lang) {
      i18n.setLang(result.payload.session.lang, true);
    }
    session.restoreFromLocalRecovery(result.payload);
    idleLockModal.resetTimer();
  });

  i18n.applyToDocument(false);
  renderAll(session.getSnapshot());
}

bootstrap();
