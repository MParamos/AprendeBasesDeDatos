/**
 * Aggregated registry for World 2 ("PixelVault" / N08–N15).
 */

import type { SqlLevelDefinition } from "../sqlLevelTypes";
import { levelN08 } from "./n08";
import { levelN09 } from "./n09";
import { levelN10 } from "./n10";
import { levelN11 } from "./n11";
import { levelN12 } from "./n12";
import { levelN13 } from "./n13";
import { levelN14 } from "./n14";
import { levelN15 } from "./n15";

export const WORLD2_LEVELS: Readonly<Record<string, SqlLevelDefinition>> = {
  N08: levelN08,
  N09: levelN09,
  N10: levelN10,
  N11: levelN11,
  N12: levelN12,
  N13: levelN13,
  N14: levelN14,
  N15: levelN15,
};
