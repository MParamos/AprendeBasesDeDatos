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
import { mountFooter } from "./ui/footer";
import { mountHelpModal } from "./ui/helpModal";
import { escapeHtml } from "./ui/html";
import { mountLevelCelebrationModal } from "./ui/levelCelebrationModal";
import { mountLevelTransitionOverlay } from "./ui/levelTransitionOverlay";
import { mountMarioPathMap } from "./ui/marioPathMap";
import { mountSessionModal } from "./ui/sessionModal";
import {
  createInitialSqlWorkspaceState,
  renderSqlWorkspace,
  type SqlWorkspaceState,
} from "./ui/sqlWorkspace";
import { mountTopBar } from "./ui/topBar";
import {
  createInitialWorld1State,
  renderWorld1Screen,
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
  const footerEl = document.getElementById("appFooter")!;
  const mainStageEl = document.getElementById("mainStage")!;
  const worldMapBarEl = document.getElementById("worldMapBar")!;
  const marioMapStripEl = document.getElementById("marioMapStrip")!;
  const levelWorkspaceEl = document.getElementById("levelWorkspace")!;
  const modalsRootEl = document.getElementById("modalsRoot")!;

  const i18n = new I18nStore();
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

  const resetWorld1StateFor = (levelId: World1LevelId, nonce: string) => {
    activeWorld1State = createInitialWorld1State(levelId);
    activeWorld1Key = `${levelId}:${nonce}`;
  };

  const resetSqlStateToken = (levelId: LevelId) => {
    activeSqlState = null;
    activeSqlKey = `${levelId}:${++sqlNonceCounter}`;
    openingSqlKey = "";
  };

  const helpModal = mountHelpModal(modalsRootEl, i18n);
  const levelTransition = mountLevelTransitionOverlay(modalsRootEl, i18n, {
    isAudioMuted: () => session.getSnapshot().audioMuted,
  });
  let marioMap: ReturnType<typeof mountMarioPathMap>;

  const navigateToLevel = (targetLevelId: LevelId, mode: AttemptMode) => {
    const fromLevelId = session.getSnapshot().currentLevelId;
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

  const handleSaveZip = async () => {
    try {
      const built = await session.exportSaveArchive(i18n.t("zip_filename_prefix"));
      triggerZipDownload(built.filename, built.zipBytes);
      topBar.showToast("toast_save_success", { filename: built.filename });
    } catch {
      topBar.showToast("toast_save_error");
    }
  };

  const topBar = mountTopBar(headerEl, i18n, {
    onToggleMute: () => {
      const muted = session.toggleAudioMuted();
      topBar.showToast(muted ? "toast_audio_muted" : "toast_audio_unmuted");
    },
    onOpenMap: () => marioMap.openFullMap(),
    onOpenHelp: () => helpModal.openHelp(),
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
      // Keep active World 1 state intact (guide already done) so the student can revise selections.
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
    topBar.setTotalStars(session.getTotalEarnedStars());
    topBar.setAudioMuted(snapshot.audioMuted);
    topBar.setSessionActive(snapshot.student !== null);
    worldMapBar.render(snapshot);
    marioMap.render(snapshot);

    if (isWorld1LevelId(snapshot.currentLevelId)) {
      if (!activeWorld1State || !activeWorld1Key.startsWith(`${snapshot.currentLevelId}:`)) {
        resetWorld1StateFor(snapshot.currentLevelId, "init");
      }
      renderWorld1Screen(levelWorkspaceEl, snapshot, activeWorld1State!, i18n, {
        onRerender: () => renderAll(session.getSnapshot()),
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
              activeSqlState = createInitialSqlWorkspaceState(
                def,
                dbSession,
                snapshot.activeAttemptMode,
                session.getDraftSql(levelId),
              );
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
        onDraftChange: (id, draft) => session.setDraftSql(id, draft),
        onBranchResetRequested: (id) => session.propagateBranchReset(id),
        onRerender: () => renderAll(session.getSnapshot()),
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

  session.subscribe(renderAll);
  i18n.subscribe((lang) => {
    session.setLanguage(lang);
    renderAll(session.getSnapshot());
  });

  mountSessionModal(mainStageEl, i18n, (result) => {
    activeSqlState = null;
    activeSqlKey = "";
    openingSqlKey = "";
    pendingUnlockAnimationLevelId = null;
    levelTransition.close();
    if (result.mode === "new") {
      session.startNewSession(result.student);
    } else {
      session.resumeFromParsedZip(result.saved);
    }
  });

  i18n.applyToDocument(false);
  renderAll(session.getSnapshot());
}

bootstrap();
