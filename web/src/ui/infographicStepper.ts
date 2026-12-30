/**
 * Declarative step-by-step infographic engine (`steps[]`), structured to allow
 * plugging in synchronized TTS narration in v2 without rewriting UI or content.
 *
 * Includes interactive visualizations for all 7 World 1 levels:
 * - `chaos_vs_db`: unstructured text vs. table + live mini-locator widget
 * - `dbms_layers`: interactive SVG architecture diagram
 * - `multi_model_sync`: 4-model synced viewer (Relational, Document, KV, Graph)
 * - `engine_cards`: side-by-side cards (PostgreSQL, MySQL, MariaDB, SQLite, MongoDB, Firebase)
 * - `flat_table_anomalies`: flat-table redundancy & normalized split preview
 * - `codd_rules_grid`: all 13 rules (R0–R12) grouped into 4 visual blocks
 * - `anatomy_btree_crud`: 3-tab panel (Anatomy, live Full Scan vs. B-Tree simulator, CRUD wheel)
 */

import type { SupportedLang } from "../domain/types";
import type { I18nStore } from "../i18n/i18nStore";
import type { InfographicStep, VisualKind } from "../levels/world1/types";
import { escapeHtml } from "./html";

export interface StepperState {
  currentStepIdx: number;
  visitedStepIds: Set<string>;
  guideCompleted: boolean;
  // Interactive widget sub-state
  locatorResult: { mode: "raw" | "indexed"; checks: number } | null;
  syncedField: "player" | "score" | "team";
  n07Tab: "anatomy" | "btree" | "crud";
  btreeTargetId: number;
  scanChecks: number | null;
  btreeChecks: number | null;
}

export function createInitialStepperState(steps: readonly InfographicStep[]): StepperState {
  const firstId = steps[0]?.stepId;
  return {
    currentStepIdx: 0,
    visitedStepIds: new Set(firstId ? [firstId] : []),
    guideCompleted: steps.length <= 1,
    locatorResult: null,
    syncedField: "player",
    n07Tab: "anatomy",
    btreeTargetId: 13,
    scanChecks: null,
    btreeChecks: null,
  };
}

function renderChaosVsDbVisual(lang: SupportedLang, state: StepperState, i18n: I18nStore): string {
  const locatorSummary = state.locatorResult
    ? state.locatorResult.mode === "raw"
      ? i18n.t("w1_locator_result_raw", { count: state.locatorResult.checks })
      : i18n.t("w1_locator_result_indexed", { count: state.locatorResult.checks })
    : i18n.t("w1_locator_idle");

  return `
    <div class="w1-visual-grid w1-visual-grid--2">
      <div class="w1-box" data-highlight-id="chaos-pane">
        <div class="w1-box-title">${escapeHtml(i18n.t("w1_n01_chaos_title"))}</div>
        <pre class="w1-raw-notes">note1: "Aitor Tilla - 8.5?"
todo: call Lola Mento!
misc: Elba Lazo / phone missing
dup: Aitor Tilla (9.0??)
old: backup_final_v3_REAL.txt</pre>
      </div>
      <div class="w1-box" data-highlight-id="table-pane">
        <div class="w1-box-title">${escapeHtml(i18n.t("w1_n01_table_title"))}</div>
        <table class="w1-mini-table">
          <thead><tr><th>id</th><th>${lang === "fr" ? "nom" : lang === "en" ? "name" : "nombre"}</th><th>nota</th></tr></thead>
          <tbody>
            <tr><td>101</td><td>Aitor Tilla</td><td>8.5</td></tr>
            <tr><td>102</td><td>Lola Mento</td><td>9.0</td></tr>
            <tr class="${state.locatorResult?.mode === "indexed" ? "is-found" : ""}"><td>103</td><td>Elba Lazo</td><td>9.5</td></tr>
          </tbody>
        </table>
      </div>
    </div>
    <div class="w1-widget-bar" data-highlight-id="locator-widget">
      <button type="button" class="btn btn-secondary btn-sm" data-w1-locator="raw">${escapeHtml(i18n.t("w1_locator_btn_raw"))}</button>
      <button type="button" class="btn btn-primary btn-sm" data-w1-locator="indexed">${escapeHtml(i18n.t("w1_locator_btn_indexed"))}</button>
      <span class="w1-widget-output" data-w1-locator-output>${escapeHtml(locatorSummary)}</span>
    </div>
  `;
}

