/**
 * Side panel displaying live missions/milestones progress, bonus badge,
 * progressive hints, and optional reference solution reveal (caps stars at 1★).
 */

import type { I18nStore } from "../i18n/i18nStore";
import type { SqlLevelDefinition } from "../levels/sqlLevelTypes";
import { escapeHtml } from "./html";

export interface MilestonePanelProps {
  readonly def: SqlLevelDefinition;
  readonly milestonesState: Readonly<Record<string, boolean>>;
  readonly revealedHintsCount: number;
  readonly revealedSolution: boolean;
  readonly onRevealHint: () => void;
  readonly onRevealSolution: () => void;
}

export function renderMilestonePanel(
  container: HTMLElement,
  props: MilestonePanelProps,
  i18n: I18nStore,
): void {
  const lang = i18n.getLang();
  const { def, milestonesState, revealedHintsCount, revealedSolution } = props;

  const total = def.missions.length;
  const completed = def.missions.filter((m) => milestonesState[m.id]).length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const itemsHtml = def.missions
    .map((m) => {
      const done = Boolean(milestonesState[m.id]);
      return `
        <li class="milestone-item${done ? " is-done" : ""}${m.isBonus ? " is-bonus" : ""}" data-milestone-id="${escapeHtml(m.id)}">
          <span class="milestone-check" aria-hidden="true">${done ? "✅" : "○"}</span>
          <span class="milestone-label">
            ${m.isBonus ? `<span class="bonus-pill">★ Bonus</span> ` : ""}${escapeHtml(m.label[lang])}
          </span>
        </li>
      `;
    })
    .join("");

  const revealedHints = def.hints.slice(0, revealedHintsCount);
  const hintsHtml =
    revealedHints.length > 0
      ? `<ul class="sql-hints-list">${revealedHints
          .map((hint) => `<li class="practice-feedback is-hint">${escapeHtml(hint[lang])}</li>`)
          .join("")}</ul>`
      : "";

  const hasMoreHints = revealedHintsCount < def.hints.length;
  const headingKey = def.kind === "challenge" ? "sql_milestones_title" : "sql_missions_title";

  const solutionHtml = revealedSolution
    ? `
      <div class="sql-solution-box">
        <div class="sql-solution-warn">${escapeHtml(i18n.t("sql_solution_cap_note"))}</div>
        <pre class="sql-solution-code">${escapeHtml(def.referenceSolutionSql)}</pre>
      </div>
    `
    : "";

  container.innerHTML = `
    <div class="milestone-card">
      <div class="milestone-head">
        <h3 class="workspace-panel-title">${escapeHtml(i18n.t(headingKey))}</h3>
        <span class="badge badge-stars" data-milestone-counter>${completed}/${total}</span>
      </div>
      <div class="milestone-progress-track" aria-hidden="true">
        <div class="milestone-progress-fill" style="width:${pct}%;"></div>
      </div>
      <ul class="milestone-list">${itemsHtml}</ul>

      <div class="milestone-tools">
        <button type="button" class="btn btn-secondary btn-sm" id="sqlHintBtn" ${hasMoreHints ? "" : "disabled"}>
          💡 ${escapeHtml(
            i18n.t("sql_btn_hint", {
              used: revealedHintsCount,
              total: def.hints.length,
            }),
          )}
        </button>
        <button type="button" class="btn btn-secondary btn-sm" id="sqlRevealBtn" ${revealedSolution ? "disabled" : ""}>
          👁 ${escapeHtml(i18n.t("sql_btn_reveal_solution"))}
        </button>
      </div>

      ${hintsHtml}
      ${solutionHtml}
    </div>
  `;

  container.querySelector("#sqlHintBtn")?.addEventListener("click", () => {
    if (hasMoreHints) props.onRevealHint();
  });
  container.querySelector("#sqlRevealBtn")?.addEventListener("click", () => {
    if (!revealedSolution) props.onRevealSolution();
  });
}
