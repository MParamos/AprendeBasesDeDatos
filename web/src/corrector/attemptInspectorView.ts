/**
 * Expandable per-student attempt inspector rendered inside `/corrector`.
 * Displays the 5 World cards, challenge milestones, forensic alerts,
 * level-by-level `Attempt 1..N` SQL logs (highlighting external pastes),
 * embedded `.txt` report download, and private teacher notes.
 */

import {
  ALL_WORLD_IDS,
  LEVELS,
  WORLDS,
  formatWorldLabel,
} from "../../../shared/curriculumManifest";
import {
  allWarnings,
  formatDuration,
  type GradedSubmissionOk,
} from "../domain/batchTypes";
import type { SupportedLang } from "../domain/types";
import { escapeHtml } from "../ui/html";
import { formatCorrectorWarning, tCorrector } from "./correctorI18n";

export function renderAttemptInspectorHtml(
  sub: GradedSubmissionOk,
  lang: SupportedLang,
): string {
  const chosenWorlds = sub.selectedWorlds ?? ALL_WORLD_IDS;
  const chosenWorldSet = new Set(chosenWorlds);
  const worldsHtml = sub.starsByWorld
    .filter((entry) => chosenWorldSet.has(entry.worldId))
    .map((entry) => {
      const worldMeta = WORLDS.find((w) => w.id === entry.worldId)!;
      const pct = Math.round((entry.earned / entry.max) * 100);
      return `
        <div class="inspector-world-card">
          <div class="inspector-world-head">
            <span>${worldMeta.icon} ${escapeHtml(formatWorldLabel(worldMeta.id, lang))} · ${escapeHtml(worldMeta.title[lang])}</span>
            <strong>${entry.earned}/${entry.max} ★</strong>
          </div>
          <div class="milestone-progress-track">
            <div class="milestone-progress-fill" style="width:${pct}%;"></div>
          </div>
        </div>
      `;
    })
    .join("");
  const chosenWorldsLabel = chosenWorlds.map((w) => formatWorldLabel(w, lang)).join(", ");

  const challengesHtml = sub.challenges
    .map(
      (ch) =>
        `<span class="badge badge-stars">${ch.levelId}: ${ch.done}/${ch.total}</span>`,
    )
    .join("");

  const warnings = allWarnings(sub);
  const alertsHtml =
    warnings.length === 0
      ? `<p class="inspector-muted">${escapeHtml(tCorrector(lang, "inspector_no_alerts"))}</p>`
      : `<ul class="inspector-alert-list">${warnings
          .map(
            (w) =>
              `<li class="inspector-alert-item is-${w.severity}">${escapeHtml(formatCorrectorWarning(lang, w))}</li>`,
          )
          .join("")}</ul>`;

  const levelAccordions = LEVELS.map((meta) => {
    const state = sub.levels[meta.id];
    const attempts = state?.attempts ?? [];
    if (attempts.length === 0) return "";

    const attemptsHtml = attempts
      .map((att) => {
        const modeText =
          att.mode === "branch_reset"
            ? tCorrector(lang, "mode_branch_reset")
            : att.mode === "improve"
              ? tCorrector(lang, "mode_improve")
              : tCorrector(lang, "mode_initial");
        const sqlHtml =
          att.sqlEntries.length === 0
            ? `<p class="inspector-muted">${escapeHtml(tCorrector(lang, "inspector_no_sql"))}</p>`
            : `<ul class="inspector-sql-list">${att.sqlEntries
                .map((entry) => {
                  const extBadge = entry.pasteMeta?.isExternal
                    ? `<span class="paste-ext-tag">${escapeHtml(
                        tCorrector(lang, "inspector_ext_paste_tag", {
                          chars: entry.pasteMeta.pastedChars,
                        }),
                      )}</span>`
                    : "";
                  const statusCls = entry.ok ? "is-sql-ok" : "is-sql-err";
                  return `<li class="inspector-sql-item ${statusCls}"><code>${escapeHtml(entry.sql)}</code>${extBadge}</li>`;
                })
                .join("")}</ul>`;

        const flags: string[] = [];
        if (att.revealedSolution) {
          flags.push(
            `<span class="badge badge-danger">${escapeHtml(tCorrector(lang, "inspector_solution_revealed"))}</span>`,
          );
        }
        if (att.criticalErrors.length > 0) {
          flags.push(
            `<span class="badge badge-danger">${escapeHtml(
              tCorrector(lang, "inspector_critical_errors", {
                errors: att.criticalErrors.join(", "),
              }),
            )}</span>`,
          );
        }

        return `
          <div class="inspector-attempt-card">
            <div class="inspector-attempt-head">
              <strong>${escapeHtml(
                tCorrector(lang, "inspector_attempt_meta", {
                  num: att.attemptNumber,
                  mode: modeText,
                  stars: att.stars,
                  duration: formatDuration(att.durationSeconds),
                  hints: att.hintsUsed,
                }),
              )}</strong>
              <span class="inspector-attempt-ts">${escapeHtml(att.finishedAtIso)}</span>
              ${flags.join("")}
            </div>
            ${sqlHtml}
          </div>
        `;
      })
      .join("");

    return `
      <details class="inspector-level-accordion">
        <summary>
          <span><strong>${meta.id}</strong> · ${escapeHtml(meta.title[lang])}</span>
          <span class="badge">${state?.bestStars ?? 0}/3 ★ · ${attempts.length}</span>
        </summary>
        <div class="inspector-level-body">${attemptsHtml}</div>
      </details>
    `;
  })
    .filter(Boolean)
    .join("");

  return `
    <div class="inspector-panel">
      <div class="inspector-meta-bar">
        <span>${escapeHtml(
          tCorrector(lang, "inspector_resumed_meta", {
            count: sub.resumedCount,
            lang: sub.lang.toUpperCase(),
          }),
        )}</span>
        <span class="badge">${escapeHtml(
          tCorrector(lang, "inspector_selected_worlds", { worlds: chosenWorldsLabel }),
        )}</span>
        <span class="inspector-sha">SHA-256: <code>${escapeHtml(sub.zipSha256.slice(0, 16))}…</code></span>
        ${
          sub.embeddedReportText
            ? `<button type="button" class="btn btn-secondary btn-sm" data-download-report="${escapeHtml(sub.id)}">📄 ${escapeHtml(tCorrector(lang, "inspector_download_report"))}</button>`
            : ""
        }
      </div>

      <section>
        <h4 class="inspector-heading">${escapeHtml(tCorrector(lang, "inspector_worlds_title"))}</h4>
        <div class="inspector-worlds-grid">${worldsHtml}</div>
      </section>

      <section>
        <h4 class="inspector-heading">${escapeHtml(tCorrector(lang, "inspector_challenges_title"))}</h4>
        <div class="workspace-pills">${challengesHtml}</div>
      </section>

      <section>
        <h4 class="inspector-heading">${escapeHtml(tCorrector(lang, "inspector_alerts_title"))}</h4>
        ${alertsHtml}
      </section>

      <section>
        <h4 class="inspector-heading">${escapeHtml(tCorrector(lang, "inspector_attempts_title"))}</h4>
        ${
          levelAccordions ||
          `<p class="inspector-muted">${escapeHtml(tCorrector(lang, "inspector_no_attempts"))}</p>`
        }
      </section>

      <section>
        <label class="inspector-heading" for="notes-${escapeHtml(sub.id)}">${escapeHtml(
          tCorrector(lang, "inspector_notes_label"),
        )}</label>
        <textarea
          id="notes-${escapeHtml(sub.id)}"
          class="inspector-notes-input"
          rows="2"
          data-notes-input="${escapeHtml(sub.id)}"
          placeholder="${escapeHtml(tCorrector(lang, "inspector_notes_placeholder"))}"
        >${escapeHtml(sub.teacherNotes)}</textarea>
      </section>
    </div>
  `;
}
