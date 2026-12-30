/**
 * Aggregated registry for World 3 ("Banco Codd" / N16–N19).
 */

import type { SqlLevelDefinition } from "../sqlLevelTypes";
import { levelN16 } from "./n16";
import { levelN17 } from "./n17";
import { levelN18 } from "./n18";
import { levelN19 } from "./n19";

export const WORLD3_LEVELS: Readonly<Record<string, SqlLevelDefinition>> = {
  N16: levelN16,
  N17: levelN17,
  N18: levelN18,
  N19: levelN19,
};
