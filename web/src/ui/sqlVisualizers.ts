/**
 * Interactive discrete-step SQL visualizers for Worlds 4 and 5:
 * - `group_by_buckets` (N21): raw rows -> color-coded buckets -> collapsed aggregates
 * - `where_vs_having_order` (N22): 7-stage SQL execution order pipeline
 * - `fk_schema_diagram` (N24): PK/FK relational schema & orphan rejection
 * - `inner_join_matcher` (N25): key-matching pairs vs. excluded unmatched rows
 * - `left_join_null_diff` (N26): INNER JOIN vs. LEFT JOIN NULL preservation & COUNT(col)
 */

import type { I18nStore } from "../i18n/i18nStore";
import type { SqlVisualizerKind } from "../levels/sqlLevelTypes";
import { escapeHtml } from "./html";

export interface SqlVisualizerState {
  expanded: boolean;
  stepIdx: number;
  mode: string;
}

export function createInitialVisualizerState(kind?: SqlVisualizerKind): SqlVisualizerState {
  return {
    expanded: Boolean(kind),
    stepIdx: 0,
    mode:
      kind === "group_by_buckets"
        ? "equipo"
        : kind === "left_join_null_diff"
          ? "left"
          : "default",
  };
}

interface SampleMatchRow {
  readonly jugador: string;
  readonly equipo: string;
  readonly mapa: string;
  readonly puntos: number;
  readonly bucketClass: string;
}

const GROUP_SAMPLE_ROWS: readonly SampleMatchRow[] = [
  { jugador: "Esther Colero", equipo: "Pixel Wolves", mapa: "SkyVault", puntos: 84, bucketClass: "is-bucket-a" },
  { jugador: "Aitor Tilla", equipo: "Pixel Wolves", mapa: "CyberDock", puntos: 76, bucketClass: "is-bucket-a" },
  { jugador: "Armando Bronca", equipo: "Neon Falcons", mapa: "SkyVault", puntos: 72, bucketClass: "is-bucket-b" },
  { jugador: "Elba Lazo", equipo: "Neon Falcons", mapa: "LavaCore", puntos: 64, bucketClass: "is-bucket-b" },
  { jugador: "Zoila Guerra", equipo: "Turbo Cobras", mapa: "CyberDock", puntos: 56, bucketClass: "is-bucket-c" },
  { jugador: "Helen Chufe", equipo: "Turbo Cobras", mapa: "LavaCore", puntos: 60, bucketClass: "is-bucket-c" },
];

