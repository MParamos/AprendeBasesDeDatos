/**
 * Interactive World 1 screen renderer (`N01`–`N07`) in hardened blind mode.
 *
 * - Never reveals correctness, explanations, or solutions while playing.
 * - Grades answers exclusively against salted SHA-256 hashes on submit.
 * - Randomizes question and option order on start and on every retry while
 *   clearing previous answers and preserving the completed guide.
 */

import { formatWorldLabel, getLevelById, getWorldById } from "../../../shared/curriculumManifest";
import { verifyAnomalyCellSelection, verifyConceptChoice } from "../domain/answerHash";
import { shuffleArray } from "../domain/shuffle";
import { evaluateConceptSubmission } from "../domain/starsEvaluator";
import type { SessionProgressSnapshot } from "../domain/types";
import type { I18nStore } from "../i18n/i18nStore";
import { getWorld1Level, isWorld1LevelId } from "../levels/world1";
import type { World1LevelId, World1PracticeTask } from "../levels/world1/types";
import type { SerializedWorld1Draft } from "../session/localRecoveryVault";
import { escapeHtml } from "./html";
import {
  createInitialStepperState,
  renderInfographicStepper,
  type StepperState,
} from "./infographicStepper";

export interface World1TaskState {
  selectedOptionId: string | null;
  hintShown: boolean;
}

export interface World1ScreenState {
  readonly levelId: World1LevelId;
  readonly startedAtMs: number;
  readonly stepper: StepperState;
  readonly taskStates: Record<string, World1TaskState>;
  readonly selectedAnomalyCells: Set<string>;
  practiceOrder: string[];
  bonusOrder: string[];
  optionOrderByTask: Record<string, string[]>;
  attemptIndex: number;
  hintsUsed: number;
}

export interface World1CompletePayload {
  readonly stars: 0 | 1 | 2 | 3;
  readonly failedCount: number;
  readonly totalEvaluated: number;
  readonly hintsUsed: number;
  readonly revealedSolution: false;
  readonly bonusCompleted: boolean;
  readonly completedMissions: readonly string[];
  readonly durationSeconds: number;
}

function buildShuffledOrders(
  levelId: World1LevelId,
  rng: () => number,
): {
  practiceOrder: string[];
  bonusOrder: string[];
  optionOrderByTask: Record<string, string[]>;
} {
  const def = getWorld1Level(levelId);
  const practiceOrder = shuffleArray(
    def.practiceTasks.map((t) => t.id),
    rng,
  );
  const bonusOrder = shuffleArray(
    def.bonusTasks.map((t) => t.id),
    rng,
  );
  const optionOrderByTask: Record<string, string[]> = {};
  for (const task of [...def.practiceTasks, ...def.bonusTasks]) {
    optionOrderByTask[task.id] = shuffleArray(
      task.options.map((o) => o.id),
      rng,
    );
  }
  return { practiceOrder, bonusOrder, optionOrderByTask };
}

export function createInitialWorld1State(
  levelId: World1LevelId,
  rng: () => number = Math.random,
): World1ScreenState {
  const def = getWorld1Level(levelId);
  const taskStates: Record<string, World1TaskState> = {};
  for (const task of [...def.practiceTasks, ...def.bonusTasks]) {
    taskStates[task.id] = {
      selectedOptionId: null,
      hintShown: false,
    };
  }
  const orders = buildShuffledOrders(levelId, rng);
  return {
    levelId,
    startedAtMs: Date.now(),
    stepper: createInitialStepperState(def.steps),
    taskStates,
    selectedAnomalyCells: new Set<string>(),
    practiceOrder: orders.practiceOrder,
    bonusOrder: orders.bonusOrder,
    optionOrderByTask: orders.optionOrderByTask,
    attemptIndex: 0,
    hintsUsed: 0,
  };
}

/**
 * Serializes in-progress World 1 guide progress, answers, and order for
 * encrypted local crash/reload recovery.
 */
