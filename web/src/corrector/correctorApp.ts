/**
 * Bootstrap entrypoint for the local 100%-RAM teacher batch grader (`/corrector`).
 */

import {
  MAX_LABELS_JSON_BYTES,
  buildBatchCsv,
  buildBatchTsv,
  exportTeacherLabelsJson,
  parseTeacherLabelsJson,
} from "../domain/batchGrader";
import { verifySqliteSnapshotBytes } from "../engine/sqliteSnapshotVerifier";
import { I18nStore, renderFlagSelectorHtml } from "../i18n/i18nStore";
import { mountFooter } from "../ui/footer";
import {
  CorrectorController,
  type BatchFilter,
  type BatchSort,
  type IncomingArchiveFile,
} from "./correctorController";
import {
  buildCorrectorExportLabels,
  tCorrector,
  type CorrectorTranslationKey,
} from "./correctorI18n";
import { renderCorrectorTableView, type TableViewRefs } from "./correctorTableView";

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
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

function toIncomingFiles(fileList: FileList | File[]): IncomingArchiveFile[] {
  return Array.from(fileList)
    .filter((file) => file.name.toLowerCase().endsWith(".zip") || file.type.includes("zip"))
    .map((file) => ({
      name: file.name,
      size: file.size,
      readBytes: async () => new Uint8Array(await file.arrayBuffer()),
    }));
}

