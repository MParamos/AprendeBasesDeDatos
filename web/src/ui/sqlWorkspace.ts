/**
 * Reusable interactive SQL workshop UI for Worlds 2–5 (`N08`–`N28`).
 *
 * Connects the live vendored `sql.js` engine via `SnapshotManager`,
 * audits internal vs. external paste metadata without blocking paste,
 * renders translated errors / critical alerts with inline Undo, live
 * table diffs, transaction status banners, and live mission/milestone checklists.
 */

import { formatWorldLabel, getLevelById, getWorldById } from "../../../shared/curriculumManifest";
import { splitSqlStatements } from "../domain/sqlClauseInspector";
import {
  evaluateChallengeStars,
  evaluateSqlGuidedStars,
} from "../domain/starsEvaluator";
import type { TranslatedSqlError } from "../domain/sqlErrorTranslator";
import type {
  AttemptMode,
  LevelId,
  SessionProgressSnapshot,
  SqlLogEntry,
  SqlPasteMeta,
} from "../domain/types";
import { evaluateMilestones } from "../engine/milestoneEvaluator";
import type { SnapshotManager } from "../engine/snapshotManager";
import type { SqlDatabaseSession } from "../engine/sqlJsRuntime";
import type {
  PedagogicalWarning,
  SqlQueryExecResult,
  TableSnapshotData,
} from "../engine/sqlJsTypes";
import type { I18nStore } from "../i18n/i18nStore";
import { getSqlLevel } from "../levels/sqlLevelsRegistry";
import type { SqlExecutedRecord, SqlLevelDefinition } from "../levels/sqlLevelTypes";
import type {
  SerializedSqlInProgress,
  SerializedSqlReplayCommand,
} from "../session/localRecoveryVault";
import { escapeHtml } from "./html";
import { renderLiveTableViewer } from "./liveTableViewer";
import { renderMilestonePanel } from "./milestonePanel";
import {
  createInitialVisualizerState,
  renderSqlVisualizer,
  type SqlVisualizerState,
} from "./sqlVisualizers";

export interface SqlWorkspaceState {
  readonly levelId: LevelId;
  readonly startedAtMs: number;
  draftSql: string;
  effectiveMode: AttemptMode;
  executedHistory: SqlExecutedRecord[];
  replayUndoGroups: SerializedSqlReplayCommand[][];
  milestonesState: Record<string, boolean>;
  criticalErrors: string[];
  hintsUsed: number;
  revealedHintsCount: number;
  revealedSolution: boolean;
  entryTablesSnapshot: Readonly<Record<string, TableSnapshotData>>;
  prevTablesSnapshot: Readonly<Record<string, TableSnapshotData>>;
  lastResults: readonly SqlQueryExecResult[];
  lastRowsAffected: number;
  lastError: TranslatedSqlError | null;
  lastWarnings: readonly PedagogicalWarning[];
  lastRanStatements: number;
  lastMessage: string | null;
  internalCopiedTexts: Set<string>;
  pendingPasteMeta: SqlPasteMeta | null;
  typedSqlChars: number;
  externalPasteEvents: number;
  externalPasteChars: number;
  internalPasteEvents: number;
  introStepIdx: number;
  introExpanded: boolean;
  visualizer: SqlVisualizerState;
}

export interface SqlLevelCompletePayload {
  readonly levelId: LevelId;
  readonly stars: 1 | 2 | 3;
  readonly mode: AttemptMode;
  readonly durationSeconds: number;
  readonly completedMissions: readonly string[];
  readonly bonusCompleted: boolean;
  readonly milestonesState: Readonly<Record<string, boolean>>;
  readonly hintsUsed: number;
  readonly revealedSolution: boolean;
  readonly criticalErrors: readonly string[];
  readonly sqlEntries: readonly SqlLogEntry[];
  readonly customDataSample: readonly string[];
  readonly telemetryDelta: {
    readonly totalSqlCommands: number;
    readonly externalPasteEvents: number;
    readonly externalPasteChars: number;
    readonly internalPasteEvents: number;
    readonly totalTypedSqlChars: number;
  };
}