export function serializeWorld1State(state: World1ScreenState): SerializedWorld1Draft {
  const taskStates: Record<string, { selectedOptionId: string | null; hintShown: boolean }> = {};
  for (const [taskId, tState] of Object.entries(state.taskStates)) {
    taskStates[taskId] = {
      selectedOptionId: tState.selectedOptionId,
      hintShown: tState.hintShown,
    };
  }
  const optionOrderByTask: Record<string, string[]> = {};
  for (const [taskId, order] of Object.entries(state.optionOrderByTask)) {
    optionOrderByTask[taskId] = [...order];
  }
  return {
    levelId: state.levelId,
    startedAtMs: state.startedAtMs,
    stepper: {
      currentStepIdx: state.stepper.currentStepIdx,
      visitedStepIds: [...state.stepper.visitedStepIds],
      guideCompleted: state.stepper.guideCompleted,
      locatorResult: state.stepper.locatorResult ? { ...state.stepper.locatorResult } : null,
      syncedField: state.stepper.syncedField,
      n07Tab: state.stepper.n07Tab,
      btreeTargetId: state.stepper.btreeTargetId,
      scanChecks: state.stepper.scanChecks,
      btreeChecks: state.stepper.btreeChecks,
    },
    taskStates,
    selectedAnomalyCells: [...state.selectedAnomalyCells],
    practiceOrder: [...state.practiceOrder],
    bonusOrder: [...state.bonusOrder],
    optionOrderByTask,
    attemptIndex: state.attemptIndex,
    hintsUsed: state.hintsUsed,
  };
}

/**
 * Rebuilds a `World1ScreenState` from a decrypted recovery draft, falling back
 * gracefully to fresh defaults for any missing task entries.
 */
export function deserializeWorld1State(saved: SerializedWorld1Draft): World1ScreenState | null {
  if (!isWorld1LevelId(saved.levelId)) return null;
  const def = getWorld1Level(saved.levelId);
  const fresh = createInitialWorld1State(saved.levelId);

  for (const task of [...def.practiceTasks, ...def.bonusTasks]) {
    const savedTask = saved.taskStates[task.id];
    if (savedTask) {
      fresh.taskStates[task.id] = {
        selectedOptionId: savedTask.selectedOptionId,
        hintShown: Boolean(savedTask.hintShown),
      };
    }
    const savedOrder = saved.optionOrderByTask[task.id];
    if (savedOrder && savedOrder.length === task.options.length) {
      fresh.optionOrderByTask[task.id] = [...savedOrder];
    }
  }

  return {
    levelId: saved.levelId,
    startedAtMs: saved.startedAtMs,
    stepper: {
      currentStepIdx: Math.max(0, Math.min(saved.stepper.currentStepIdx, def.steps.length - 1)),
      visitedStepIds: new Set(saved.stepper.visitedStepIds),
      guideCompleted: Boolean(saved.stepper.guideCompleted),
      locatorResult: saved.stepper.locatorResult ? { ...saved.stepper.locatorResult } : null,
      syncedField: saved.stepper.syncedField,
      n07Tab: saved.stepper.n07Tab,
      btreeTargetId: saved.stepper.btreeTargetId,
      scanChecks: saved.stepper.scanChecks,
      btreeChecks: saved.stepper.btreeChecks,
    },
    taskStates: fresh.taskStates,
    selectedAnomalyCells: new Set(saved.selectedAnomalyCells),
    practiceOrder:
      saved.practiceOrder.length === def.practiceTasks.length
        ? [...saved.practiceOrder]
        : fresh.practiceOrder,
    bonusOrder:
      saved.bonusOrder.length === def.bonusTasks.length
        ? [...saved.bonusOrder]
        : fresh.bonusOrder,
    optionOrderByTask: fresh.optionOrderByTask,
    attemptIndex: saved.attemptIndex,
    hintsUsed: saved.hintsUsed,
  };
}

/**
 * Clears all selected answers and re-shuffles question and option order for a
 * retry after a failed attempt, while keeping the already-completed guide and hints.
 */
