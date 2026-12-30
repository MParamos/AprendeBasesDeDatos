/**
 * Aggregated registry for World 5 ("Alejandría" / N24–N28).
 */

import type { SqlLevelDefinition } from "../sqlLevelTypes";
import { levelN24 } from "./n24";
import { levelN25 } from "./n25";
import { levelN26 } from "./n26";
import { levelN27 } from "./n27";
import { levelN28 } from "./n28";

export const WORLD5_LEVELS: Readonly<Record<string, SqlLevelDefinition>> = {
  N24: levelN24,
  N25: levelN25,
  N26: levelN26,
  N27: levelN27,
  N28: levelN28,
};
