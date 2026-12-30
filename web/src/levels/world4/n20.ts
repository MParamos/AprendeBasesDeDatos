/**
 * World 4 · N20 — Aggregate Functions & AS.
 * Summarizes the 36-match eSports league dataset with COUNT, SUM, AVG, ROUND, MIN, and MAX.
 */

import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";
import { seedArenaChain } from "./seed";

export const levelN20: SqlLevelDefinition = {
  id: "N20",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  seedFn: seedArenaChain,
  briefing: {
    es: "Bienvenido a la Arena Estadística. Tienes 36 partidas registradas en la tabla `partidas`. Resume toda la temporada usando `COUNT(*)`, `SUM`, `AVG` redondeada con `ROUND`, `MIN`, `MAX` y alias claros (`AS`).",
    en: "Welcome to the Stats Arena. You have 36 recorded matches inside `partidas`. Summarize the season using `COUNT(*)`, `SUM`, `AVG` wrapped in `ROUND`, `MIN`, `MAX`, and clear column aliases (`AS`).",
    fr: "Bienvenue dans l'Arène Statistique. 36 matchs sont enregistrés dans `partidas`. Résumez la saison avec `COUNT(*)`, `SUM`, `AVG` arrondi avec `ROUND`, `MIN`, `MAX` et des alias (`AS`).",
  },
  goalSummary: {
    es: "Usa COUNT con AS, SUM + ROUND(AVG), MIN y MAX (Bonus: 3+ agregaciones con WHERE oficial = 1).",
    en: "Use COUNT with AS, SUM + ROUND(AVG), MIN, and MAX (Bonus: 3+ aggregates with WHERE oficial = 1).",
    fr: "Utilisez COUNT avec AS, SUM + ROUND(AVG), MIN et MAX (Bonus : 3+ agrégations avec WHERE oficial = 1).",
  },
  expectedTablesHint: ["partidas"],
  missions: [
    {
      id: "n20_count_alias",
      sticky: true,
      label: {
        es: "Contar partidas (`COUNT`) asignando un alias legible (`AS`)",
        en: "Count matches (`COUNT`) using a readable alias (`AS`)",
        fr: "Compter les matchs (`COUNT`) avec un alias lisible (`AS`)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            (r.analysis.hasCountStar || r.analysis.hasCountColumn) &&
            r.analysis.hasAliasAs,
        ),
    },
    {
      id: "n20_sum_avg_round",
      sticky: true,
      label: {
        es: "Calcular `SUM` y media redondeada (`ROUND(AVG(...), ...)`) de `puntos`",
        en: "Compute `SUM` and rounded average (`ROUND(AVG(...), ...)`) of `puntos`",
        fr: "Calculer `SUM` et la moyenne arrondie (`ROUND(AVG(...), ...)`) de `puntos`",
      },
      evaluate: (ctx) => {
        const hasSum = ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasSum,
        );
        const hasRoundedAvg = ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasAvg &&
            r.analysis.hasRound,
        );
        return hasSum && hasRoundedAvg;
      },
    },
    {
      id: "n20_min_max",
      sticky: true,
      label: {
        es: "Obtener puntuación mínima (`MIN`) y máxima (`MAX`)",
        en: "Retrieve minimum (`MIN`) and maximum (`MAX`) scores",
        fr: "Obtenir le score minimal (`MIN`) et maximal (`MAX`)",
      },
      evaluate: (ctx) => {
        const hasMin = ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasMin,
        );
        const hasMax = ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasMax,
        );
        return hasMin && hasMax;
      },
    },
    {
      id: "n20_bonus_official_triple",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: una sola consulta con >= 3 agregaciones filtrada por `WHERE oficial = 1`",
        en: "Bonus: single query with >= 3 aggregates filtered by `WHERE oficial = 1`",
        fr: "Bonus : une requête avec >= 3 agrégations filtrée par `WHERE oficial = 1`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasWhere &&
            /\boficial\s*=\s*1\b/i.test(r.analysis.normalizedSql) &&
            r.analysis.aggregateFunctions.length >= 3,
        ),
    },
  ],
  hints: [
    {
      es: "Prueba: `SELECT COUNT(*) AS total_partidas, SUM(puntos) AS total_puntos, ROUND(AVG(puntos), 2) AS media_puntos FROM partidas;`.",
      en: "Try: `SELECT COUNT(*) AS total_matches, SUM(puntos) AS total_points, ROUND(AVG(puntos), 2) AS avg_points FROM partidas;`.",
      fr: "Essayez : `SELECT COUNT(*) AS total_matchs, SUM(puntos) AS total_points, ROUND(AVG(puntos), 2) AS moyenne FROM partidas;`.",
    },
    {
      es: "Mínimo y máximo: `SELECT MIN(puntos) AS minimo, MAX(puntos) AS maximo FROM partidas;`.",
      en: "Min and max: `SELECT MIN(puntos) AS min_score, MAX(puntos) AS max_score FROM partidas;`.",
      fr: "Min et max : `SELECT MIN(puntos) AS min_pts, MAX(puntos) AS max_pts FROM partidas;`.",
    },
    {
      es: "Para el Bonus añade `WHERE oficial = 1` a una consulta con al menos 3 funciones agregadas distintas.",
      en: "For the Bonus add `WHERE oficial = 1` to a query containing at least 3 distinct aggregate functions.",
      fr: "Pour le Bonus ajoutez `WHERE oficial = 1` à une requête avec au moins 3 fonctions d'agrégation.",
    },
  ],
  referenceSolutionSql: `SELECT COUNT(*) AS total_partidas, SUM(puntos) AS total_puntos, ROUND(AVG(puntos), 2) AS media_puntos, MIN(puntos) AS minimo, MAX(puntos) AS maximo FROM partidas WHERE oficial = 1;`,
};