export function createInitialSqlWorkspaceState(
  def: SqlLevelDefinition,
  session: SqlDatabaseSession,
  initialMode: AttemptMode,
  initialDraft: string,
): SqlWorkspaceState {
  const entrySnap = session.getAllTablesSnapshot();
  return {
    levelId: def.id,
    startedAtMs: Date.now(),
    draftSql: initialDraft || def.starterSql || "",
    effectiveMode: initialMode,
    executedHistory: [],
    replayUndoGroups: [],
    milestonesState: {},
    criticalErrors: [],
    hintsUsed: 0,
    revealedHintsCount: 0,
    revealedSolution: false,
    entryTablesSnapshot: entrySnap,
    prevTablesSnapshot: entrySnap,
    lastResults: [],
    lastRowsAffected: 0,
    lastError: null,
    lastWarnings: [],
    lastRanStatements: 0,
    lastMessage: null,
    internalCopiedTexts: new Set<string>(),
    pendingPasteMeta: null,
    typedSqlChars: 0,
    externalPasteEvents: 0,
    externalPasteChars: 0,
    internalPasteEvents: 0,
    introStepIdx: 0,
    introExpanded: Boolean(def.introSteps && def.introSteps.length > 0),
    visualizer: createInitialVisualizerState(def.visualizerKind),
  };
}

function recomputeMilestones(
  def: SqlLevelDefinition,
  state: SqlWorkspaceState,
  session: SqlDatabaseSession,
  snapshot: SessionProgressSnapshot,
  snapshotManager: SnapshotManager,
): void {
  const txStatus = snapshotManager.getTransactionTracker().getStatus();
  const evalCtx = {
    session,
    entrySnapshot: state.entryTablesSnapshot,
    student: snapshot.student,
    transactionStatus: txStatus,
    executedHistory: state.executedHistory,
    criticalErrors: state.criticalErrors,
  };

  const result = evaluateMilestones(
    def.missions.map((m) => ({
      id: m.id,
      isBonus: m.isBonus,
      sticky: m.sticky,
      evaluate: () => m.evaluate(evalCtx),
    })),
    {
      session,
      student: snapshot.student,
      transactionStatus: txStatus,
      executedHistory: state.executedHistory,
      criticalErrors: state.criticalErrors,
    },
    state.milestonesState,
  );
  state.milestonesState = { ...result.milestonesState };
}

function extractCustomDataSample(session: SqlDatabaseSession, maxItems = 12): readonly string[] {
  const samples: string[] = [];
  for (const table of session.listUserTables()) {
    const data = session.getTableData(table);
    for (const row of data.rows) {
      for (const cell of row) {
        if (typeof cell === "string") {
          const trimmed = cell.trim();
          if (trimmed.length >= 2 && trimmed.length <= 64 && !samples.includes(trimmed)) {
            samples.push(trimmed);
            if (samples.length >= maxItems) return samples;
          }
        }
      }
    }
  }
  return samples;
}

function computeSqlLevelStars(
  def: SqlLevelDefinition,
  state: SqlWorkspaceState,
): { stars: 0 | 1 | 2 | 3; completedMissions: string[]; bonusCompleted: boolean } {
  const completedMissions = def.missions
    .filter((m) => state.milestonesState[m.id])
    .map((m) => m.id);
  const bonusDef = def.missions.find((m) => m.isBonus);
  const bonusCompleted = bonusDef ? Boolean(state.milestonesState[bonusDef.id]) : false;

  if (def.kind === "challenge") {
    const stars = evaluateChallengeStars({
      levelId: def.id,
      completedCount: completedMissions.length,
      bonusMilestoneCompleted: bonusCompleted,
      revealedSolution: state.revealedSolution,
    });
    return { stars, completedMissions, bonusCompleted };
  }

  const allCoreCompleted = def.missions
    .filter((m) => !m.isBonus)
    .every((m) => Boolean(state.milestonesState[m.id]));
  const stars = evaluateSqlGuidedStars({
    allCoreMissionsCompleted: allCoreCompleted,
    bonusCompleted,
    hintsUsed: state.hintsUsed,
    revealedSolution: state.revealedSolution,
    criticalErrorCount: state.criticalErrors.length,
  });
  return { stars, completedMissions, bonusCompleted };
}

