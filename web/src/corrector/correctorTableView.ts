/**
 * KPI strip, filter-chip counters, and grading table renderer for `/corrector`.
 */

import {
  allWarnings,
  formatDuration,
  getFilterCounts,
  summarizeBatch,
  type GradedSubmission,
} from "../domain/batchGrader";
import type { SupportedLang } from "../domain/types";
import { escapeHtml } from "../ui/html";
import { renderAttemptInspectorHtml } from "./attemptInspectorView";
import type { CorrectorController } from "./correctorController";
import { formatCorrectorWarning, tCorrector } from "./correctorI18n";

export interface TableViewRefs {
  readonly summaryStrip: HTMLElement;
  readonly emptyState: HTMLElement;
  readonly tableWrapper: HTMLElement;
  readonly headRow: HTMLElement;
  readonly body: HTMLElement;
  readonly filterChips: NodeListOf<HTMLButtonElement>;
}

export function renderCorrectorTableView(
  refs: TableViewRefs,
  controller: CorrectorController,
  lang: SupportedLang,
): void {
  const allSubs = controller.getAllSubmissions();
  const visible = controller.getVisibleSubmissions();
  const summary = summarizeBatch(allSubs);
  const counts = getFilterCounts(allSubs);
  const activeFilter = controller.getFilter();

  refs.filterChips.forEach((chip) => {
    const f = chip.dataset.filter;
    chip.classList.toggle("is-active", f === activeFilter);
    if (f === "all") chip.textContent = tCorrector(lang, "filter_all", { count: counts.all });
    if (f === "completed100") {
      chip.textContent = tCorrector(lang, "filter_completed", { count: counts.completed100 });
    }
    if (f === "warnings") {
      chip.textContent = tCorrector(lang, "filter_warnings", { count: counts.warnings });
    }
    if (f === "errors") {
      chip.textContent = tCorrector(lang, "filter_errors", { count: counts.errors });
    }
  });

  refs.summaryStrip.innerHTML = `
    <div class="kpi-card">
      <span class="kpi-label">${escapeHtml(tCorrector(lang, "kpi_total"))}</span>
      <span class="kpi-value">${summary.total}</span>
      <span class="kpi-sub">${escapeHtml(
        tCorrector(lang, "kpi_valid_sub", {
          valid: summary.validCount,
          errors: summary.errorCount,
        }),
      )}</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">${escapeHtml(tCorrector(lang, "kpi_completed"))}</span>
      <span class="kpi-value kpi-value--good">${summary.completed100Count}</span>
      <span class="kpi-sub">${escapeHtml(tCorrector(lang, "kpi_completed_sub"))}</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">${escapeHtml(tCorrector(lang, "kpi_alerts"))}</span>
      <span class="kpi-value${summary.warningCount > 0 ? " kpi-value--warn" : ""}">${summary.warningCount}</span>
      <span class="kpi-sub">${escapeHtml(tCorrector(lang, "kpi_alerts_sub"))}</span>
    </div>
    <div class="kpi-card">
      <span class="kpi-label">${escapeHtml(tCorrector(lang, "kpi_avg_grade"))}</span>
      <span class="kpi-value">${summary.avgScoreAll !== null ? summary.avgScoreAll.toFixed(2) : "—"}</span>
      <span class="kpi-sub">${escapeHtml(tCorrector(lang, "kpi_avg_sub"))}</span>
    </div>
  `;

  refs.headRow.innerHTML = `
    <th class="col-label">${escapeHtml(tCorrector(lang, "th_label"))}</th>
    <th class="col-progress">${escapeHtml(tCorrector(lang, "th_progress"))}</th>
    <th class="col-score">${escapeHtml(tCorrector(lang, "th_score"))}</th>
    <th class="col-activity">${escapeHtml(tCorrector(lang, "th_activity"))}</th>
    <th class="col-alerts">${escapeHtml(tCorrector(lang, "th_alerts"))}</th>
    <th class="col-actions">${escapeHtml(tCorrector(lang, "th_actions"))}</th>
  `;

  if (allSubs.length === 0) {
    refs.emptyState.classList.remove("is-hidden");
    refs.tableWrapper.classList.add("is-hidden");
    refs.body.innerHTML = "";
    return;
  }

  refs.emptyState.classList.add("is-hidden");
  refs.tableWrapper.classList.remove("is-hidden");

  refs.body.innerHTML = visible.map((sub: GradedSubmission) => renderRow(sub, controller, lang)).join("");
}

