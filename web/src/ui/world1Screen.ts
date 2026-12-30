/**
 * Interactive World 1 screen renderer (`N01`–`N07`) in blind evaluation mode.
 *
 * Combines the declarative `infographicStepper`, optional flat-table anomaly
 * cell-click detector (`N05`), interactive practice tasks, optional Hint toggles,
 * and Bonus tasks (3rd star). Never reveals correctness, explanations, or
 * solutions while playing; all answers are evaluated together on submit via
 * `evaluateConceptSubmission`.
 */

import { getLevelById, getWorldById } from "../../../shared/curriculumManifest";
import { evaluateConceptSubmission } from "../domain/starsEvaluator";
import type { SessionProgressSnapshot } from "../domain/types";
import type { I18nStore } from "../i18n/i18nStore";
import { getWorld1Level } from "../levels/world1";
import type { World1LevelId, World1PracticeTask } from "../levels/world1/types";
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

export function createInitialWorld1State(levelId: World1LevelId): World1ScreenState {
  const def = getWorld1Level(levelId);
  const taskStates: Record<string, World1TaskState> = {};
  for (const task of [...def.practiceTasks, ...def.bonusTasks]) {
    taskStates[task.id] = {
      selectedOptionId: null,
      hintShown: false,
    };
  }
  return {
    levelId,
    startedAtMs: Date.now(),
    stepper: createInitialStepperState(def.steps),
    taskStates,
    selectedAnomalyCells: new Set<string>(),
    hintsUsed: 0,
  };
}

function renderTaskCard(
  task: World1PracticeTask,
  idx: number,
  tState: World1TaskState,
  i18n: I18nStore,
  isBonus: boolean,
): string {
  const lang = i18n.getLang();
  const optionsHtml = task.options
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
        <div class="workspace-kicker">${worldMeta.icon} ${worldMeta.id} · ${escapeHtml(worldMeta.title[lang])} · ${levelMeta.id}</div>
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
        ${def.practiceTasks
          .map((task, idx) => renderTaskCard(task, idx, screenState.taskStates[task.id]!, i18n, false))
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
        ${def.bonusTasks
          .map((task, idx) => renderTaskCard(task, idx, screenState.taskStates[task.id]!, i18n, true))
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

    let practiceCorrectCount = def.practiceTasks.filter(
      (task) => screenState.taskStates[task.id]?.selectedOptionId === task.correctOptionId,
    ).length;

    if (def.cellAnomalyChallenge) {
      const anomalyIds = new Set<string>();
      for (const row of def.cellAnomalyChallenge.rows) {
        for (const cell of row.cells) {
          if (cell.isAnomaly) anomalyIds.add(cell.cellId);
        }
      }
      const exactMatch =
        screenState.selectedAnomalyCells.size === anomalyIds.size &&
        [...anomalyIds].every((id) => screenState.selectedAnomalyCells.has(id));
      if (exactMatch) practiceCorrectCount++;
    }

    const bonusCorrectCount = def.bonusTasks.filter(
      (task) => screenState.taskStates[task.id]?.selectedOptionId === task.correctOptionId,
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
