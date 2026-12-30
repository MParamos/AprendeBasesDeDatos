/**
 * Central registry for all 21 interactive SQL workshop levels (`N08`–`N28`).
 *
 * Covers Worlds 2–5: PixelVault (`N08`–`N15`), Codd Bank (`N16`–`N19`),
 * Stats Arena (`N20`–`N23`), and Alexandria (`N24`–`N28`).
 */

import type { LevelId } from "../../../shared/curriculumManifest";
import type { SqlLevelDefinition } from "./sqlLevelTypes";
import { WORLD2_LEVELS } from "./world2";
import { WORLD3_LEVELS } from "./world3";
import { WORLD4_LEVELS } from "./world4";
import { WORLD5_LEVELS } from "./world5";

export const SQL_LEVELS: Readonly<Record<string, SqlLevelDefinition>> = {
  ...WORLD2_LEVELS,
  ...WORLD3_LEVELS,
  ...WORLD4_LEVELS,
  ...WORLD5_LEVELS,
};

export function isSqlLevelId(levelId: LevelId): boolean {
  return Object.prototype.hasOwnProperty.call(SQL_LEVELS, levelId);
}

export function getSqlLevel(levelId: LevelId): SqlLevelDefinition {
  const def = SQL_LEVELS[levelId];
  if (!def) {
    throw new Error(`No SQL workshop definition registered for level ${levelId}.`);
  }
  return def;
}