function renderConsoleOutput(state: SqlWorkspaceState, i18n: I18nStore, canUndo: boolean): string {
  const blocks: string[] = [];

  if (state.lastError) {
    blocks.push(`
      <div class="sql-error-card" role="alert">
        <div class="sql-error-head">
          <span class="badge">${escapeHtml(state.lastError.category)}</span>
          <strong>${escapeHtml(state.lastError.message)}</strong>
        </div>
        <p class="sql-error-hint">💡 ${escapeHtml(state.lastError.hint)}</p>
        ${
          state.lastError.suggestion
            ? `<p class="sql-error-suggestion">${escapeHtml(
                i18n.t("sql_error_suggestion", { suggestion: state.lastError.suggestion }),
              )}</p>`
            : ""
        }
        <details class="sql-raw-details">
          <summary>${escapeHtml(i18n.t("sql_raw_error_label"))}</summary>
          <code>${escapeHtml(state.lastError.rawError)}</code>
        </details>
      </div>
    `);
  }

  for (const warn of state.lastWarnings) {
    const isCritical = warn.code === "write_without_where";
    blocks.push(`
      <div class="${isCritical ? "sql-alert-critical" : "practice-feedback is-hint"}" role="alert">
        <span>${escapeHtml(warn.message)}</span>
        ${
          isCritical && canUndo
            ? `<button type="button" class="btn btn-secondary btn-sm" data-inline-undo>↩ ${escapeHtml(
                i18n.t("sql_btn_undo"),
              )}</button>`
            : ""
        }
      </div>
    `);
  }

  if (state.lastMessage && !state.lastError) {
    blocks.push(`<div class="sql-console-status">${escapeHtml(state.lastMessage)}</div>`);
  }

  for (const res of state.lastResults) {
    const headerCells = res.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
    const bodyRows =
      res.values.length === 0
        ? `<tr><td colspan="${Math.max(1, res.columns.length)}" class="live-table-zero">${escapeHtml(
            i18n.t("sql_query_zero_rows"),
          )}</td></tr>`
        : res.values
            .map(
              (row) =>
                `<tr>${row
                  .map((cell) =>
                    cell === null
                      ? `<td><span class="sql-null-pill">NULL</span></td>`
                      : `<td>${escapeHtml(String(cell))}</td>`,
                  )
                  .join("")}</tr>`,
            )
            .join("");

    blocks.push(`
      <div class="sql-result-wrap">
        <div class="sql-result-meta">${escapeHtml(
          i18n.t("sql_query_rows_returned", { count: res.values.length }),
        )}</div>
        <div class="live-table-scroll">
          <table class="sql-data-table">
            <thead><tr>${headerCells}</tr></thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
      </div>
    `);
  }

  if (blocks.length === 0) {
    return `<div class="sql-console-idle">${escapeHtml(i18n.t("sql_console_idle"))}</div>`;
  }
  return blocks.join("");
}

function renderIntroDeck(def: SqlLevelDefinition, state: SqlWorkspaceState, i18n: I18nStore): string {
  const steps = def.introSteps;
  if (!steps || steps.length === 0) return "";
  const lang = i18n.getLang();
  const active = steps[state.introStepIdx] ?? steps[0]!;

  return `
    <div class="sql-intro-card">
      <div class="sql-intro-head">
        <strong>📘 ${escapeHtml(i18n.t("sql_intro_guide_title"))}</strong>
        <button type="button" class="btn btn-secondary btn-sm" id="toggleSqlIntroBtn">
          ${escapeHtml(state.introExpanded ? i18n.t("sql_intro_collapse") : i18n.t("sql_intro_expand"))}
        </button>
      </div>
      ${
        state.introExpanded
          ? `
            <div class="sql-intro-pills">
              ${steps
                .map(
                  (step, idx) =>
                    `<button type="button" class="stepper-pill${idx === state.introStepIdx ? " is-active" : ""}" data-sql-intro-idx="${idx}">${escapeHtml(step.badge)}</button>`,
                )
                .join("")}
            </div>
            <div class="stepper-caption">
              <div class="workspace-panel-title">${escapeHtml(active.title[lang])}</div>
              <p class="map-popover-desc">${escapeHtml(active.captionText[lang])}</p>
              ${active.exampleCode ? `<pre class="sql-intro-code">${escapeHtml(active.exampleCode)}</pre>` : ""}
            </div>
          `
          : ""
      }
    </div>
  `;
}

