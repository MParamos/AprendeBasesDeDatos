/**
 * Live SQLite table & schema inspector with real-time row diffs and
 * World 3 (`Banco Codd`) transaction status banners.
 */

import { diffTableSnapshots } from "../engine/semanticValidator";
import type { SqlDatabaseSession } from "../engine/sqlJsRuntime";
import type { SqlCellValue, TableSnapshotData } from "../engine/sqlJsTypes";
import type { TransactionStatus } from "../engine/transactionTracker";
import type { I18nStore } from "../i18n/i18nStore";
import { serializeSqlRow } from "../levels/sqlLevelTypes";
import { escapeHtml } from "./html";

const MAX_DISPLAY_ROWS = 40;

function formatCellValue(value: SqlCellValue): string {
  if (value === null) {
    return `<span class="sql-null-pill">NULL</span>`;
  }
  if (value instanceof Uint8Array) {
    return `<span class="sql-null-pill">BLOB(${value.byteLength}B)</span>`;
  }
  return escapeHtml(String(value));
}

function renderTxBanner(
  txStatus: TransactionStatus,
  transactionUiMode: boolean,
  pendingDiffCount: number,
  i18n: I18nStore,
): string {
  if (txStatus.inTransaction) {
    const spHtml =
      txStatus.savepointStack.length > 0
        ? `<div class="tx-savepoints">${txStatus.savepointStack
            .map((sp) => `<span class="topic-tag">🔖 ${escapeHtml(sp)}</span>`)
            .join("")}</div>`
        : "";
    return `
      <div id="txBanner" class="tx-banner tx-banner--open is-open" role="status" aria-live="polite">
        <div class="tx-banner-main">
          <strong>${escapeHtml(i18n.t("sql_tx_open_title"))}</strong>
          <span>${escapeHtml(
            i18n.t("sql_tx_open_body", {
              changes: txStatus.pendingChangeCount,
              tables: pendingDiffCount,
            }),
          )}</span>
        </div>
        ${spHtml}
      </div>
    `;
  }

  if (transactionUiMode) {
    return `
      <div id="txBanner" class="tx-banner tx-banner--committed" role="status" aria-live="polite">
        <span>${escapeHtml(i18n.t("sql_tx_committed_badge"))}</span>
      </div>
    `;
  }

  return `<div id="txBanner" class="is-hidden" aria-hidden="true"></div>`;
}

export function renderLiveTableViewer(
  container: HTMLElement,
  session: SqlDatabaseSession,
  prevSnapshot: Readonly<Record<string, TableSnapshotData>>,
  txStatus: TransactionStatus,
  transactionUiMode: boolean,
  pendingDiffTableCount: number,
  i18n: I18nStore,
): void {
  const tables = session.listUserTables();
  const currentSnapshot = session.getAllTablesSnapshot();
  const diffs = diffTableSnapshots(prevSnapshot, currentSnapshot);
  const diffByTable = new Map(diffs.map((d) => [d.table, d]));
  const fkViolations = session.checkForeignKeys();

  const bannerHtml = renderTxBanner(txStatus, transactionUiMode, pendingDiffTableCount, i18n);

  const fkHtml =
    fkViolations.length > 0
      ? `<div class="sql-alert-critical">${escapeHtml(
          i18n.t("sql_fk_violation_count", { count: fkViolations.length }),
        )}</div>`
      : "";

  if (tables.length === 0) {
    container.innerHTML = `
      ${bannerHtml}
      ${fkHtml}
      <div class="live-tables-empty">
        <p>${escapeHtml(i18n.t("sql_tables_empty"))}</p>
      </div>
    `;
    return;
  }

  const cardsHtml = tables
    .map((table) => {
      const schema = session.getTableInfo(table);
      const fks = session.getForeignKeys(table);
      const fkCols = new Set(fks.map((fk) => fk.fromColumn.toLowerCase()));
      const data = currentSnapshot[table] ?? session.getTableData(table);
      const prevRows = prevSnapshot[table]?.rows ?? [];
      const prevRowSet = new Set(prevRows.map((row) => serializeSqlRow(row)));
      const diff = diffByTable.get(table);

      const diffBadges = diff
        ? [
            diff.insertedCount > 0
              ? `<span class="diff-pill diff-pill--add">+${diff.insertedCount}</span>`
              : "",
            diff.updatedCount > 0
              ? `<span class="diff-pill diff-pill--upd">~${diff.updatedCount}</span>`
              : "",
            diff.deletedCount > 0
              ? `<span class="diff-pill diff-pill--del">-${diff.deletedCount}</span>`
              : "",
          ]
            .filter(Boolean)
            .join("")
        : "";

      const schemaPills = schema
        .map((col) => {
          const flags = [
            col.pk > 0 ? "PK" : "",
            fkCols.has(col.name.toLowerCase()) ? "FK" : "",
            col.notNull ? "NOT NULL" : "",
            col.defaultValue !== null ? `DEF ${col.defaultValue}` : "",
          ]
            .filter(Boolean)
            .join(" ");
          return `<span class="schema-pill"><strong>${escapeHtml(col.name)}</strong> <em>${escapeHtml(col.type || "ANY")}</em>${flags ? ` <span class="schema-flag">${escapeHtml(flags)}</span>` : ""}</span>`;
        })
        .join("");

      const visibleRows = data.rows.slice(0, MAX_DISPLAY_ROWS);
      const rowsHtml =
        visibleRows.length === 0
          ? `<tr><td colspan="${Math.max(1, data.columns.length)}" class="live-table-zero">${escapeHtml(i18n.t("sql_table_zero_rows"))}</td></tr>`
          : visibleRows
              .map((row, rowIdx) => {
                const key = serializeSqlRow(row);
                const isNewOrChanged = prevSnapshot[table] !== undefined && !prevRowSet.has(key);
                const rowClass = isNewOrChanged
                  ? prevRows.length < data.rows.length && rowIdx >= prevRows.length
                    ? "is-row-inserted"
                    : "is-row-updated"
                  : "";
                const draftClass = txStatus.inTransaction && isNewOrChanged ? " is-row-draft" : "";
                return `<tr class="${rowClass}${draftClass}">${row
                  .map((cell) => `<td>${formatCellValue(cell)}</td>`)
                  .join("")}</tr>`;
              })
              .join("");

      const truncatedHtml =
        data.rows.length > MAX_DISPLAY_ROWS
          ? `<div class="live-table-truncated">${escapeHtml(
              i18n.t("sql_table_truncated", {
                shown: MAX_DISPLAY_ROWS,
                total: data.rows.length,
              }),
            )}</div>`
          : "";

      return `
        <article class="live-table-card" data-live-table="${escapeHtml(table)}">
          <header class="live-table-head">
            <div class="live-table-title-row">
              <strong class="live-table-name">📋 ${escapeHtml(table)}</strong>
              <span class="badge">${escapeHtml(i18n.t("sql_row_count", { count: data.rows.length }))}</span>
              ${diffBadges}
            </div>
            <div class="schema-pills-row">${schemaPills}</div>
          </header>
          <div class="live-table-scroll">
            <table class="sql-data-table">
              <thead>
                <tr>${data.columns.map((col) => `<th>${escapeHtml(col)}</th>`).join("")}</tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
          ${truncatedHtml}
        </article>
      `;
    })
    .join("");

  container.innerHTML = `
    ${bannerHtml}
    ${fkHtml}
    <div class="live-tables-grid">${cardsHtml}</div>
  `;
}