function bootstrapCorrector(): void {
  const i18n = new I18nStore(window.location.search, {
    pageTitle: (lang) => tCorrector(lang, "page_title"),
  });
  const controller = new CorrectorController({
    inspectSnapshot: verifySqliteSnapshotBytes,
  });

  const headerLangEl = document.getElementById("correctorHeaderLang")!;
  const footerEl = document.getElementById("correctorFooter")!;
  const dropZone = document.getElementById("dropZone")!;
  const zipInput = document.getElementById("zipFilesInput") as HTMLInputElement;
  const searchInput = document.getElementById("searchInput") as HTMLInputElement;
  const sortSelect = document.getElementById("sortSelect") as HTMLSelectElement;
  const exportCsvBtn = document.getElementById("exportCsvBtn") as HTMLButtonElement;
  const copyTsvBtn = document.getElementById("copyTsvBtn") as HTMLButtonElement;
  const exportLabelsBtn = document.getElementById("exportLabelsBtn") as HTMLButtonElement;
  const importLabelsBtn = document.getElementById("importLabelsBtn") as HTMLButtonElement;
  const importLabelsInput = document.getElementById("importLabelsInput") as HTMLInputElement;
  const clearBatchBtn = document.getElementById("clearBatchBtn") as HTMLButtonElement;
  const statusToast = document.getElementById("statusToast")!;
  const tableRefs: TableViewRefs = {
    summaryStrip: document.getElementById("summaryStrip")!,
    emptyState: document.getElementById("emptyState")!,
    tableWrapper: document.getElementById("tableWrapper")!,
    headRow: document.getElementById("resultsHeadRow")!,
    body: document.getElementById("resultsBody")!,
    filterChips: document.querySelectorAll<HTMLButtonElement>(".filter-chip[data-filter]"),
  };

  let toastTimer: number | null = null;
  const showToast = (msg: string, isError = false) => {
    statusToast.textContent = msg;
    statusToast.classList.remove("is-hidden", "is-error");
    if (isError) statusToast.classList.add("is-error");
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      statusToast.classList.add("is-hidden");
    }, 4500);
  };

  const applyCorrectorI18n = () => {
    const lang = i18n.getLang();
    document.documentElement.lang = lang;
    document.title = tCorrector(lang, "page_title");

    document.querySelectorAll<HTMLElement>("[data-ci18n]").forEach((el) => {
      const key = el.dataset.ci18n as CorrectorTranslationKey | undefined;
      if (key) el.textContent = tCorrector(lang, key);
    });
    document.querySelectorAll<HTMLElement>("[data-ci18n-html]").forEach((el) => {
      const key = el.dataset.ci18nHtml as CorrectorTranslationKey | undefined;
      if (key) el.innerHTML = tCorrector(lang, key);
    });
    document.querySelectorAll<HTMLElement>("[data-ci18n-placeholder]").forEach((el) => {
      const key = el.dataset.ci18nPlaceholder as CorrectorTranslationKey | undefined;
      if (key) el.setAttribute("placeholder", tCorrector(lang, key));
    });
    document.querySelectorAll<HTMLElement>("[data-ci18n-aria-label]").forEach((el) => {
      const key = el.dataset.ci18nAriaLabel as CorrectorTranslationKey | undefined;
      if (key) el.setAttribute("aria-label", tCorrector(lang, key));
    });
    document.querySelectorAll<HTMLElement>("[data-ci18n-title]").forEach((el) => {
      const key = el.dataset.ci18nTitle as CorrectorTranslationKey | undefined;
      if (key) el.setAttribute("title", tCorrector(lang, key));
    });

    document.querySelectorAll<HTMLAnchorElement>('a[data-sim-link="true"]').forEach((link) => {
      const base = link.getAttribute("href")?.split("?")[0] || "./";
      link.setAttribute("href", `${base}?lang=${lang}`);
    });
  };

  const renderAll = () => {
    const lang = i18n.getLang();
    const hasItems = controller.getAllSubmissions().length > 0;
    exportCsvBtn.disabled = !hasItems;
    copyTsvBtn.disabled = !hasItems;
    exportLabelsBtn.disabled = !hasItems;
    clearBatchBtn.disabled = !hasItems;
    renderCorrectorTableView(tableRefs, controller, lang);
  };

  headerLangEl.innerHTML = renderFlagSelectorHtml("Language selector");
  i18n.bindFlagButtons(headerLangEl);
  mountFooter(footerEl, i18n);

  controller.subscribe(renderAll);
  i18n.subscribe(() => {
    applyCorrectorI18n();
    renderAll();
  });

  // Ingest files via drag-and-drop or hidden file input.
  const handleFiles = async (files: FileList | File[]) => {
    const incoming = toIncomingFiles(files);
    if (incoming.length === 0) return;
    const count = await controller.ingestFiles(incoming);
    showToast(tCorrector(i18n.getLang(), "toast_ingested", { count }));
  };

  dropZone.addEventListener("click", () => zipInput.click());
  dropZone.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      zipInput.click();
    }
  });
  dropZone.addEventListener("dragover", (ev) => {
    ev.preventDefault();
    dropZone.classList.add("is-dragover");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("is-dragover"));
  dropZone.addEventListener("drop", (ev) => {
    ev.preventDefault();
    dropZone.classList.remove("is-dragover");
    if (ev.dataTransfer?.files) {
      void handleFiles(ev.dataTransfer.files);
    }
  });
  zipInput.addEventListener("change", () => {
    if (zipInput.files && zipInput.files.length > 0) {
      void handleFiles(zipInput.files);
      zipInput.value = "";
    }
  });

  // Filters, search, sort.
  tableRefs.filterChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const f = chip.dataset.filter as BatchFilter | undefined;
      if (f) controller.setFilter(f);
    });
  });
  searchInput.addEventListener("input", () => controller.setSearch(searchInput.value));
  sortSelect.addEventListener("change", () => controller.setSort(sortSelect.value as BatchSort));

  // Event delegation on table body for expand, remove, inline labels, notes, and report downloads.
  tableRefs.body.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement;
    const toggleBtn = target.closest<HTMLButtonElement>("[data-toggle-expand]");
    if (toggleBtn?.dataset.toggleExpand) {
      controller.toggleExpanded(toggleBtn.dataset.toggleExpand);
      return;
    }
    const removeBtn = target.closest<HTMLButtonElement>("[data-remove-sub]");
    if (removeBtn?.dataset.removeSub) {
      controller.removeSubmission(removeBtn.dataset.removeSub);
      return;
    }
    const reportBtn = target.closest<HTMLButtonElement>("[data-download-report]");
    if (reportBtn?.dataset.downloadReport) {
      const sub = controller
        .getAllSubmissions()
        .find((entry) => entry.id === reportBtn.dataset.downloadReport);
      if (sub && sub.status === "ok" && sub.embeddedReportText) {
        downloadTextFile(
          `${sub.fileName.replace(/\.zip$/i, "")}.txt`,
          sub.embeddedReportText,
          "text/plain;charset=utf-8",
        );
      }
    }
  });
  tableRefs.body.addEventListener("change", (ev) => {
    const target = ev.target as HTMLElement;
    if (target instanceof HTMLInputElement && target.dataset.labelInput) {
      controller.updateLabel(target.dataset.labelInput, target.value);
    }
  });
  tableRefs.body.addEventListener("input", (ev) => {
    const target = ev.target as HTMLElement;
    if (target instanceof HTMLTextAreaElement && target.dataset.notesInput) {
      controller.updateNotes(target.dataset.notesInput, target.value);
    }
  });

  // Export CSV / TSV / teacher labels JSON.
  exportCsvBtn.addEventListener("click", () => {
    const csv = buildBatchCsv(
      controller.getVisibleSubmissions(),
      buildCorrectorExportLabels(i18n.getLang()),
    );
    downloadTextFile("Aprende_BD_Resultados.csv", csv, "text/csv;charset=utf-8");
    showToast(tCorrector(i18n.getLang(), "toast_csv_done"));
  });

  copyTsvBtn.addEventListener("click", () => {
    const tsv = buildBatchTsv(
      controller.getVisibleSubmissions(),
      buildCorrectorExportLabels(i18n.getLang()),
    );
    void navigator.clipboard
      .writeText(tsv)
      .then(() => showToast(tCorrector(i18n.getLang(), "toast_tsv_copied")))
      .catch(() => showToast(tCorrector(i18n.getLang(), "toast_tsv_failed"), true));
  });

  exportLabelsBtn.addEventListener("click", () => {
    const subs = controller.getAllSubmissions();
    const json = exportTeacherLabelsJson(subs);
    downloadTextFile("teacher-labels.json", json, "application/json;charset=utf-8");
    showToast(tCorrector(i18n.getLang(), "toast_labels_exported", { count: subs.length }));
  });

  importLabelsBtn.addEventListener("click", () => importLabelsInput.click());
  importLabelsInput.addEventListener("change", () => {
    const file = importLabelsInput.files?.[0];
    importLabelsInput.value = "";
    if (!file) return;
    if (file.size > MAX_LABELS_JSON_BYTES) {
      showToast(tCorrector(i18n.getLang(), "toast_labels_too_large"), true);
      return;
    }
    void file
      .text()
      .then((text) => {
        const parsed = parseTeacherLabelsJson(text);
        const applied = controller.applyTeacherLabels(parsed);
        showToast(tCorrector(i18n.getLang(), "toast_labels_imported", { count: applied }));
      })
      .catch(() => showToast(tCorrector(i18n.getLang(), "toast_labels_error"), true));
  });

  clearBatchBtn.addEventListener("click", () => {
    controller.clearBatch();
    showToast(tCorrector(i18n.getLang(), "toast_cleared"));
  });

  i18n.applyToDocument(false);
  applyCorrectorI18n();
  renderAll();
}

bootstrapCorrector();
