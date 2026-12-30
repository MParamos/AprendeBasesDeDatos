/**
 * World 4 · N22 — WHERE vs. HAVING.
 * Includes the 7-stage SQL execution order pipeline visualizer.
 */

import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";
import { seedArenaChain } from "./seed";

export const levelN22: SqlLevelDefinition = {
  id: "N22",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  visualizerKind: "where_vs_having_order",
  seedFn: seedArenaChain,
  briefing: {
    es: "SQL NO se ejecuta en el orden en que se escribe: `WHERE` filtra filas antes de agrupar y `HAVING` filtra grupos ya formados. Recorre el pipeline de 7 pasos y domina la diferencia sin errores.",
    en: "SQL does NOT run top-to-bottom as written: `WHERE` filters rows before grouping and `HAVING` filters groups afterward. Step through the 7-stage pipeline and master both clauses.",
    fr: "SQL ne s'exécute PAS dans l'ordre écrit : `WHERE` filtre les lignes avant le regroupement et `HAVING` filtre les groupes ensuite. Parcourez le pipeline en 7 étapes.",
  },
  goalSummary: {
    es: "Filtra grupos con HAVING COUNT y HAVING AVG, y combina WHERE oficial = 1 + GROUP BY + HAVING.",
    en: "Filter groups using HAVING COUNT and HAVING AVG, then combine WHERE oficial = 1 + GROUP BY + HAVING.",
    fr: "Filtrez les groupes avec HAVING COUNT et HAVING AVG, puis combinez WHERE oficial = 1 + GROUP BY + HAVING.",
  },
  expectedTablesHint: ["partidas"],
  missions: [
    {
      id: "n22_having_count_equipo",
      sticky: true,
      label: {
        es: "Filtrar equipos por cantidad usando `GROUP BY equipo HAVING COUNT(*) ...`",
        en: "Filter teams by volume using `GROUP BY equipo HAVING COUNT(*) ...`",
        fr: "Filtrer les équipes via `GROUP BY equipo HAVING COUNT(*) ...`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasGroupBy &&
            r.analysis.hasHaving &&
            (r.analysis.hasCountStar || r.analysis.hasCountColumn) &&
            /\bGROUP\s+BY\b[\s\S]*\bequipo\b/i.test(r.analysis.normalizedSql) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n22_having_avg_mapa",
      sticky: true,
      label: {
        es: "Filtrar mapas con media superior a un umbral usando `HAVING AVG(...)`",
        en: "Filter maps above a score threshold using `HAVING AVG(...)`",
        fr: "Filtrer les cartes dépassant un seuil avec `HAVING AVG(...)`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasGroupBy &&
            r.analysis.hasHaving &&
            r.analysis.hasAvg &&
            /\bGROUP\s+BY\b[\s\S]*\bmapa\b/i.test(r.analysis.normalizedSql) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n22_where_official_having",
      sticky: true,
      label: {
        es: "Combinar `WHERE oficial = 1` + `GROUP BY` + `HAVING` en la misma consulta",
        en: "Combine `WHERE oficial = 1` + `GROUP BY` + `HAVING` in one query",
        fr: "Combiner `WHERE oficial = 1` + `GROUP BY` + `HAVING` dans une requête",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasWhere &&
            /\boficial\s*=\s*1\b/i.test(r.analysis.normalizedSql) &&
            r.analysis.hasGroupBy &&
            r.analysis.hasHaving &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n22_bonus_full_pipeline",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: consulta completa con `WHERE` + `GROUP BY` + `HAVING` + `ORDER BY` + `LIMIT`",
        en: "Bonus: complete query combining `WHERE` + `GROUP BY` + `HAVING` + `ORDER BY` + `LIMIT`",
        fr: "Bonus : requête complète avec `WHERE` + `GROUP BY` + `HAVING` + `ORDER BY` + `LIMIT`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasWhere &&
            r.analysis.hasGroupBy &&
            r.analysis.hasHaving &&
            r.analysis.hasOrderBy &&
            r.analysis.hasLimit &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
  ],
  hints: [
    {
      es: "Recuerda: `WHERE COUNT(*) > 5` falla en SQL porque las agregaciones aún no existen en el paso 2.",
      en: "Remember: `WHERE COUNT(*) > 5` fails in SQL because aggregates do not exist yet at stage 2.",
      fr: "Rappel : `WHERE COUNT(*) > 5` échoue en SQL car les agrégations n'existent pas encore à l'étape 2.",
    },
    {
      es: "Ejemplo: `SELECT equipo, COUNT(*) AS n FROM partidas GROUP BY equipo HAVING COUNT(*) >= 5;`.",
      en: "Example: `SELECT equipo, COUNT(*) AS n FROM partidas GROUP BY equipo HAVING COUNT(*) >= 5;`.",
      fr: "Exemple : `SELECT equipo, COUNT(*) AS n FROM partidas GROUP BY equipo HAVING COUNT(*) >= 5;`.",
    },
    {
      es: "Bonus completo: `SELECT mapa, ROUND(AVG(puntos), 1) AS media FROM partidas WHERE oficial = 1 GROUP BY mapa HAVING AVG(puntos) > 60 ORDER BY media DESC LIMIT 2;`.",
      en: "Full bonus: `SELECT mapa, ROUND(AVG(puntos), 1) AS avg_pts FROM partidas WHERE oficial = 1 GROUP BY mapa HAVING AVG(puntos) > 60 ORDER BY avg_pts DESC LIMIT 2;`.",
      fr: "Bonus complet : `SELECT mapa, ROUND(AVG(puntos), 1) AS moy FROM partidas WHERE oficial = 1 GROUP BY mapa HAVING AVG(puntos) > 60 ORDER BY moy DESC LIMIT 2;`.",
    },
  ],
  referenceSolutionSql: `SELECT equipo, COUNT(*) AS partidas FROM partidas GROUP BY equipo HAVING COUNT(*) >= 5;
SELECT mapa, ROUND(AVG(puntos), 2) AS media_puntos FROM partidas WHERE oficial = 1 GROUP BY mapa HAVING AVG(puntos) > 60 ORDER BY media_puntos DESC LIMIT 2;`,
};
