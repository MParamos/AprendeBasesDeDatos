/**
 * Unit tests for OWASP spreadsheet export sanitization (`batchExporter.ts`)
 * and teacher-labels JSON persistence (`teacherLabelsCodec.ts`).
 */

import { describe, expect, test } from "bun:test";
import {
  MAX_LABELS_JSON_BYTES,
  buildBatchCsv,
  buildBatchTsv,
  exportTeacherLabelsJson,
  parseTeacherLabelsJson,
  sanitizeSpreadsheetCell,
  type GradedSubmissionOk,
} from "../../web/src/domain/batchGrader";

function mockSubmission(overrides: Partial<GradedSubmissionOk> = {}): GradedSubmissionOk {
  return {
    status: "ok",
    id: "1-abc",
    fileName: "Aprende_BD_Colero_Esther.zip",
    fileSizeBytes: 1234,
    zipSha256: "a".repeat(64),
    teacherLabel: "=CMD|' /C calc'!A0",
    teacherNotes: "+10 bonus\nline2",
    loadedAtOrder: 1,
    student: { firstName: "Esther", lastName: "Colero", group: "@1DAW" },
    lang: "es",
    integrityValid: true,
    sessionStartedAtIso: "2026-12-30T10:00:00.000Z",
    savedAtIso: "2026-12-30T10:30:00.000Z",
    resumedCount: 0,
    durationSeconds: 1800,
    totalStars: 84,
    maxStars: 84,
    starsByWorld: [
      { worldId: "M1", earned: 21, max: 21 },
      { worldId: "M2", earned: 24, max: 24 },
      { worldId: "M3", earned: 12, max: 12 },
      { worldId: "M4", earned: 12, max: 12 },
      { worldId: "M5", earned: 15, max: 15 },
    ],
    clearedLevelsCount: 28,
    totalLevelsCount: 28,
    challenges: [
      { levelId: "N15", done: 10, total: 10 },
      { levelId: "N19", done: 8, total: 8 },
      { levelId: "N23", done: 8, total: 8 },
      { levelId: "N28", done: 12, total: 12 },
    ],
    totalChallengeMilestones: 38,
    maxChallengeMilestones: 38,
    percent: 100,
    scoreOutOf10: 10,
    totalAttempts: 30,
    totalSqlCommands: 90,
    externalPasteRatioPct: 5,
    externalPasteChars: 20,
    levels: {},
    sqlHistoryHash: "b".repeat(64),
    customDataHash: "c".repeat(64),
    embeddedReportText: "Report",
    localWarnings: [],
    batchWarnings: [],
    ...overrides,
  };
}

describe("batchExporter OWASP CSV/TSV", () => {
  test("neutralizes OWASP formula injection triggers", () => {
    expect(sanitizeSpreadsheetCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeSpreadsheetCell("+1+2")).toBe("'+1+2");
    expect(sanitizeSpreadsheetCell("-5")).toBe("'-5");
    expect(sanitizeSpreadsheetCell("@cmd")).toBe("'@cmd");
    expect(sanitizeSpreadsheetCell("  =1+1")).toBe("'=1+1");
    expect(sanitizeSpreadsheetCell("\t=1+1")).toBe("'=1+1");
    expect(sanitizeSpreadsheetCell("\r\n=1+1")).toBe("'=1+1");
    expect(sanitizeSpreadsheetCell("Normal text")).toBe("Normal text");
  });

  test("builds UTF-8 BOM semicolon-delimited CRLF CSV with all 22 columns", () => {
    const csv = buildBatchCsv([mockSubmission()]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    const lines = csv.slice(1).trim().split("\r\n");
    expect(lines.length).toBe(2);
    expect(lines[0]!.split(";").length).toBe(22);
    expect(lines[1]!).toContain("'=CMD|' /C calc'!A0");
    expect(lines[1]!).toContain("'@1DAW");
    expect(lines[1]!).toContain("'+10 bonus line2");
    expect(lines[1]!).toContain("84/84");
    expect(lines[1]!).toContain("10.00");
  });

  test("builds sanitized TSV separated by tabs and newlines", () => {
    const tsv = buildBatchTsv([mockSubmission()]);
    const lines = tsv.split("\n");
    expect(lines.length).toBe(2);
    const cols = lines[1]!.split("\t");
    expect(cols.length).toBe(22);
    expect(cols[0]).toBe("'=CMD|' /C calc'!A0");
  });
});

describe("teacherLabelsCodec", () => {
  test("enforces 2 MiB max constant and roundtrips SHA-256 keyed labels", () => {
    expect(MAX_LABELS_JSON_BYTES).toBe(2 * 1024 * 1024);
    const sub = mockSubmission({ teacherLabel: "Colero, Esther", teacherNotes: "Great work" });
    const raw = exportTeacherLabelsJson([sub]);
    const parsed = parseTeacherLabelsJson(raw);
    expect(Object.getPrototypeOf(parsed)).toBeNull();
    expect(parsed["a".repeat(64)]).toEqual({
      teacherLabel: "Colero, Esther",
      teacherNotes: "Great work",
    });
  });

  test("rejects malformed JSON and ignores invalid hash keys", () => {
    expect(() => parseTeacherLabelsJson("{bad")).toThrow();
    expect(() => parseTeacherLabelsJson("{}")).toThrow();
    expect(() => parseTeacherLabelsJson('{"labels":[]}')).toThrow();

    const parsed = parseTeacherLabelsJson(
      JSON.stringify({
        labels: {
          "not-a-sha": { teacherLabel: "ignored", teacherNotes: "" },
          ["F".repeat(64)]: { teacherLabel: "Valid", teacherNotes: "Note" },
        },
      }),
    );
    expect(parsed["not-a-sha"]).toBeUndefined();
    expect(parsed["f".repeat(64)]).toEqual({ teacherLabel: "Valid", teacherNotes: "Note" });
  });
});