export function renderSqlWorkspace(
  container: HTMLElement,
  snapshot: SessionProgressSnapshot,
  snapshotManager: SnapshotManager,
  state: SqlWorkspaceState,
  i18n: I18nStore,
  callbacks: {
    readonly onDraftChange: (levelId: LevelId, draft: string) => void;
    readonly onBranchResetRequested: (levelId: LevelId) => void;
    readonly onRerender: () => void;
    readonly onComplete: (payload: SqlLevelCompletePayload) => void;
  },
): void {
  const session = snapshotManager.getActiveSession();
  if (!session) {
    container.innerHTML = `<div class="live-tables-empty">${escapeHtml(i18n.t("sql_loading_engine"))}</div>`;
    return;
  }

  const def = getSqlLevel(state.levelId);
  const lang = i18n.getLang();
  const levelMeta = getLevelById(def.id);
  const worldMeta = getWorldById(levelMeta.worldId);
  const levelProgress = snapshot.levels[def.id];

  // Keep milestones synchronized whenever rendering (e.g. initial open or language switch).
  recomputeMilestones(def, state, session, snapshot, snapshotManager);
  const { stars } = computeSqlLevelStars(def, state);
  const canComplete = stars >= 1;
  const canUndo = snapshotManager.getUndoDepth() > 0;
  const txTracker = snapshotManager.getTransactionTracker();
  const txStatus = txTracker.getStatus();
  const pendingDiffTables = txTracker.getPendingDiff(session).length;

  const modeLabel =
    state.effectiveMode === "branch_reset"
      ? i18n.t("workspace_mode_branch_reset")
      : state.effectiveMode === "improve"
        ? i18n.t("workspace_mode_improve")
        : i18n.t("workspace_mode_initial");

  const showBranchResetBtn =
    snapshot.activeAttemptMode === "improve" &&
    def.persistenceMode === "world_chain" &&
    state.effectiveMode !== "branch_reset";

  container.setAttribute("aria-label", i18n.t("workspace_aria"));
  container.innerHTML = `
    <div class="workspace-header">
      <div>
        <div class="workspace-kicker">${worldMeta.icon} ${escapeHtml(formatWorldLabel(worldMeta.id, lang))} · ${escapeHtml(worldMeta.title[lang])} · ${def.id}</div>
        <h2 class="workspace-title">${escapeHtml(levelMeta.title[lang])}</h2>
        <p class="workspace-desc">${escapeHtml(def.briefing[lang])}</p>
      </div>
      <div class="workspace-pills">
        <span class="badge badge-stars">${escapeHtml(i18n.t("map_popover_best", { stars: levelProgress.bestStars }))}</span>
        <span class="badge">${escapeHtml(modeLabel)}</span>
        <span class="badge">${escapeHtml(i18n.t("w1_hints_badge", { count: state.hintsUsed }))}</span>
        ${
          state.criticalErrors.length > 0
            ? `<span class="badge badge-danger">${escapeHtml(
                i18n.t("sql_critical_badge", { count: state.criticalErrors.length }),
              )}</span>`
            : ""
        }
      </div>
    </div>

    ${renderIntroDeck(def, state, i18n)}
    ${def.visualizerKind ? `<div id="sqlVisualizerMount"></div>` : ""}

    <div class="sql-workspace-grid">
      <div class="sql-main-col">
        <div class="workspace-panel sql-editor-panel">
          <div class="sql-editor-head">
            <label for="sqlEditorInput" class="workspace-panel-title">${escapeHtml(i18n.t("sql_editor_label"))}</label>
            <span class="sql-shortcut-hint">${escapeHtml(i18n.t("sql_shortcut_hint"))}</span>
          </div>
          <textarea
            id="sqlEditorInput"
            class="sql-editor"
            rows="6"
            spellcheck="false"
            autocomplete="off"
            autocapitalize="off"
            placeholder="${escapeHtml(i18n.t("sql_editor_placeholder"))}"
          >${escapeHtml(state.draftSql)}</textarea>
          <div class="sql-toolbar">
            <button type="button" id="runSqlBtn" class="btn btn-primary">▶ ${escapeHtml(i18n.t("sql_btn_run"))}</button>
            <button type="button" id="undoSqlBtn" class="btn btn-secondary btn-sm" ${canUndo ? "" : "disabled"}>↩ ${escapeHtml(i18n.t("sql_btn_undo"))}</button>
            <button type="button" id="resetLevelSqlBtn" class="btn btn-secondary btn-sm">⟲ ${escapeHtml(i18n.t("sql_btn_reset_level"))}</button>
            ${
              showBranchResetBtn
                ? `<button type="button" id="branchResetBtn" class="btn btn-secondary btn-sm">🌿 ${escapeHtml(i18n.t("sql_btn_branch_reset"))}</button>`
                : ""
            }
          </div>
        </div>

        <div class="workspace-panel sql-console">
          <h3 class="workspace-panel-title">${escapeHtml(i18n.t("sql_console_title"))}</h3>
          ${renderConsoleOutput(state, i18n, canUndo)}
        </div>

        <div class="workspace-panel">
          <h3 class="workspace-panel-title">${escapeHtml(i18n.t("sql_live_tables_title"))}</h3>
          <div id="liveTableViewerMount"></div>
        </div>
      </div>

      <aside class="sql-side-col">
        <div id="milestonePanelMount"></div>
        <div class="workspace-panel sql-complete-card">
          <p class="map-popover-desc">${escapeHtml(
            canComplete
              ? i18n.t("sql_ready_to_complete", { stars })
              : def.goalSummary[lang],
          )}</p>
          <button type="button" id="completeSqlLevelBtn" class="btn btn-gold" ${canComplete ? "" : "disabled"}>
            ${escapeHtml(i18n.t("sql_btn_complete"))}
          </button>
        </div>
      </aside>
    </div>
  `;

  const liveViewerMount = container.querySelector<HTMLElement>("#liveTableViewerMount")!;
  renderLiveTableViewer(
    liveViewerMount,
    session,
    state.prevTablesSnapshot,
    txStatus,
    Boolean(def.transactionUiMode),
    pendingDiffTables,
    i18n,
  );

  if (def.visualizerKind) {
    const vizMount = container.querySelector<HTMLElement>("#sqlVisualizerMount");
    if (vizMount) {
      renderSqlVisualizer(vizMount, def.visualizerKind, state.visualizer, i18n, callbacks.onRerender);
    }
  }

  const milestoneMount = container.querySelector<HTMLElement>("#milestonePanelMount")!;
  renderMilestonePanel(
    milestoneMount,
    {
      def,
      milestonesState: state.milestonesState,
      revealedHintsCount: state.revealedHintsCount,
      onRevealHint: () => {
        state.revealedHintsCount++;
        state.hintsUsed++;
        callbacks.onRerender();
      },
    },
    i18n,
  );

  const editor = container.querySelector<HTMLTextAreaElement>("#sqlEditorInput")!;

  const executeBatch = () => {
    const rawSql = editor.value.trim();
    state.draftSql = editor.value;
    callbacks.onDraftChange(def.id, state.draftSql);
    if (!rawSql) return;

    const statements = splitSqlStatements(rawSql);
    if (statements.length === 0) return;

    const beforeSnapshot = session.getAllTablesSnapshot();
    state.prevTablesSnapshot = beforeSnapshot;

    const collectedResults: SqlQueryExecResult[] = [];
    const collectedWarnings: PedagogicalWarning[] = [];
    let totalRowsAffected = 0;
    let lastError: TranslatedSqlError | null = null;
    let executedCount = 0;
    const pasteMeta = state.pendingPasteMeta ?? undefined;
    state.pendingPasteMeta = null;

    // Run statement-by-statement so every command records exact telemetry & tx context.
    for (const stmt of statements) {
      const wasInTxBefore = txTracker.getStatus().inTransaction;
      const execRes = snapshotManager.executeWithUndo(stmt, {
        lang: i18n.getLang(),
        allowWriteWithoutWhere: def.allowWriteWithoutWhere,
      });
      const analysis = execRes.analyses[0]!;
      const inTxContext =
        wasInTxBefore ||
        analysis.isBeginTransaction ||
        analysis.commandType === "SAVEPOINT" ||
        txTracker.getStatus().inTransaction;

      executedCount++;
      const lastRes = execRes.results[execRes.results.length - 1];
      const record: SqlExecutedRecord = {
        ts: new Date().toISOString(),
        sql: stmt,
        ok: execRes.ok,
        rowsAffected: execRes.totalRowsAffected,
        analysis,
        ...(lastRes
          ? {
              resultRowCount: lastRes.values.length,
              resultColumnCount: lastRes.columns.length,
            }
          : {}),
        wasInTransaction: inTxContext,
        ...(execRes.error ? { errorCode: execRes.error.category } : {}),
        criticalErrors: execRes.criticalErrors,
        ...(pasteMeta ? { pasteMeta } : {}),
      };
      state.executedHistory.push(record);
      collectedWarnings.push(...execRes.warnings);

      if (execRes.criticalErrors.length > 0) {
        state.criticalErrors.push(...execRes.criticalErrors);
      }

      if (!execRes.ok) {
        lastError = execRes.error ?? null;
        break;
      }

      const replayCmd: SerializedSqlReplayCommand = {
        sql: stmt,
        ts: record.ts,
        ...(pasteMeta ? { pasteMeta } : {}),
      };
      if (!wasInTxBefore || state.replayUndoGroups.length === 0) {
        state.replayUndoGroups.push([replayCmd]);
      } else {
        state.replayUndoGroups[state.replayUndoGroups.length - 1]!.push(replayCmd);
      }

      collectedResults.push(...execRes.results);
      totalRowsAffected += execRes.totalRowsAffected;

      // Re-evaluate after each statement so sticky milestones capture intermediate
      // states (e.g. N15 having >= 5 rows before a subsequent safe DELETE).
      recomputeMilestones(def, state, session, snapshot, snapshotManager);
    }

    state.lastResults = collectedResults;
    state.lastWarnings = collectedWarnings;
    state.lastRowsAffected = totalRowsAffected;
    state.lastError = lastError;
    state.lastRanStatements = executedCount;
    state.lastMessage = lastError
      ? null
      : i18n.t("sql_exec_ok_summary", {
          stmts: executedCount,
          rows: totalRowsAffected,
        });

    recomputeMilestones(def, state, session, snapshot, snapshotManager);
    callbacks.onRerender();
  };

  const handleUndo = async () => {
    const undone = await snapshotManager.undoLastStatement();
    if (!undone) return;
    state.replayUndoGroups.pop();
    state.lastError = null;
    state.lastWarnings = [];
    state.lastResults = [];
    state.lastMessage = i18n.t("sql_undo_done");
    state.prevTablesSnapshot = state.entryTablesSnapshot;
    recomputeMilestones(def, state, snapshotManager.getActiveSession()!, snapshot, snapshotManager);
    callbacks.onRerender();
  };

  const handleResetLevel = async () => {
    const ok = await snapshotManager.resetCurrentLevel();
    if (!ok) return;
    const fresh = snapshotManager.getActiveSession()!;
    state.entryTablesSnapshot = fresh.getAllTablesSnapshot();
    state.prevTablesSnapshot = state.entryTablesSnapshot;
    state.executedHistory = [];
    state.replayUndoGroups = [];
    state.milestonesState = {};
    state.criticalErrors = [];
    state.lastError = null;
    state.lastWarnings = [];
    state.lastResults = [];
    state.lastMessage = i18n.t("sql_reset_done");
    recomputeMilestones(def, state, fresh, snapshot, snapshotManager);
    callbacks.onRerender();
  };

  // Track internal copies and external pastes without ever blocking paste.
  editor.addEventListener("copy", () => {
    const selected = editor.value.slice(editor.selectionStart, editor.selectionEnd).trim();
    if (selected) state.internalCopiedTexts.add(selected);
  });
  editor.addEventListener("cut", () => {
    const selected = editor.value.slice(editor.selectionStart, editor.selectionEnd).trim();
    if (selected) state.internalCopiedTexts.add(selected);
  });
  editor.addEventListener("paste", (ev) => {
    const text = ev.clipboardData?.getData("text/plain")?.trim() ?? "";
    if (!text) return;
    const isInternal = state.internalCopiedTexts.has(text);
    state.pendingPasteMeta = { isExternal: !isInternal, pastedChars: text.length };
    if (isInternal) {
      state.internalPasteEvents++;
    } else {
      state.externalPasteEvents++;
      state.externalPasteChars += text.length;
    }
  });
  editor.addEventListener("input", () => {
    const delta = Math.max(0, editor.value.length - state.draftSql.length);
    if (!state.pendingPasteMeta && delta > 0 && delta <= 4) {
      state.typedSqlChars += delta;
    }
    state.draftSql = editor.value;
    callbacks.onDraftChange(def.id, state.draftSql);
  });
  editor.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
      ev.preventDefault();
      executeBatch();
    }
  });

  container.querySelector("#runSqlBtn")?.addEventListener("click", executeBatch);
  container.querySelector("#undoSqlBtn")?.addEventListener("click", () => {
    void handleUndo();
  });
  container.querySelectorAll("[data-inline-undo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      void handleUndo();
    });
  });
  container.querySelector("#resetLevelSqlBtn")?.addEventListener("click", () => {
    void handleResetLevel();
  });
  container.querySelector("#branchResetBtn")?.addEventListener("click", () => {
    state.effectiveMode = "branch_reset";
    callbacks.onBranchResetRequested(def.id);
    callbacks.onRerender();
  });

  container.querySelector("#toggleSqlIntroBtn")?.addEventListener("click", () => {
    state.introExpanded = !state.introExpanded;
    callbacks.onRerender();
  });
  container.querySelectorAll<HTMLButtonElement>("[data-sql-intro-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.introStepIdx = Number(btn.dataset.sqlIntroIdx);
      callbacks.onRerender();
    });
  });

  container.querySelector("#completeSqlLevelBtn")?.addEventListener("click", () => {
    recomputeMilestones(def, state, session, snapshot, snapshotManager);
    const evalOut = computeSqlLevelStars(def, state);
    if (evalOut.stars < 1) return;

    const sqlEntries: SqlLogEntry[] = state.executedHistory.map((r) => ({
      ts: r.ts,
      sql: r.sql,
      ok: r.ok,
      rowsAffected: r.rowsAffected,
      ...(r.errorCode ? { errorCode: r.errorCode } : {}),
      ...(r.pasteMeta ? { pasteMeta: r.pasteMeta } : {}),
    }));
    const customDataSample = extractCustomDataSample(session);
    const durationSeconds = Math.max(1, Math.round((Date.now() - state.startedAtMs) / 1000));

    callbacks.onComplete({
      levelId: def.id,
      stars: evalOut.stars as 1 | 2 | 3,
      mode: state.effectiveMode,
      durationSeconds,
      completedMissions: evalOut.completedMissions,
      bonusCompleted: evalOut.bonusCompleted,
      milestonesState: { ...state.milestonesState },
      hintsUsed: state.hintsUsed,
      revealedSolution: state.revealedSolution,
      criticalErrors: [...state.criticalErrors],
      sqlEntries,
      customDataSample,
      telemetryDelta: {
        totalSqlCommands: state.executedHistory.length,
        externalPasteEvents: state.externalPasteEvents,
        externalPasteChars: state.externalPasteChars,
        internalPasteEvents: state.internalPasteEvents,
        totalTypedSqlChars: state.typedSqlChars,
      },
    });
  });
}