function renderGroupByBuckets(state: SqlVisualizerState, i18n: I18nStore): string {
  const groupCol: "equipo" | "mapa" = state.mode === "mapa" ? "mapa" : "equipo";
  const step = Math.max(0, Math.min(2, state.stepIdx));

  const groups = new Map<string, SampleMatchRow[]>();
  for (const row of GROUP_SAMPLE_ROWS) {
    const key = groupCol === "equipo" ? row.equipo : row.mapa;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const bucketEntries = [...groups.entries()];
  const bodyHtml =
    step === 0
      ? `
        <div class="live-table-scroll">
          <table class="sql-data-table">
            <thead><tr><th>jugador</th><th>equipo</th><th>mapa</th><th>puntos</th></tr></thead>
            <tbody>
              ${GROUP_SAMPLE_ROWS.map(
                (r) =>
                  `<tr><td>${escapeHtml(r.jugador)}</td><td>${escapeHtml(r.equipo)}</td><td>${escapeHtml(r.mapa)}</td><td>${r.puntos}</td></tr>`,
              ).join("")}
            </tbody>
          </table>
        </div>
      `
      : step === 1
        ? `
          <div class="viz-buckets-grid">
            ${bucketEntries
              .map(
                ([key, rows], idx) => `
                  <div class="viz-bucket viz-bucket--${idx % 3}">
                    <div class="viz-bucket-head">${escapeHtml(groupCol)}: <strong>${escapeHtml(key)}</strong></div>
                    <ul class="viz-bucket-list">
                      ${rows
                        .map(
                          (r) =>
                            `<li>${escapeHtml(r.jugador)} · <span>${r.puntos} pts</span></li>`,
                        )
                        .join("")}
                    </ul>
                  </div>
                `,
              )
              .join("")}
          </div>
        `
        : `
          <div class="live-table-scroll">
            <table class="sql-data-table">
              <thead><tr><th>${escapeHtml(groupCol)}</th><th>COUNT(*)</th><th>AVG(puntos)</th></tr></thead>
              <tbody>
                ${bucketEntries
                  .map(([key, rows], idx) => {
                    const avg = Math.round(
                      (rows.reduce((sum, r) => sum + r.puntos, 0) / rows.length) * 10,
                    ) / 10;
                    return `<tr class="viz-row-matched viz-row-bucket--${idx % 3}"><td><strong>${escapeHtml(key)}</strong></td><td>${rows.length}</td><td>${avg}</td></tr>`;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        `;

  return `
    <div class="viz-controls-row">
      <div class="viz-step-bar">
        <button type="button" class="stepper-pill${step === 0 ? " is-active" : ""}" data-viz-step="0">1. ${escapeHtml(i18n.t("viz_gb_step_raw"))}</button>
        <button type="button" class="stepper-pill${step === 1 ? " is-active" : ""}" data-viz-step="1">2. ${escapeHtml(i18n.t("viz_gb_step_buckets"))}</button>
        <button type="button" class="stepper-pill${step === 2 ? " is-active" : ""}" data-viz-step="2">3. ${escapeHtml(i18n.t("viz_gb_step_collapse"))}</button>
      </div>
      <div class="viz-mode-bar">
        <span class="viz-mode-label">${escapeHtml(i18n.t("viz_gb_group_by"))}:</span>
        <button type="button" class="btn btn-sm ${groupCol === "equipo" ? "btn-primary" : "btn-secondary"}" data-viz-mode="equipo">equipo</button>
        <button type="button" class="btn btn-sm ${groupCol === "mapa" ? "btn-primary" : "btn-secondary"}" data-viz-mode="mapa">mapa</button>
      </div>
    </div>
    ${bodyHtml}
    <p class="viz-callout">${escapeHtml(i18n.t(step === 0 ? "viz_gb_cap_raw" : step === 1 ? "viz_gb_cap_buckets" : "viz_gb_cap_collapse"))}</p>
  `;
}

function renderWhereVsHaving(state: SqlVisualizerState, i18n: I18nStore): string {
  const step = Math.max(0, Math.min(6, state.stepIdx));
  const stages = [
    { clause: "1. FROM", key: "viz_wh_s1" },
    { clause: "2. WHERE", key: "viz_wh_s2" },
    { clause: "3. GROUP BY", key: "viz_wh_s3" },
    { clause: "4. HAVING", key: "viz_wh_s4" },
    { clause: "5. SELECT", key: "viz_wh_s5" },
    { clause: "6. ORDER BY", key: "viz_wh_s6" },
    { clause: "7. LIMIT", key: "viz_wh_s7" },
  ] as const;

  const activeStage = stages[step]!;

  return `
    <div class="viz-pipeline" role="tablist">
      ${stages
        .map(
          (stage, idx) =>
            `<button type="button" class="viz-pipeline-stage${idx === step ? " is-active" : ""}${idx < step ? " is-done" : ""}" data-viz-step="${idx}" role="tab" aria-selected="${String(idx === step)}">${stage.clause}</button>`,
        )
        .join("")}
    </div>
    <div class="stepper-caption">
      <div class="workspace-panel-title">${activeStage.clause}</div>
      <p class="map-popover-desc">${escapeHtml(i18n.t(activeStage.key))}</p>
    </div>
    <div class="viz-callout viz-callout--warn">
      ${escapeHtml(i18n.t("viz_wh_misuse_warning"))}
    </div>
  `;
}

function renderFkSchemaDiagram(state: SqlVisualizerState, i18n: I18nStore): string {
  const step = Math.max(0, Math.min(2, state.stepIdx));
  return `
    <div class="viz-step-bar">
      <button type="button" class="stepper-pill${step === 0 ? " is-active" : ""}" data-viz-step="0">1. ${escapeHtml(i18n.t("viz_fk_step_parent"))}</button>
      <button type="button" class="stepper-pill${step === 1 ? " is-active" : ""}" data-viz-step="1">2. ${escapeHtml(i18n.t("viz_fk_step_child"))}</button>
      <button type="button" class="stepper-pill${step === 2 ? " is-active" : ""}" data-viz-step="2">3. ${escapeHtml(i18n.t("viz_fk_step_orphan"))}</button>
    </div>
    <div class="viz-er-grid">
      <div class="viz-er-table${step === 0 ? " is-active" : ""}">
        <div class="viz-er-title">autores</div>
        <div class="viz-er-col"><span class="schema-flag">PK</span> id INTEGER</div>
        <div class="viz-er-col">nombre TEXT NOT NULL</div>
        <div class="viz-er-col">pais TEXT NOT NULL</div>
      </div>
      <div class="viz-er-arrow">◀── 1 : N ──</div>
      <div class="viz-er-table${step === 1 ? " is-active" : ""}">
        <div class="viz-er-title">libros</div>
        <div class="viz-er-col"><span class="schema-flag">PK</span> id INTEGER</div>
        <div class="viz-er-col">titulo TEXT NOT NULL</div>
        <div class="viz-er-col${step === 1 || step === 2 ? " viz-er-col--fk" : ""}"><span class="schema-flag">FK</span> autor_id → autores(id)</div>
      </div>
      <div class="viz-er-arrow">◀── N : M ──▶</div>
      <div class="viz-er-table${step === 1 ? " is-active" : ""}">
        <div class="viz-er-title">prestamos</div>
        <div class="viz-er-col"><span class="schema-flag">PK</span> id INTEGER</div>
        <div class="viz-er-col"><span class="schema-flag">FK</span> socio_id → socios(id)</div>
        <div class="viz-er-col"><span class="schema-flag">FK</span> libro_id → libros(id)</div>
      </div>
    </div>
    <p class="viz-callout${step === 2 ? " viz-callout--warn" : ""}">
      ${escapeHtml(i18n.t(step === 0 ? "viz_fk_cap_parent" : step === 1 ? "viz_fk_cap_child" : "viz_fk_cap_orphan"))}
    </p>
  `;
}

function renderInnerJoinMatcher(state: SqlVisualizerState, i18n: I18nStore): string {
  const step = Math.max(0, Math.min(2, state.stepIdx));
  const authors = [
    { id: 1, nombre: "Ana Crónica", matched: true },
    { id: 2, nombre: "Ernesto Tirado", matched: true },
    { id: 5, nombre: "Zacaría Flores", matched: false },
  ];
  const books = [
    { id: 10, titulo: "Historia del Bit", autor_id: 1 },
    { id: 11, titulo: "SQL Relacional", autor_id: 2 },
  ];

  return `
    <div class="viz-step-bar">
      <button type="button" class="stepper-pill${step === 0 ? " is-active" : ""}" data-viz-step="0">1. ${escapeHtml(i18n.t("viz_ij_step_tables"))}</button>
      <button type="button" class="stepper-pill${step === 1 ? " is-active" : ""}" data-viz-step="1">2. ${escapeHtml(i18n.t("viz_ij_step_match"))}</button>
      <button type="button" class="stepper-pill${step === 2 ? " is-active" : ""}" data-viz-step="2">3. ${escapeHtml(i18n.t("viz_ij_step_result"))}</button>
    </div>
    <div class="viz-join-grid">
      <div class="viz-er-table">
        <div class="viz-er-title">autores (a)</div>
        ${authors
          .map((a) => {
            const cls =
              step === 0
                ? ""
                : a.matched
                  ? "viz-row-matched"
                  : step === 2
                    ? "viz-row-dimmed"
                    : "viz-row-unmatched";
            return `<div class="viz-join-row ${cls}"><strong>${a.id}</strong> · ${escapeHtml(a.nombre)}</div>`;
          })
          .join("")}
      </div>
      <div class="viz-er-arrow">${step >= 1 ? "a.id = l.autor_id" : "⟷"}</div>
      <div class="viz-er-table">
        <div class="viz-er-title">libros (l)</div>
        ${books
          .map(
            (b) =>
              `<div class="viz-join-row ${step >= 1 ? "viz-row-matched" : ""}"><strong>autor_id=${b.autor_id}</strong> · ${escapeHtml(b.titulo)}</div>`,
          )
          .join("")}
      </div>
    </div>
    <p class="viz-callout">${escapeHtml(i18n.t(step === 0 ? "viz_ij_cap_tables" : step === 1 ? "viz_ij_cap_match" : "viz_ij_cap_result"))}</p>
  `;
}

function renderLeftJoinNullDiff(state: SqlVisualizerState, i18n: I18nStore): string {
  const isLeft = state.mode !== "inner";
  return `
    <div class="viz-controls-row">
      <div class="viz-mode-bar">
        <button type="button" class="btn btn-sm ${!isLeft ? "btn-primary" : "btn-secondary"}" data-viz-mode="inner">INNER JOIN</button>
        <button type="button" class="btn btn-sm ${isLeft ? "btn-primary" : "btn-secondary"}" data-viz-mode="left">LEFT JOIN</button>
      </div>
    </div>
    <div class="live-table-scroll">
      <table class="sql-data-table">
        <thead><tr><th>a.nombre</th><th>l.id</th><th>l.titulo</th></tr></thead>
        <tbody>
          <tr class="viz-row-matched"><td>Ana Crónica</td><td>10</td><td>Historia del Bit</td></tr>
          <tr class="viz-row-matched"><td>Ernesto Tirado</td><td>11</td><td>SQL Relacional</td></tr>
          ${
            isLeft
              ? `<tr class="viz-row-null-kept"><td>Zacaría Flores</td><td><span class="sql-null-pill">NULL</span></td><td><span class="sql-null-pill">NULL</span></td></tr>`
              : `<tr class="viz-row-dimmed"><td colspan="3">${escapeHtml(i18n.t("viz_lj_dropped_row"))}</td></tr>`
          }
        </tbody>
      </table>
    </div>
    <div class="viz-callout${isLeft ? "" : " viz-callout--warn"}">
      ${escapeHtml(i18n.t(isLeft ? "viz_lj_cap_left" : "viz_lj_cap_inner"))}
    </div>
    <div class="viz-callout viz-callout--warn">
      ${escapeHtml(i18n.t("viz_lj_count_trap"))}
    </div>
  `;
}

export function renderSqlVisualizer(
  container: HTMLElement,
  kind: SqlVisualizerKind,
  state: SqlVisualizerState,
  i18n: I18nStore,
  onMutate: () => void,
): void {
  const titleKey =
    kind === "group_by_buckets"
      ? "viz_gb_title"
      : kind === "where_vs_having_order"
        ? "viz_wh_title"
        : kind === "fk_schema_diagram"
          ? "viz_fk_title"
          : kind === "inner_join_matcher"
            ? "viz_ij_title"
            : "viz_lj_title";

  let innerHtml = "";
  if (state.expanded) {
    switch (kind) {
      case "group_by_buckets":
        innerHtml = renderGroupByBuckets(state, i18n);
        break;
      case "where_vs_having_order":
        innerHtml = renderWhereVsHaving(state, i18n);
        break;
      case "fk_schema_diagram":
        innerHtml = renderFkSchemaDiagram(state, i18n);
        break;
      case "inner_join_matcher":
        innerHtml = renderInnerJoinMatcher(state, i18n);
        break;
      case "left_join_null_diff":
        innerHtml = renderLeftJoinNullDiff(state, i18n);
        break;
    }
  }

  container.innerHTML = `
    <div class="sql-viz-card" data-viz-kind="${escapeHtml(kind)}">
      <div class="sql-intro-head">
        <strong>🧪 ${escapeHtml(i18n.t(titleKey))}</strong>
        <button type="button" class="btn btn-secondary btn-sm" id="toggleSqlVizBtn">
          ${escapeHtml(state.expanded ? i18n.t("viz_collapse") : i18n.t("viz_expand"))}
        </button>
      </div>
      ${innerHtml}
    </div>
  `;

  container.querySelector("#toggleSqlVizBtn")?.addEventListener("click", () => {
    state.expanded = !state.expanded;
    onMutate();
  });
  container.querySelectorAll<HTMLButtonElement>("[data-viz-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.stepIdx = Number(btn.dataset.vizStep);
      onMutate();
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-viz-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.vizMode;
      if (mode) {
        state.mode = mode;
        onMutate();
      }
    });
  });
}
