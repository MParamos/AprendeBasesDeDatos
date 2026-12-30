/**
 * Unit tests for `shared/curriculumManifest.ts`.
 *
 * Verifies exact counts (5 worlds, 28 levels, 84 max stars, 38 challenge milestones),
 * sequential prerequisite links, grading weight totals, and ES/EN/FR localization.
 */

import { describe, expect, test } from "bun:test";
import {
  GRADING_WEIGHTS,
  LEVELS,
  TOTAL_CHALLENGE_MILESTONES,
  TOTAL_LEVELS,
  TOTAL_MAX_STARS,
  WORLDS,
  getLevelById,
  getLevelsForWorld,
  getNextLevelId,
  getWorldById,
} from "../../shared/curriculumManifest";

const LANGS = ["es", "en", "fr"] as const;

describe("curriculumManifest", () => {
  test("defines exactly 5 worlds, 28 levels, 84 stars, and 38 challenge milestones", () => {
    expect(WORLDS.length).toBe(5);
    expect(TOTAL_LEVELS).toBe(28);
    expect(LEVELS.length).toBe(28);
    expect(TOTAL_MAX_STARS).toBe(84);
    expect(TOTAL_CHALLENGE_MILESTONES).toBe(38);

    expect(WORLDS.map((w) => w.maxStars)).toEqual([21, 24, 12, 12, 15]);
    expect(GRADING_WEIGHTS.starsWeight + GRADING_WEIGHTS.challengeMilestonesWeight).toBeCloseTo(1);
    expect(GRADING_WEIGHTS.maxGrade).toBe(10);
  });

  test("world level memberships match level worldIds and star sums exactly", () => {
    const seenIds = new Set<string>();
    for (const world of WORLDS) {
      expect(getWorldById(world.id)).toEqual(world);
      const worldLevels = getLevelsForWorld(world.id);
      expect(worldLevels.length).toBe(world.levelIds.length);
      const sumStars = worldLevels.reduce((sum, lvl) => sum + lvl.maxStars, 0);
      expect(sumStars).toBe(world.maxStars);
      for (const lvl of worldLevels) {
        expect(lvl.worldId).toBe(world.id);
        expect(seenIds.has(lvl.id)).toBe(false);
        seenIds.add(lvl.id);
      }
    }
    expect(seenIds.size).toBe(28);
  });

  test("challenge milestone counts and prerequisite chain are consistent", () => {
    expect(getLevelById("N15").milestoneCount).toBe(10);
    expect(getLevelById("N19").milestoneCount).toBe(8);
    expect(getLevelById("N23").milestoneCount).toBe(8);
    expect(getLevelById("N28").milestoneCount).toBe(12);

    expect(LEVELS[0]!.prerequisiteLevelId).toBeNull();
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i]!.order).toBe(i + 1);
      expect(LEVELS[i]!.prerequisiteLevelId).toBe(LEVELS[i - 1]!.id);
      expect(getNextLevelId(LEVELS[i - 1]!.id)).toBe(LEVELS[i]!.id);
    }
    expect(getNextLevelId("N28")).toBeNull();
  });

  test("all worlds and levels carry non-empty ES, EN, and FR text", () => {
    for (const world of WORLDS) {
      for (const lang of LANGS) {
        expect(world.title[lang].trim().length).toBeGreaterThan(0);
        expect(world.subtitle[lang].trim().length).toBeGreaterThan(0);
      }
    }
    for (const level of LEVELS) {
      for (const lang of LANGS) {
        expect(level.title[lang].trim().length).toBeGreaterThan(0);
        expect(level.shortDesc[lang].trim().length).toBeGreaterThan(0);
      }
    }
  });
});
