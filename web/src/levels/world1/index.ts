/**
 * World 1 level registry (`N01`–`N07`).
 */

import type { LevelId } from "../../../../shared/curriculumManifest";
import { N01_LEVEL } from "./n01";
import { N02_LEVEL } from "./n02";
import { N03_LEVEL } from "./n03";
import { N04_LEVEL } from "./n04";
import { N05_LEVEL } from "./n05";
import { N06_LEVEL } from "./n06";
import { N07_LEVEL } from "./n07";
import type { World1LevelDefinition, World1LevelId } from "./types";

export const WORLD1_LEVEL_IDS: readonly World1LevelId[] = [
  "N01",
  "N02",
  "N03",
  "N04",
  "N05",
  "N06",
  "N07",
] as const;

export const WORLD1_LEVELS: Readonly<Record<World1LevelId, World1LevelDefinition>> = {
  N01: N01_LEVEL,
  N02: N02_LEVEL,
  N03: N03_LEVEL,
  N04: N04_LEVEL,
  N05: N05_LEVEL,
  N06: N06_LEVEL,
  N07: N07_LEVEL,
};

export function isWorld1LevelId(levelId: LevelId): levelId is World1LevelId {
  return Object.prototype.hasOwnProperty.call(WORLD1_LEVELS, levelId);
}

export function getWorld1Level(levelId: World1LevelId): World1LevelDefinition {
  return WORLD1_LEVELS[levelId];
}
