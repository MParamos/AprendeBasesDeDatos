/**
 * World 4 · N21 — Grouping Rows: GROUP BY.
 * Includes the interactive `group_by_buckets` visualizer showing rows collapsing into summaries.
 */

import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";
import { seedArenaChain } from "./seed";

export const levelN21: SqlLevelDefinition = {
  id: "N21",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  visualizerKind: "group_by_buckets",
  seedFn: seedArenaChain,
  briefing: {
    es: "Usa el visualizador interactivo para ver cómo `GROUP BY` apila filas en «cajas» por equipo o mapa antes de colapsarlas en métricas resumen. Después calcula el rendimiento por equipo, jugador y mapa.",
    en: "Use the interactive visualizer to see `GROUP BY` stack rows into buckets by team or map before collapsing them into summaries. Then compute stats by team, player, and map.",
    fr: "Utilisez le visualiseur interactif pour voir `GROUP BY` empiler les lignes par équipe ou carte avant de les résumer. Calculez ensuite les statistiques par équipe, joueur et carte.",
  },
  goalSummary: {
    es: "Agrupa por `equipo` (COUNT), `jugador` (SUM) y `mapa` (AVG); Bonus ordenado DESC por alias.",
    en: "Group by `equipo` (COUNT), `jugador` (SUM), and `mapa` (AVG); Bonus ordered DESC by alias.",
    fr: "Regroupez par `equipo` (COUNT), `jugador` (SUM) et `mapa` (AVG) ; Bonus trié DESC par alias.",
  },
  expectedTablesHint: ["partidas"],
  missions: [
    {
      id: "n21_count_by_equipo",
      sticky: true,
      label: {
        es: "Contar cuántas partidas ha jugado cada `equipo`",
        en: "Count how many matches each `equipo` played",
        fr: "Compter le nombre de matchs joués par chaque `equipo`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasGroupBy &&
            (r.analysis.hasCountStar || r.analysis.hasCountColumn) &&
            /\bGROUP\s+BY\b[\s\S]*\bequipo\b/i.test(r.analysis.normalizedSql),
        ),
    },
    {
      id: "n21_sum_by_jugador",
      sticky: true,
      label: {
        es: "Calcular la suma de `puntos` por `jugador`",
        en: "Compute total `puntos` per `jugador`",
        fr: "Calculer la somme de `puntos` par `jugador`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasGroupBy &&
            r.analysis.hasSum &&
            /\bGROUP\s+BY\b[\s\S]*\bjugador\b/i.test(r.analysis.normalizedSql),
        ),
    },
    {
      id: "n21_avg_by_mapa",
      sticky: true,
      label: {
        es: "Calcular la media de `puntos` por `mapa`",
        en: "Compute average `puntos` per `mapa`",
        fr: "Calculer la moyenne de `puntos` par `mapa`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasGroupBy &&
            r.analysis.hasAvg &&
            /\bGROUP\s+BY\b[\s\S]*\bmapa\b/i.test(r.analysis.normalizedSql),
        ),
    },
    {
      id: "n21_bonus_order_alias_desc",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: `GROUP BY` ordenado de mayor a menor usando alias (`AS` + `ORDER BY ... DESC`)",
        en: "Bonus: `GROUP BY` sorted descending using an alias (`AS` + `ORDER BY ... DESC`)",
        fr: "Bonus : `GROUP BY` trié décroissant via un alias (`AS` + `ORDER BY ... DESC`)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasGroupBy &&
            r.analysis.hasAliasAs &&
            r.analysis.hasOrderBy &&
            r.analysis.hasOrderDesc &&
            (r.resultRowCount ?? 0) >= 2,
        ),
    },
  ],
  hints: [
    {
      es: "Partidas por equipo: `SELECT equipo, COUNT(*) AS partidas FROM partidas GROUP BY equipo;`.",
      en: "Matches per team: `SELECT equipo, COUNT(*) AS matches FROM partidas GROUP BY equipo;`.",
      fr: "Matchs par équipe : `SELECT equipo, COUNT(*) AS matchs FROM partidas GROUP BY equipo;`.",
    },
    {
      es: "Puntos por jugador: `SELECT jugador, SUM(puntos) AS total_puntos FROM partidas GROUP BY jugador ORDER BY total_puntos DESC;`.",
      en: "Points per player: `SELECT jugador, SUM(puntos) AS total_points FROM partidas GROUP BY jugador ORDER BY total_points DESC;`.",
      fr: "Points par joueur : `SELECT jugador, SUM(puntos) AS total_pts FROM partidas GROUP BY jugador ORDER BY total_pts DESC;`.",
    },
    {
      es: "Media por mapa: `SELECT mapa, ROUND(AVG(puntos), 2) AS media_puntos FROM partidas GROUP BY mapa ORDER BY media_puntos DESC;`.",
      en: "Average per map: `SELECT mapa, ROUND(AVG(puntos), 2) AS avg_points FROM partidas GROUP BY mapa ORDER BY avg_points DESC;`.",
      fr: "Moyenne par carte : `SELECT mapa, ROUND(AVG(puntos), 2) AS moy_pts FROM partidas GROUP BY mapa ORDER BY moy_pts DESC;`.",
    },
  ],
  referenceSolutionSql: `SELECT equipo, COUNT(*) AS partidas FROM partidas GROUP BY equipo;
SELECT jugador, SUM(puntos) AS total_puntos FROM partidas GROUP BY jugador ORDER BY total_puntos DESC;
SELECT mapa, ROUND(AVG(puntos), 2) AS media_puntos FROM partidas GROUP BY mapa ORDER BY media_puntos DESC;`,
};