export function resetWorld1AnswersForRetry(
  state: World1ScreenState,
  rng: () => number = Math.random,
): void {
  for (const tState of Object.values(state.taskStates)) {
    tState.selectedOptionId = null;
  }
  state.selectedAnomalyCells.clear();
  const orders = buildShuffledOrders(state.levelId, rng);
  state.practiceOrder = orders.practiceOrder;
  state.bonusOrder = orders.bonusOrder;
  state.optionOrderByTask = orders.optionOrderByTask;
  state.attemptIndex++;
}

function renderTaskCard(
  task: World1PracticeTask,
  idx: number,
  tState: World1TaskState,
  optionOrder: readonly string[],
  i18n: I18nStore,
  isBonus: boolean,
): string {
  const lang = i18n.getLang();
  const optMap = new Map(task.options.map((opt) => [opt.id, opt]));
  const orderedOptions = optionOrder
    .map((id) => optMap.get(id))
    .filter((opt): opt is NonNullable<typeof opt> => Boolean(opt));

  const optionsHtml = orderedOptions
    .map((opt) => {
      const selected = tState.selectedOptionId === opt.id;
      const classes = ["choice-btn", selected ? "is-selected" : ""].filter(Boolean).join(" ");
      return `<button type="button" class="${classes}" aria-pressed="${String(selected)}" data-task-id="${task.id}" data-option-id="${opt.id}">${escapeHtml(opt.label[lang])}</button>`;
    })
    .join("");

  return `
    <article class="practice-card${tState.selectedOptionId ? " is-answered" : ""}" data-card-task="${task.id}">
      <div class="practice-card-head">
        <span class="badge">${isBonus ? "★ Bonus" : `#${idx + 1}`}</span>
      </div>
      <p class="practice-prompt">${escapeHtml(task.prompt[lang])}</p>
      <div class="practice-options">${optionsHtml}</div>
      <div class="practice-tools">
        <button type="button" class="btn btn-secondary btn-sm" data-hint-task="${task.id}" ${tState.hintShown ? "disabled" : ""}>💡 ${escapeHtml(i18n.t("w1_btn_hint"))}</button>
      </div>
      ${tState.hintShown ? `<p class="practice-feedback is-hint">${escapeHtml(task.hint[lang])}</p>` : ""}
    </article>
  `;
}

export function renderWorld1Screen(
  container: HTMLElement,
  snapshot: SessionProgressSnapshot,
  screenState: World1ScreenState,
  i18n: I18nStore,
  callbacks: {
    readonly onRerender: () => void;
    readonly onComplete: (payload: World1CompletePayload) => void;
  },
): void {
  const lang = i18n.getLang();
  const def = getWorld1Level(screenState.levelId);
  const levelMeta = getLevelById(screenState.levelId);
  const worldMeta = getWorldById(levelMeta.worldId);
  const levelProgress = snapshot.levels[screenState.levelId];

  const practiceTaskAnsweredCount = def.practiceTasks.filter(
    (task) => screenState.taskStates[task.id]?.selectedOptionId !== null,
  ).length;
  const anomalyAnswered = Boolean(
    def.cellAnomalyChallenge && screenState.selectedAnomalyCells.size > 0,
  );
  const practiceTotalCount = def.practiceTasks.length + (def.cellAnomalyChallenge ? 1 : 0);
  const practiceAnsweredCount = practiceTaskAnsweredCount + (anomalyAnswered ? 1 : 0);

  const bonusAnsweredCount = def.bonusTasks.filter(
    (task) => screenState.taskStates[task.id]?.selectedOptionId !== null,
  ).length;

  const canComplete =
    screenState.stepper.guideCompleted && practiceAnsweredCount === practiceTotalCount;
  const modeLabel =
    snapshot.activeAttemptMode === "improve"
      ? i18n.t("workspace_mode_improve")
      : i18n.t("workspace_mode_initial");

  const practiceMap = new Map(def.practiceTasks.map((t) => [t.id, t]));
  const bonusMap = new Map(def.bonusTasks.map((t) => [t.id, t]));
  const orderedPractice = screenState.practiceOrder
    .map((id) => practiceMap.get(id))
    .filter((t): t is World1PracticeTask => Boolean(t));
  const orderedBonus = screenState.bonusOrder
    .map((id) => bonusMap.get(id))
    .filter((t): t is World1PracticeTask => Boolean(t));

  const anomalyHtml = def.cellAnomalyChallenge
    ? `
      <div class="workspace-panel">
        <div class="w1-section-head">
          <h3 class="workspace-panel-title">🔍 ${escapeHtml(i18n.t("w1_n05_click_title"))}</h3>
          <span class="badge">${escapeHtml(
            i18n.t("w1_n05_selected_cells", { count: screenState.selectedAnomalyCells.size }),
          )}</span>
        </div>
        <p class="map-popover-desc">${escapeHtml(def.cellAnomalyChallenge.prompt[lang])}</p>
        <table class="w1-mini-table">
          <thead>
            <tr>${def.cellAnomalyChallenge.headers.map((h) => `<th>${escapeHtml(h[lang])}</th>`).join("")}</tr>
          </thead>
          <tbody>
            ${def.cellAnomalyChallenge.rows
              .map(
                (row) => `
                  <tr>
                    ${row.cells
                      .map((cell) => {
                        const selected = screenState.selectedAnomalyCells.has(cell.cellId);
                        return `<td><button type="button" class="anomaly-cell-btn${selected ? " is-selected" : ""}" aria-pressed="${String(selected)}" data-anomaly-cell="${cell.cellId}">${escapeHtml(cell.text[lang])}</button></td>`;
                      })
                      .join("")}
                  </tr>
                `,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `
    : "";

  container.setAttribute("aria-label", i18n.t("workspace_aria"));
  container.innerHTML = `
    <div class="workspace-header">
      <div>
        <div class="workspace-kicker">${worldMeta.icon} ${escapeHtml(formatWorldLabel(worldMeta.id, lang))} · ${escapeHtml(worldMeta.title[lang])} · ${levelMeta.id}</div>
        <h2 class="workspace-title">${escapeHtml(levelMeta.title[lang])}</h2>
        <p class="workspace-desc">${escapeHtml(levelMeta.shortDesc[lang])}</p>
      </div>
      <div class="workspace-pills">
        <span class="badge badge-stars">${escapeHtml(i18n.t("map_popover_best", { stars: levelProgress.bestStars }))}</span>
        <span class="badge">${escapeHtml(modeLabel)}</span>
        <span class="badge">${escapeHtml(
          i18n.t("w1_answered_badge", {
            answered: practiceAnsweredCount,
            total: practiceTotalCount,
          }),
        )}</span>
        <span class="badge">${escapeHtml(i18n.t("w1_hints_badge", { count: screenState.hintsUsed }))}</span>
      </div>
    </div>

    <div id="w1StepperMount"></div>

    <section class="w1-section">
      <div class="w1-section-head">
        <h3 class="workspace-panel-title">${escapeHtml(def.practiceTitle[lang])}</h3>
        <span class="badge">${practiceAnsweredCount}/${practiceTotalCount}</span>
      </div>
      <p class="map-popover-desc">${escapeHtml(def.practiceIntro[lang])}</p>
      ${anomalyHtml}
      <div class="practice-grid">
        ${orderedPractice
          .map((task, idx) =>
            renderTaskCard(
              task,
              idx,
              screenState.taskStates[task.id]!,
              screenState.optionOrderByTask[task.id] ?? task.options.map((o) => o.id),
              i18n,
              false,
            ),
          )
          .join("")}
      </div>
    </section>

    <section class="w1-section">
      <div class="w1-section-head">
        <h3 class="workspace-panel-title">${escapeHtml(def.bonusTitle[lang])}</h3>
        <span class="badge">${bonusAnsweredCount}/${def.bonusTasks.length}</span>
      </div>
      <p class="map-popover-desc">${escapeHtml(def.bonusIntro[lang])}</p>
      <div class="practice-grid">
        ${orderedBonus
          .map((task, idx) =>
            renderTaskCard(
              task,
              idx,
              screenState.taskStates[task.id]!,
              screenState.optionOrderByTask[task.id] ?? task.options.map((o) => o.id),
              i18n,
              true,
            ),
          )
          .join("")}
      </div>
    </section>

    <div class="w1-complete-bar">
      <p class="map-popover-desc">
        ${escapeHtml(
          canComplete
            ? i18n.t("w1_ready_to_grade")
            : i18n.t("w1_complete_requirements"),
        )}
      </p>
      <button type="button" id="completeWorld1Btn" class="btn btn-primary" ${canComplete ? "" : "disabled"}>
        ${escapeHtml(i18n.t("w1_btn_evaluate"))}
      </button>
    </div>
  `;

  const stepperMount = container.querySelector<HTMLElement>("#w1StepperMount")!;
  renderInfographicStepper(
    stepperMount,
    def.visualKind,
    def.steps,
    screenState.stepper,
    i18n,
    callbacks.onRerender,
  );

  // Bind practice + bonus choice buttons (freely editable, zero spoilers)
  const validTaskIds = new Set<string>(
    [...def.practiceTasks, ...def.bonusTasks].map((task) => task.id),
  );

  container.querySelectorAll<HTMLButtonElement>("[data-task-id][data-option-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const taskId = btn.dataset.taskId!;
      const optionId = btn.dataset.optionId!;
      if (!validTaskIds.has(taskId)) return;
      const tState = screenState.taskStates[taskId];
      if (!tState) return;
      tState.selectedOptionId = optionId;
      callbacks.onRerender();
    });
  });

  container.querySelectorAll<HTMLButtonElement>("[data-hint-task]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const taskId = btn.dataset.hintTask!;
      const tState = screenState.taskStates[taskId];
      if (!tState || tState.hintShown) return;
      tState.hintShown = true;
      screenState.hintsUsed++;
      callbacks.onRerender();
    });
  });

  // Bind N05 flat-table anomaly cell selector (freely toggled, evaluated on submit)
  if (def.cellAnomalyChallenge) {
    container.querySelectorAll<HTMLButtonElement>("[data-anomaly-cell]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cid = btn.dataset.anomalyCell!;
        if (screenState.selectedAnomalyCells.has(cid)) {
          screenState.selectedAnomalyCells.delete(cid);
        } else {
          screenState.selectedAnomalyCells.add(cid);
        }
        callbacks.onRerender();
      });
    });
  }

  container.querySelector("#completeWorld1Btn")?.addEventListener("click", () => {
    if (!canComplete) return;

    let practiceCorrectCount = def.practiceTasks.filter((task) =>
      verifyConceptChoice(
        def.id,
        task.id,
        screenState.taskStates[task.id]?.selectedOptionId ?? null,
        task.answerHash,
      ),
    ).length;

    if (def.cellAnomalyChallenge) {
      if (
        verifyAnomalyCellSelection(
          def.id,
          screenState.selectedAnomalyCells,
          def.cellAnomalyChallenge.expectedSelectionHash,
        )
      ) {
        practiceCorrectCount++;
      }
    }

    const bonusCorrectCount = def.bonusTasks.filter((task) =>
      verifyConceptChoice(
        def.id,
        task.id,
        screenState.taskStates[task.id]?.selectedOptionId ?? null,
        task.answerHash,
      ),
    ).length;

    const evaluated = evaluateConceptSubmission({
      guideCompleted: screenState.stepper.guideCompleted,
      practiceCorrectCount,
      practiceTotalCount,
      bonusAnsweredCount,
      bonusCorrectCount,
      bonusTotalCount: def.bonusTasks.length,
      hintsUsed: screenState.hintsUsed,
    });

    const completedMissions = [
      "guide",
      ...(evaluated.passed ? ["practice"] : []),
      ...(evaluated.bonusCompleted ? ["bonus"] : []),
    ];
    const durationSeconds = Math.max(1, Math.round((Date.now() - screenState.startedAtMs) / 1000));

    callbacks.onComplete({
      stars: evaluated.stars,
      failedCount: evaluated.failedCount,
      totalEvaluated: evaluated.totalEvaluated,
      hintsUsed: screenState.hintsUsed,
      revealedSolution: false,
      bonusCompleted: evaluated.bonusCompleted,
      completedMissions,
      durationSeconds,
    });
  });
}