function renderDbmsLayersVisual(i18n: I18nStore): string {
  return `
    <div class="w1-dbms-arch">
      <div class="w1-box w1-arch-row" data-highlight-id="layer-app">
        <div class="w1-box-title">👤 ${escapeHtml(i18n.t("w1_n02_app_layer"))}</div>
      </div>
      <div class="w1-arch-arrow" aria-hidden="true">⇅ SQL</div>
      <div class="w1-box w1-arch-dbms" data-highlight-id="layer-dbms">
        <div class="w1-box-title">🛡️ SGBD / DBMS</div>
        <div class="w1-pill-grid">
          <span class="w1-chip" data-highlight-id="dbms-query">⚙️ ${escapeHtml(i18n.t("w1_n02_query"))}</span>
          <span class="w1-chip" data-highlight-id="dbms-concurrency">🚦 ${escapeHtml(i18n.t("w1_n02_concurrency"))}</span>
          <span class="w1-chip" data-highlight-id="dbms-security">🔐 ${escapeHtml(i18n.t("w1_n02_security"))}</span>
          <span class="w1-chip" data-highlight-id="dbms-integrity">✅ ${escapeHtml(i18n.t("w1_n02_integrity"))}</span>
          <span class="w1-chip" data-highlight-id="dbms-recovery">💾 ${escapeHtml(i18n.t("w1_n02_recovery"))}</span>
        </div>
      </div>
      <div class="w1-arch-arrow" aria-hidden="true">⇅ I/O</div>
      <div class="w1-box w1-arch-row" data-highlight-id="layer-disk">
        <div class="w1-box-title">🗄️ ${escapeHtml(i18n.t("w1_n02_disk_layer"))}</div>
      </div>
    </div>
  `;
}

function renderMultiModelSyncVisual(state: StepperState, i18n: I18nStore): string {
  const f = state.syncedField;
  const hi = (key: "player" | "score" | "team") => (f === key ? "is-sync-match" : "");
  return `
    <div class="w1-widget-bar">
      <span class="w1-box-title">${escapeHtml(i18n.t("w1_n03_sync_label"))}</span>
      <button type="button" class="btn ${f === "player" ? "btn-primary" : "btn-secondary"} btn-sm" data-sync-field="player">player: "Alex"</button>
      <button type="button" class="btn ${f === "score" ? "btn-primary" : "btn-secondary"} btn-sm" data-sync-field="score">score: 980</button>
      <button type="button" class="btn ${f === "team" ? "btn-primary" : "btn-secondary"} btn-sm" data-sync-field="team">team: "Pixel"</button>
    </div>
    <div class="multi-model-grid">
      <div class="w1-box" data-highlight-id="mm-rel">
        <div class="w1-box-title">1. ${escapeHtml(i18n.t("w1_n03_rel"))}</div>
        <table class="w1-mini-table">
          <thead><tr><th>id</th><th>player</th><th>score</th><th>team_id</th></tr></thead>
          <tbody><tr><td>7</td><td class="${hi("player")}">Alex</td><td class="${hi("score")}">980</td><td class="${hi("team")}">3 (Pixel)</td></tr></tbody>
        </table>
      </div>
      <div class="w1-box" data-highlight-id="mm-doc">
        <div class="w1-box-title">2. ${escapeHtml(i18n.t("w1_n03_doc"))}</div>
        <pre class="w1-raw-notes">{ "id": 7,
  <span class="${hi("player")}">"player": "Alex"</span>,
  <span class="${hi("score")}">"score": 980</span>,
  <span class="${hi("team")}">"team": { "name": "Pixel" }</span> }</pre>
      </div>
      <div class="w1-box" data-highlight-id="mm-kv">
        <div class="w1-box-title">3. ${escapeHtml(i18n.t("w1_n03_kv"))}</div>
        <pre class="w1-raw-notes"><span class="${hi("player")}">user:7:name  -> "Alex"</span>
<span class="${hi("score")}">user:7:score -> 980</span>
<span class="${hi("team")}">user:7:team  -> "Pixel"</span></pre>
      </div>
      <div class="w1-box" data-highlight-id="mm-graph">
        <div class="w1-box-title">4. ${escapeHtml(i18n.t("w1_n03_graph"))}</div>
        <div class="w1-graph-nodes">
          <span class="w1-graph-node ${hi("player")}">(Alex)</span>
          <span class="w1-graph-edge">── PLAYS_FOR ──▶</span>
          <span class="w1-graph-node ${hi("team")}">(Pixel)</span>
          <span class="w1-graph-node ${hi("score")}">[980 pts]</span>
        </div>
      </div>
    </div>
  `;
}

