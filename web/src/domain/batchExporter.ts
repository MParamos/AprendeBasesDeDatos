/**
 * Spreadsheet export builders (CSV and TSV) with mandatory OWASP
 * Formula Injection neutralization on every cell.
 */

import {
  allWarnings,
  formatDuration,
  type BatchExportLabels,
  type GradedSubmission,
  type SubmissionWarning,
} from "./batchTypes";

const DEFAULT_EXPORT_LABELS: BatchExportLabels = {
  colLabel: "Etiqueta profe",
  colFirstName: "Nombre",
  colLastName: "Apellidos",
  colGroup: "Grupo",
  colIntegrity: "Integridad",
  colTotalStars: "Estrellas totales",
  colM1: "Mundo 1",
  colM2: "Mundo 2",
  colM3: "Mundo 3",
  colM4: "Mundo 4",
  colM5: "Mundo 5",
  colN15: "N15",
  colN19: "N19",
  colN23: "N23",
  colN28: "N28",
  colAttempts: "Intentos totales",
  colDuration: "Duración",
  colSqlCommands: "Comandos SQL",
  colExternalPastePct: "% Pegado externo",
  colAlerts: "Alertas",
  colScore: "Nota (0-10)",
  colNotes: "Notas profe",
  integrityOk: "OK",
  integrityAltered: "ALTERADO",
  errorValue: "ERROR",
};

/**
 * Neutralizes spreadsheet formula injection (CSV/TSV injection) by flattening
 * newlines and prefixing a single quote (`'`) before formula-triggering chars
 * (`=`, `+`, `-`, `@`, `\t`, `\r`, or ASCII control characters).
 */
export function sanitizeSpreadsheetCell(raw: string): string {
  const cleaned = raw.replace(/[\r\n]+/g, " ").trim();
  if (/^[\u0000-\u001F\s]*[=+\-@]/.test(cleaned) || /^[\u0000-\u001F]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

function escapeCsvCell(raw: string): string {
  const safe = sanitizeSpreadsheetCell(raw);
  if (safe.includes(";") || safe.includes('"') || safe.includes("\n") || safe.includes("\r")) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function buildExportRows(
  submissions: readonly GradedSubmission[],
  labels: BatchExportLabels = DEFAULT_EXPORT_LABELS,
): string[][] {
  const formatWarn = labels.formatWarning ?? ((w: SubmissionWarning) => w.message);
  const formatErr = labels.formatError ?? ((sub) => sub.errorMessage);

  const header = [
    labels.colLabel,
    labels.colFirstName,
    labels.colLastName,
    labels.colGroup,
    labels.colIntegrity,
    labels.colTotalStars,
    labels.colM1,
    labels.colM2,
    labels.colM3,
    labels.colM4,
    labels.colM5,
    labels.colN15,
    labels.colN19,
    labels.colN23,
    labels.colN28,
    labels.colAttempts,
    labels.colDuration,
    labels.colSqlCommands,
    labels.colExternalPastePct,
    labels.colAlerts,
    labels.colScore,
    labels.colNotes,
  ];

  const rows = submissions.map((sub) => {
    if (sub.status === "error") {
      return [
        sub.teacherLabel,
        "",
        "",
        "",
        labels.errorValue,
        "0/84",
        "0",
        "0",
        "0",
        "0",
        "0",
        "0",
        "0",
        "0",
        "0",
        "0",
        "—",
        "0",
        "0%",
        formatErr(sub),
        "0.00",
        sub.teacherNotes,
      ];
    }

    const worldMap = new Map(sub.starsByWorld.map((w) => [w.worldId, w.earned]));
    const chMap = new Map(sub.challenges.map((c) => [c.levelId, `${c.done}/${c.total}`]));
    const alerts = allWarnings(sub).map(formatWarn).join(" | ");

    return [
      sub.teacherLabel,
      sub.student.firstName,
      sub.student.lastName,
      sub.student.group,
      sub.integrityValid ? labels.integrityOk : labels.integrityAltered,
      `${sub.totalStars}/${sub.maxStars}`,
      String(worldMap.get("M1") ?? 0),
      String(worldMap.get("M2") ?? 0),
      String(worldMap.get("M3") ?? 0),
      String(worldMap.get("M4") ?? 0),
      String(worldMap.get("M5") ?? 0),
      chMap.get("N15") ?? "0/10",
      chMap.get("N19") ?? "0/8",
      chMap.get("N23") ?? "0/8",
      chMap.get("N28") ?? "0/12",
      String(sub.totalAttempts),
      formatDuration(sub.durationSeconds),
      String(sub.totalSqlCommands),
      `${sub.externalPasteRatioPct}%`,
      alerts,
      sub.scoreOutOf10.toFixed(2),
      sub.teacherNotes,
    ];
  });

  return [header, ...rows];
}

/**
 * Serializes graded submissions into a semicolon-delimited UTF-8 CSV with BOM
 * (`\uFEFF`) and CRLF endings for direct import into European Excel/LibreOffice.
 */
export function buildBatchCsv(
  submissions: readonly GradedSubmission[],
  labels?: BatchExportLabels,
): string {
  const lines = buildExportRows(submissions, labels).map((row) => row.map(escapeCsvCell).join(";"));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/**
 * Serializes graded submissions into tab-separated LF-delimited text for clipboard paste.
 */
export function buildBatchTsv(
  submissions: readonly GradedSubmission[],
  labels?: BatchExportLabels,
): string {
  return buildExportRows(submissions, labels)
    .map((row) => row.map((cell) => sanitizeSpreadsheetCell(cell).replace(/\t/g, " ")).join("\t"))
    .join("\n");
}
