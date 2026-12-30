/**
 * Unit tests for `web/src/domain/reportFormatter.ts`.
 */

import { describe, expect, test } from "bun:test";
import { LEVELS } from "../../shared/curriculumManifest";
import { formatDeliveryReport, formatSqlHistoryLog } from "../../web/src/domain/reportFormatter";
import type { LevelId, LevelProgressState } from "../../web/src/domain/types";

function makeLevels(): Record<LevelId, LevelProgressState> {
  const map = {} as Record<LevelId, LevelProgressState>;
  for (const level of LEVELS) {
    map[level.id] = {
      levelId: level.id,
      unlocked: level.order <= 2,
      bestStars: 0,
      attempts: [],
    };
  }
  map.N09 = {
    levelId: "N09",
    unlocked: true,
    bestStars: 3,
    attempts: [
      {
        attemptNumber: 1,
        mode: "initial",
        startedAtIso: "2026-12-30T10:00:00.000Z",
        finishedAtIso: "2026-12-30T10:02:00.000Z",
        durationSeconds: 120,
        stars: 2,
        completedMissions: ["m1", "m2"],
        bonusCompleted: false,
        milestonesState: {},
        hintsUsed: 1,
        revealedSolution: false,
        criticalErrors: [],
        sqlEntries: [
          {
            ts: "2026-12-30T10:00:30.000Z",
            sql: "INSERT INTO videojuegos\n  (titulo, precio) VALUES ('Chrono', 20)",
            ok: true,
            rowsAffected: 1,
            pasteMeta: { isExternal: true, pastedChars: 24 },
          },
        ],
      },
      {
        attemptNumber: 2,
        mode: "improve",
        startedAtIso: "2026-12-30T11:00:00.000Z",
        finishedAtIso: "2026-12-30T11:01:30.000Z",
        durationSeconds: 90,
        stars: 3,
        completedMissions: ["m1", "m2", "bonus"],
        bonusCompleted: true,
        milestonesState: {},
        hintsUsed: 0,
        revealedSolution: false,
        criticalErrors: [],
        sqlEntries: [
          {
            ts: "2026-12-30T11:00:20.000Z",
            sql: "SELECT * FROM videojuegos;",
            ok: true,
            rowsAffected: 0,
          },
        ],
      },
    ],
  };
  return map;
}

describe("reportFormatter", () => {
  test("formatSqlHistoryLog outputs deterministic chronological lines and flattens multiline SQL", () => {
    const log = formatSqlHistoryLog(makeLevels());
    const lines = log.trim().split("\n");
    expect(lines.length).toBe(2);
    expect(lines[0]).toBe(
      "2026-12-30T10:00:30.000Z | N09 | intento=1 | OK | rows=1 | paste=ext | INSERT INTO videojuegos (titulo, precio) VALUES ('Chrono', 20)",
    );
    expect(lines[1]).toBe(
      "2026-12-30T11:00:20.000Z | N09 | intento=2 | OK | rows=0 | paste=none | SELECT * FROM videojuegos;",
    );
  });

  test("formatDeliveryReport renders student details, resumed spans, and Attempt 1..N in ES/EN/FR", () => {
    const base = {
      student: { firstName: "Aitor", lastName: "Tilla", group: "1º DAW" },
      sessionStartedAtIso: "2026-12-29T09:00:00.000Z",
      savedAtIso: "2026-12-30T11:02:00.000Z",
      resumedSessions: [
        { savedAtIso: "2026-12-29T10:00:00.000Z", resumedAtIso: "2026-12-30T10:55:00.000Z" },
      ],
      levels: makeLevels(),
      telemetry: {
        totalSqlCommands: 2,
        externalPasteEvents: 1,
        externalPasteChars: 24,
        internalPasteEvents: 0,
        totalTypedSqlChars: 76,
      },
    };

    const reportEs = formatDeliveryReport({ ...base, lang: "es" });
    expect(reportEs).toContain("Aitor Tilla");
    expect(reportEs).toContain("Intento 1 (inicial)");
    expect(reportEs).toContain("Intento 2 (mejora)");
    expect(reportEs).toContain("3/84");
    expect(reportEs).toContain("24 chars, 24%");

    const reportEn = formatDeliveryReport({ ...base, lang: "en" });
    expect(reportEn).toContain("Attempt 1 (initial)");
    expect(reportEn).toContain("Attempt 2 (improve)");
    expect(reportEn).toContain("RESUMED SESSIONS LOG");

    const reportFr = formatDeliveryReport({ ...base, lang: "fr" });
    expect(reportFr).toContain("Tentative 1 (initiale)");
    expect(reportFr).toContain("Tentative 2 (amélioration)");
    expect(reportFr).toContain("HISTORIQUE DES SESSIONS REPRISES");

    const selectiveEs = formatDeliveryReport({
      ...base,
      lang: "es",
      selectedWorlds: ["M1", "M3"],
    });
    expect(selectiveEs).toContain("Mundo 1");
    expect(selectiveEs).toContain("Mundo 3");
    expect(selectiveEs).not.toContain("  M1 ·");
    expect(selectiveEs).not.toContain("  M2 ·");
    expect(selectiveEs).toContain("0/33");
    expect(selectiveEs).toContain("0.00/10.00");

    const selectiveWithM2 = formatDeliveryReport({
      ...base,
      lang: "es",
      selectedWorlds: ["M2", "M3"],
    });
    expect(selectiveWithM2).toContain("3/36");
    expect(selectiveWithM2).toContain("0.83/10.00");
  });
});