function renderEngineCardsVisual(i18n: I18nStore): string {
  const engines = [
    { id: "postgresql", name: "PostgreSQL", type: "SQL", note: i18n.t("w1_n04_pg") },
    { id: "mysql", name: "MySQL", type: "SQL", note: i18n.t("w1_n04_mysql") },
    { id: "mariadb", name: "MariaDB", type: "SQL (fork)", note: i18n.t("w1_n04_mariadb") },
    { id: "sqlite", name: "SQLite ⭐", type: "SQL embedded", note: i18n.t("w1_n04_sqlite") },
    { id: "mongodb", name: "MongoDB", type: "NoSQL JSON", note: i18n.t("w1_n04_mongo") },
    { id: "firebase", name: "Firebase", type: "Cloud NoSQL", note: i18n.t("w1_n04_firebase") },
  ];
  return `
    <div class="w1-engines-grid">
      ${engines
        .map(
          (eng) => `
            <div class="w1-box" data-highlight-id="eng-${eng.id}">
              <div class="w1-box-title">${eng.name}</div>
              <span class="topic-tag">${eng.type}</span>
              <p class="w1-box-text">${escapeHtml(eng.note)}</p>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderFlatTableAnomaliesVisual(i18n: I18nStore): string {
  return `
    <div class="w1-box w1-focus-banner" data-highlight-id="course-focus-banner">
      🎯 ${escapeHtml(i18n.t("w1_n05_focus_banner"))}
    </div>
    <div class="w1-visual-grid w1-visual-grid--2">
      <div class="w1-box">
        <div class="w1-box-title">❌ ${escapeHtml(i18n.t("w1_n05_bad_table"))}</div>
        <table class="w1-mini-table">
          <thead><tr><th>Alumno</th><th>Curso</th><th>Profesor</th><th>Despacho</th></tr></thead>
          <tbody>
            <tr data-highlight-id="flat-row-dup"><td>Esther Colero</td><td>BD</td><td>Armando Bronca</td><td>D-204</td></tr>
            <tr data-highlight-id="flat-conflict"><td>Aitor Tilla</td><td>BD</td><td>Armando Bronca</td><td class="is-conflict-cell">D-310 (!)</td></tr>
            <tr data-highlight-id="flat-row-unique"><td>Lola Mento</td><td>Redes</td><td>Zoila Guerra</td><td>D-112</td></tr>
          </tbody>
        </table>
      </div>
      <div class="w1-box" data-highlight-id="split-tables-box">
        <div class="w1-box-title">✅ ${escapeHtml(i18n.t("w1_n05_good_tables"))}</div>
        <pre class="w1-raw-notes">alumnos(id, nombre)
profesores(id, nombre, despacho)
asignaturas(id, titulo, profesor_id)
matriculas(alumno_id, asignatura_id)</pre>
      </div>
    </div>
  `;
}

function renderCoddRulesVisual(): string {
  const blocks = [
    {
      id: "codd-block-a",
      title: "A · R0–R2",
      rules: [
        "R0 · Foundation rule",
        "R1 · Information rule (cells)",
        "R2 · Guaranteed access (table, PK, col)",
      ],
    },
    {
      id: "codd-block-b",
      title: "B · R3–R4",
      rules: [
        "R3 · Systematic NULLs (≠ 0 / '')",
        "R4 · Active online SQL catalog",
      ],
    },
    {
      id: "codd-block-c",
      title: "C · R5–R9",
      rules: [
        "R5 · Comprehensive language (SQL)",
        "R6 · Updatable views",
        "R7 · High-level set INSERT/UPDATE/DELETE",
        "R8 · Physical independence",
        "R9 · Logical independence",
      ],
    },
    {
      id: "codd-block-d",
      title: "D · R10–R12",
      rules: [
        "R10 · Integrity independence (PK/FK/CHECK)",
        "R11 · Distribution independence",
        "R12 · Non-subversion rule",
      ],
    },
  ];
  return `
    <div class="codd-blocks-grid">
      ${blocks
        .map(
          (b) => `
            <div class="w1-box" data-highlight-id="${b.id}">
              <div class="w1-box-title">${b.title}</div>
              <ul class="w1-codd-list">
                ${b.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}
              </ul>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderAnatomyBtreeCrudVisual(state: StepperState, i18n: I18nStore): string {
  const ids = Array.from({ length: 16 }, (_, idx) => idx + 1);
  return `
    <div class="w1-tab-row">
      <button type="button" class="btn ${state.n07Tab === "anatomy" ? "btn-primary" : "btn-secondary"} btn-sm" data-n07-tab="anatomy" data-highlight-id="tab-anatomy">1. ${escapeHtml(i18n.t("w1_n07_tab_anatomy"))}</button>
      <button type="button" class="btn ${state.n07Tab === "btree" ? "btn-primary" : "btn-secondary"} btn-sm" data-n07-tab="btree" data-highlight-id="tab-btree">2. ${escapeHtml(i18n.t("w1_n07_tab_btree"))}</button>
      <button type="button" class="btn ${state.n07Tab === "crud" ? "btn-primary" : "btn-secondary"} btn-sm" data-n07-tab="crud" data-highlight-id="tab-crud">3. ${escapeHtml(i18n.t("w1_n07_tab_crud"))}</button>
    </div>
    ${
      state.n07Tab === "anatomy"
        ? `
          <div class="w1-box">
            <table class="w1-mini-table">
              <thead><tr><th data-highlight-id="anat-pk">id (PK, INT)</th><th>titulo (TEXT)</th><th data-highlight-id="anat-fk">autor_id (FK)</th><th>precio (REAL)</th></tr></thead>
              <tbody>
                <tr><td>1</td><td>Relational 101</td><td>42</td><td>19.95</td></tr>
                <tr><td>2</td><td>SQL Mastery</td><td>17</td><td>24.50</td></tr>
              </tbody>
            </table>
          </div>
        `
        : state.n07Tab === "btree"
          ? `
            <div class="w1-box">
              <div class="w1-widget-bar">
                <label class="w1-label" for="btreeTargetSelect">ID:</label>
                <select id="btreeTargetSelect" class="w1-select">
                  ${ids
                    .map(
                      (id) =>
                        `<option value="${id}"${id === state.btreeTargetId ? " selected" : ""}>${id}</option>`,
                    )
                    .join("")}
                </select>
                <button type="button" class="btn btn-secondary btn-sm" data-btree-run="scan">${escapeHtml(i18n.t("w1_n07_btn_scan"))}</button>
                <button type="button" class="btn btn-primary btn-sm" data-btree-run="btree">${escapeHtml(i18n.t("w1_n07_btn_btree"))}</button>
              </div>
              <div class="btree-sim-grid">
                <div class="w1-chip">${escapeHtml(i18n.t("w1_n07_scan_result", { count: state.scanChecks ?? "-" }))}</div>
                <div class="w1-chip">${escapeHtml(i18n.t("w1_n07_btree_result", { count: state.btreeChecks ?? "-" }))}</div>
              </div>
            </div>
          `
          : `
            <div class="w1-engines-grid">
              <div class="w1-box"><div class="w1-box-title">C · Create</div><code>INSERT INTO</code></div>
              <div class="w1-box"><div class="w1-box-title">R · Read</div><code>SELECT</code></div>
              <div class="w1-box"><div class="w1-box-title">U · Update</div><code>UPDATE</code></div>
              <div class="w1-box"><div class="w1-box-title">D · Delete</div><code>DELETE</code></div>
            </div>
          `
    }
  `;
}

function renderVisualByKind(
  kind: VisualKind,
  lang: SupportedLang,
  state: StepperState,
  i18n: I18nStore,
): string {
  switch (kind) {
    case "chaos_vs_db":
      return renderChaosVsDbVisual(lang, state, i18n);
    case "dbms_layers":
      return renderDbmsLayersVisual(i18n);
    case "multi_model_sync":
      return renderMultiModelSyncVisual(state, i18n);
    case "engine_cards":
      return renderEngineCardsVisual(i18n);
    case "flat_table_anomalies":
      return renderFlatTableAnomaliesVisual(i18n);
    case "codd_rules_grid":
      return renderCoddRulesVisual();
    case "anatomy_btree_crud":
      return renderAnatomyBtreeCrudVisual(state, i18n);
  }
}

export function renderInfographicStepper(
  container: HTMLElement,
  visualKind: VisualKind,
  steps: readonly InfographicStep[],
  state: StepperState,
  i18n: I18nStore,
  onMutate: () => void,
): void {
  const lang = i18n.getLang();
  const activeStep = steps[state.currentStepIdx] ?? steps[0]!;
  const isFirst = state.currentStepIdx === 0;
  const isLast = state.currentStepIdx === steps.length - 1;

  container.innerHTML = `
    <div class="stepper-card">
      <div class="stepper-top">
        <div class="stepper-pills" role="tablist">
          ${steps
            .map((step, idx) => {
              const active = idx === state.currentStepIdx;
              const visited = state.visitedStepIds.has(step.stepId);
              return `<button type="button" class="stepper-pill${active ? " is-active" : ""}${visited ? " is-visited" : ""}" data-step-idx="${idx}" role="tab" aria-selected="${String(active)}">${idx + 1}</button>`;
            })
            .join("")}
        </div>
        <span class="badge${state.guideCompleted ? " badge-stars" : ""}">
          ${escapeHtml(
            state.guideCompleted
              ? i18n.t("w1_guide_done")
              : i18n.t("w1_guide_step_of", {
                  curr: state.currentStepIdx + 1,
                  total: steps.length,
                }),
          )}
        </span>
      </div>

      <div class="stepper-visual">
        ${renderVisualByKind(visualKind, lang, state, i18n)}
      </div>

      <div class="stepper-caption" data-step-id="${escapeHtml(activeStep.stepId)}">
        <h3 class="workspace-panel-title">${escapeHtml(activeStep.title[lang])}</h3>
        <p class="map-popover-desc">${escapeHtml(activeStep.captionText[lang])}</p>
      </div>

      <div class="stepper-nav">
        <button type="button" class="btn btn-secondary btn-sm" data-step-prev ${isFirst ? "disabled" : ""}>${escapeHtml(i18n.t("w1_step_prev"))}</button>
        <button type="button" class="btn btn-primary btn-sm" data-step-next ${isLast ? "disabled" : ""}>${escapeHtml(i18n.t("w1_step_next"))}</button>
      </div>
    </div>
  `;

  // Apply declarative highlight targets for the active step.
  const highlightSet = new Set(activeStep.highlightTargets);
  container.querySelectorAll<HTMLElement>("[data-highlight-id]").forEach((el) => {
    const id = el.dataset.highlightId ?? "";
    el.classList.toggle("is-highlighted", highlightSet.has(id));
  });

  const goToStep = (idx: number) => {
    const clamped = Math.max(0, Math.min(steps.length - 1, idx));
    state.currentStepIdx = clamped;
    const nextStep = steps[clamped];
    if (nextStep) {
      state.visitedStepIds.add(nextStep.stepId);
    }
    if (clamped === steps.length - 1) {
      state.guideCompleted = true;
    }
    onMutate();
  };

  container.querySelectorAll<HTMLButtonElement>("[data-step-idx]").forEach((btn) => {
    btn.addEventListener("click", () => goToStep(Number(btn.dataset.stepIdx)));
  });
  container.querySelector("[data-step-prev]")?.addEventListener("click", () => {
    goToStep(state.currentStepIdx - 1);
  });
  container.querySelector("[data-step-next]")?.addEventListener("click", () => {
    goToStep(state.currentStepIdx + 1);
  });

  // N01 mini-locator
  container.querySelectorAll<HTMLButtonElement>("[data-w1-locator]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.w1Locator === "indexed" ? "indexed" : "raw";
      state.locatorResult = { mode, checks: mode === "indexed" ? 2 : 14 };
      onMutate();
    });
  });

  // N03 synced 4-model field chips
  container.querySelectorAll<HTMLButtonElement>("[data-sync-field]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const field = btn.dataset.syncField;
      if (field === "player" || field === "score" || field === "team") {
        state.syncedField = field;
        onMutate();
      }
    });
  });

  // N07 3-tab widget & live B-Tree vs. Scan comparison
  container.querySelectorAll<HTMLButtonElement>("[data-n07-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.n07Tab;
      if (tab === "anatomy" || tab === "btree" || tab === "crud") {
        state.n07Tab = tab;
        onMutate();
      }
    });
  });
  container.querySelector<HTMLSelectElement>("#btreeTargetSelect")?.addEventListener("change", (ev) => {
    const val = Number((ev.target as HTMLSelectElement).value);
    if (Number.isInteger(val) && val >= 1 && val <= 16) {
      state.btreeTargetId = val;
      state.scanChecks = null;
      state.btreeChecks = null;
      onMutate();
    }
  });
  container.querySelectorAll<HTMLButtonElement>("[data-btree-run]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.btreeRun;
      if (mode === "scan") {
        state.scanChecks = state.btreeTargetId;
      } else {
        // Simulated balanced B-Tree hop count for 16 sorted rows (log2(16) <= 4 steps).
        let lo = 1;
        let hi = 16;
        let stepsCount = 0;
        while (lo <= hi) {
          stepsCount++;
          const mid = Math.floor((lo + hi) / 2);
          if (mid === state.btreeTargetId) break;
          if (mid < state.btreeTargetId) lo = mid + 1;
          else hi = mid - 1;
        }
        state.btreeChecks = stepsCount;
      }
      onMutate();
    });
  });
}