function renderRow(
  sub: GradedSubmission,
  controller: CorrectorController,
  lang: SupportedLang,
): string {
  const expanded = controller.isExpanded(sub.id);

  if (sub.status === "error") {
    return `
      <tr class="submission-row is-error-row" data-sub-id="${escapeHtml(sub.id)}">
        <td>
          <input type="text" class="label-inline-input" data-label-input="${escapeHtml(sub.id)}" value="${escapeHtml(sub.teacherLabel)}" />
          <div class="sub-file-meta">${escapeHtml(sub.fileName)}</div>
        </td>
        <td>—</td>
        <td><strong>0.00</strong></td>
        <td>—</td>
        <td>
          <span class="badge badge-danger">${escapeHtml(tCorrector(lang, "status_error"))}</span>
          <div class="sub-file-meta">${escapeHtml(sub.errorMessage)}</div>
        </td>
        <td>
          <button type="button" class="btn btn-secondary btn-sm" data-remove-sub="${escapeHtml(sub.id)}">${escapeHtml(tCorrector(lang, "btn_remove"))}</button>
        </td>
      </tr>
    `;
  }

  const warnings = allWarnings(sub);
  const integrityBadge = sub.integrityValid
    ? `<span class="badge badge-stars">${escapeHtml(tCorrector(lang, "status_ok"))}</span>`
    : `<span class="badge badge-danger">${escapeHtml(tCorrector(lang, "status_altered"))}</span>`;

  const warningChips = warnings
    .map(
      (w) =>
        `<span class="alert-chip is-${w.severity}" title="${escapeHtml(formatCorrectorWarning(lang, w))}">${escapeHtml(w.code)}</span>`,
    )
    .join("");

  const activity = tCorrector(lang, "activity_line", {
    cmds: sub.totalSqlCommands,
    attempts: sub.totalAttempts,
    paste: sub.externalPasteRatioPct,
    dur: formatDuration(sub.durationSeconds),
  });

  return `
    <tr class="submission-row${warnings.some((w) => w.severity === "error") ? " is-error-row" : ""}" data-sub-id="${escapeHtml(sub.id)}">
      <td>
        <input type="text" class="label-inline-input" data-label-input="${escapeHtml(sub.id)}" value="${escapeHtml(sub.teacherLabel)}" />
        <div class="sub-file-meta">${escapeHtml(`${sub.student.firstName} ${sub.student.lastName}${sub.student.group ? ` · ${sub.student.group}` : ""} · ${sub.fileName}`)}</div>
      </td>
      <td>
        <div class="progress-cell-main"><strong>${sub.totalStars}/${sub.maxStars} ★</strong> · ${sub.totalChallengeMilestones}/${sub.maxChallengeMilestones}</div>
        <div class="milestone-progress-track">
          <div class="milestone-progress-fill" style="width:${sub.percent}%;"></div>
        </div>
      </td>
      <td><strong class="score-value">${sub.scoreOutOf10.toFixed(2)}</strong></td>
      <td class="activity-cell">${escapeHtml(activity)}</td>
      <td>
        <div class="alerts-cell">${integrityBadge}${warningChips}</div>
      </td>
      <td class="actions-cell">
        <button type="button" class="btn btn-primary btn-sm" data-toggle-expand="${escapeHtml(sub.id)}">
          ${escapeHtml(tCorrector(lang, expanded ? "btn_hide" : "btn_inspect"))}
        </button>
        <button type="button" class="btn btn-secondary btn-sm" data-remove-sub="${escapeHtml(sub.id)}">
          ${escapeHtml(tCorrector(lang, "btn_remove"))}
        </button>
      </td>
    </tr>
    ${
      expanded
        ? `<tr class="inspector-row" data-inspector-for="${escapeHtml(sub.id)}"><td colspan="6">${renderAttemptInspectorHtml(sub, lang)}</td></tr>`
        : ""
    }
  `;
}