/**
 * Serializes in-progress SQL workspace state and successful statement replay
 * groups for encrypted local recovery (re-executed on restore so live tables,
 * uncommitted transactions, and Undo stacks match accurately).
 */
export function serializeSqlWorkspaceState(state: SqlWorkspaceState): SerializedSqlInProgress {
  return {
    levelId: state.levelId,
    startedAtMs: state.startedAtMs,
    draftSql: state.draftSql,
    effectiveMode: state.effectiveMode,
    replayUndoGroups: state.replayUndoGroups.map((group) =>
      group.map((cmd) => ({
        sql: cmd.sql,
        ts: cmd.ts,
        ...(cmd.pasteMeta ? { pasteMeta: { ...cmd.pasteMeta } } : {}),
      })),
    ),
    hintsUsed: state.hintsUsed,
    revealedHintsCount: state.revealedHintsCount,
    typedSqlChars: state.typedSqlChars,
    externalPasteEvents: state.externalPasteEvents,
    externalPasteChars: state.externalPasteChars,
    internalPasteEvents: state.internalPasteEvents,
    internalCopiedTexts: [...state.internalCopiedTexts],
    introStepIdx: state.introStepIdx,
    introExpanded: state.introExpanded,
  };
}

/**
 * Reconstructs an in-progress SQL workspace by replaying saved statement groups
 * through `SnapshotManager` and restoring the student's half-typed editor draft.
 */
