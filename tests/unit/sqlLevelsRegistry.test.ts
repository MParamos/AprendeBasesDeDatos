/**
 * Unit tests verifying completeness, manifest parity, and trilingual copy
 * across all 21 SQL workshop levels (`N08`–`N28`).
 */

import { describe, expect, test } from "bun:test";
import { LEVELS } from "../../shared/curriculumManifest";
import { SQL_LEVELS, getSqlLevel, isSqlLevelId } from "../../web/src/levels/sqlLevelsRegistry";

const LANGS = ["es", "en", "fr"] as const;

describe("SQL levels registry (N08–N28)", () => {
  const sqlManifestLevels = LEVELS.filter((entry) => entry.kind !== "concept");

  test("registers all 21 non-concept levels from the curriculum manifest", () => {
    expect(sqlManifestLevels.length).toBe(21);
    expect(Object.keys(SQL_LEVELS).length).toBe(21);

    for (const meta of sqlManifestLevels) {
      expect(isSqlLevelId(meta.id)).toBe(true);
      const def = getSqlLevel(meta.id);
      expect(def.id).toBe(meta.id);
      expect(def.kind).toBe(meta.kind as "sql_guided" | "challenge");
      expect(def.persistenceMode).toBe(meta.persistenceMode as "world_chain" | "clean_db");
    }
  });

  test("matches exact challenge milestone counts (N15: 10, N19: 8, N23: 8, N28: 12)", () => {
    expect(getSqlLevel("N15").missions.length).toBe(10);
    expect(getSqlLevel("N19").missions.length).toBe(8);
    expect(getSqlLevel("N23").missions.length).toBe(8);
    expect(getSqlLevel("N28").missions.length).toBe(12);

    for (const meta of sqlManifestLevels.filter((m) => m.kind === "challenge")) {
      expect(getSqlLevel(meta.id).missions.length).toBe(meta.milestoneCount);
    }
  });

  test("every SQL level has non-empty ES/EN/FR text, unique mission IDs, and exactly one Bonus", () => {
    for (const meta of sqlManifestLevels) {
      const def = getSqlLevel(meta.id);
      for (const lang of LANGS) {
        expect(def.briefing[lang].trim().length, `${meta.id}.briefing.${lang}`).toBeGreaterThan(0);
        expect(def.goalSummary[lang].trim().length, `${meta.id}.goalSummary.${lang}`).toBeGreaterThan(0);
      }

      expect(def.hints.length).toBeGreaterThanOrEqual(3);
      for (const [hIdx, hint] of def.hints.entries()) {
        for (const lang of LANGS) {
          expect(hint[lang].trim().length, `${meta.id}.hints[${hIdx}].${lang}`).toBeGreaterThan(0);
        }
      }

      expect("referenceSolutionSql" in def, `${meta.id} must not expose referenceSolutionSql`).toBe(
        false,
      );

      const ids = new Set<string>();
      let bonusCount = 0;
      for (const mission of def.missions) {
        expect(ids.has(mission.id), `Duplicate mission ID ${mission.id}`).toBe(false);
        ids.add(mission.id);
        if (mission.isBonus) bonusCount++;
        for (const lang of LANGS) {
          expect(
            mission.label[lang].trim().length,
            `${meta.id}.${mission.id}.label.${lang}`,
          ).toBeGreaterThan(0);
        }
      }
      expect(bonusCount, `${meta.id} must define exactly one bonus mission`).toBe(1);
    }
  });

  test("Worlds 4 & 5 attach the expected interactive SQL visualizers", () => {
    expect(getSqlLevel("N21").visualizerKind).toBe("group_by_buckets");
    expect(getSqlLevel("N22").visualizerKind).toBe("where_vs_having_order");
    expect(getSqlLevel("N24").visualizerKind).toBe("fk_schema_diagram");
    expect(getSqlLevel("N25").visualizerKind).toBe("inner_join_matcher");
    expect(getSqlLevel("N26").visualizerKind).toBe("left_join_null_diff");
  });
});
