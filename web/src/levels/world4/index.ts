/**
 * Aggregated registry for World 4 ("Arena Estadística" / N20–N23).
 */

import type { SqlLevelDefinition } from "../sqlLevelTypes";
import { levelN20 } from "./n20";
import { levelN21 } from "./n21";
import { levelN22 } from "./n22";
import { levelN23 } from "./n23";

export const WORLD4_LEVELS: Readonly<Record<string, SqlLevelDefinition>> = {
  N20: levelN20,
  N21: levelN21,
  N22: levelN22,
  N23: levelN23,
};