export function restoreSqlWorkspaceFromRecovery(
  def: SqlLevelDefinition,
  dbSession: SqlDatabaseSession,
  snapshot: SessionProgressSnapshot,
  snapshotManager: SnapshotManager,
  saved: SerializedSqlInProgress,
  i18n: I18nStore,
): SqlWorkspaceState {
  const state = createInitialSqlWorkspaceState(def, dbSession, saved.effectiveMode, saved.draftSql);
  state.hintsUsed = saved.hintsUsed;
  state.revealedHintsCount = saved.revealedHintsCount;
  state.typedSqlChars = saved.typedSqlChars;
  state.externalPasteEvents = saved.externalPasteEvents;
  state.externalPasteChars = saved.externalPasteChars;
  state.internalPasteEvents = saved.internalPasteEvents;
  state.internalCopiedTexts = new Set(saved.internalCopiedTexts);
  state.introStepIdx = saved.introStepIdx;
  state.introExpanded = saved.introExpanded;
  Object.assign(state, { startedAtMs: saved.startedAtMs });

  const txTracker = snapshotManager.getTransactionTracker();
  let lastResults: SqlQueryExecResult[] = [];
  let lastWarnings: PedagogicalWarning[] = [];
  let lastRowsAffected = 0;

  for (const group of saved.replayUndoGroups) {
    for (const cmd of group) {
      const wasInTxBefore = txTracker.getStatus().inTransaction;
      const execRes = snapshotManager.executeWithUndo(cmd.sql, {
        lang: i18n.getLang(),
        allowWriteWithoutWhere: def.allowWriteWithoutWhere,
      });
      const analysis = execRes.analyses[0]!;
      const inTxContext =
        wasInTxBefore ||
        analysis.isBeginTransaction ||
        analysis.commandType === "SAVEPOINT" ||
        txTracker.getStatus().inTransaction;
      const lastRes = execRes.results[execRes.results.length - 1];
      const record: SqlExecutedRecord = {
        ts: cmd.ts,
        sql: cmd.sql,
        ok: execRes.ok,
        rowsAffected: execRes.totalRowsAffected,
        analysis,
        ...(lastRes
          ? {
              resultRowCount: lastRes.values.length,
              resultColumnCount: lastRes.columns.length,
            }
          : {}),
        wasInTransaction: inTxContext,
        ...(execRes.error ? { errorCode: execRes.error.category } : {}),
        criticalErrors: execRes.criticalErrors,
        ...(cmd.pasteMeta ? { pasteMeta: cmd.pasteMeta } : {}),
      };
      state.executedHistory.push(record);
      if (execRes.criticalErrors.length > 0) {
        state.criticalErrors.push(...execRes.criticalErrors);
      }
      if (!execRes.ok) {
        state.lastError = execRes.error ?? null;
        break;
      }
      const replayCmd: SerializedSqlReplayCommand = {
        sql: cmd.sql,
        ts: cmd.ts,
        ...(cmd.pasteMeta ? { pasteMeta: cmd.pasteMeta } : {}),
      };
      if (!wasInTxBefore || state.replayUndoGroups.length === 0) {
        state.replayUndoGroups.push([replayCmd]);
      } else {
        state.replayUndoGroups[state.replayUndoGroups.length - 1]!.push(replayCmd);
      }
      lastResults = [...execRes.results];
      lastWarnings = [...execRes.warnings];
      lastRowsAffected = execRes.totalRowsAffected;
      recomputeMilestones(def, state, dbSession, snapshot, snapshotManager);
    }
  }

  state.lastResults = lastResults;
  state.lastWarnings = lastWarnings;
  state.lastRowsAffected = lastRowsAffected;
  state.draftSql = saved.draftSql;
  return state;
}
