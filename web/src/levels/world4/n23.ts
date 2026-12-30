/**
 * World 4 · N23 — Challenge #3: Season Report (8 autonomous milestones, clean 40-row DB).
 */

import { extractSignatureTokens } from "../../domain/studentIdentity";
import { hasTable } from "../../engine/semanticValidator";
import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";
import { seedArenaChallenge } from "./seed";

function countSignedPlayerRows(
  ctx: Parameters<SqlLevelDefinition["missions"][number]["evaluate"]>[0],
): number {
  if (!ctx.student || !hasTable(ctx.session, "partidas")) return 0;
  const tokens = extractSignatureTokens(ctx.student);
  if (tokens.length === 0) return 0;
  const data = ctx.session.getTableData("partidas");
  const iJugador = data.columns.findIndex((c) => c.toLowerCase() === "jugador");
  if (iJugador < 0) return 0;
  let matches = 0;
  for (const row of data.rows) {
    const val = String(row[iJugador] ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (tokens.some((tok) => val.includes(tok))) {
      matches++;
    }
  }
  return matches;
}

export const levelN23: SqlLevelDefinition = {
  id: "N23",
  kind: "challenge",
  persistenceMode: "clean_db",
  seedFn: seedArenaChallenge,
  briefing: {
    es: "🏆 Reto autónomo #3 (40 partidas limpias): añade al menos 2 partidas con un jugador que incluya TU nombre o apellido, genera estadísticas globales, agrupaciones, filtros `HAVING` y el ranking Top 3 de equipos.",
    en: "🏆 Autonomous Challenge #3 (clean 40-match database): insert at least 2 matches featuring a player containing YOUR first or last name, produce global stats, groupings, `HAVING` filters, and the Top 3 team leaderboard.",
    fr: "🏆 Défi autonome #3 (base vierge de 40 matchs) : insérez au moins 2 matchs avec un joueur incluant VOTRE prénom ou nom, produisez les statistiques globales, regroupements, filtres `HAVING` et le Top 3.",
  },
  goalSummary: {
    es: "8 hitos automáticos · 1★ >= 5 · 2★ >= 7 · 3★ = 8/8 con Bonus.",
    en: "8 automated milestones · 1★ >= 5 · 2★ >= 7 · 3★ = 8/8 with Bonus.",
    fr: "8 jalons automatiques · 1★ >= 5 · 2★ >= 7 · 3★ = 8/8 avec Bonus.",
  },
  expectedTablesHint: ["partidas"],
  missions: [
    {
      id: "n23_m01_signed_matches",
      label: {
        es: "Insertar >= 2 partidas propias con un jugador firmado con tu nombre/apellido (>= 42 filas)",
        en: "Insert >= 2 custom matches with a player signed with your first/last name (>= 42 rows)",
        fr: "Insérer >= 2 matchs avec un joueur signé de votre prénom/nom (>= 42 lignes)",
      },
      evaluate: (ctx) =>
        hasTable(ctx.session, "partidas") &&
        ctx.session.getTableData("partidas").rows.length >= 42 &&
        countSignedPlayerRows(ctx) >= 2,
    },
    {
      id: "n23_m02_global_count_avg_alias",
      sticky: true,
      label: {
        es: "Obtener total (`COUNT`) y media global (`AVG`) usando alias (`AS`)",
        en: "Compute total (`COUNT`) and global average (`AVG`) with aliases (`AS`)",
        fr: "Calculer le total (`COUNT`) et la moyenne (`AVG`) avec des alias (`AS`)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            (r.analysis.hasCountStar || r.analysis.hasCountColumn) &&
            r.analysis.hasAvg &&
            r.analysis.hasAliasAs,
        ),
    },
    {
      id: "n23_m03_sum_by_equipo",
      sticky: true,
      label: {
        es: "Obtener suma total de puntos (`SUM`) por `equipo` (`GROUP BY`)",
        en: "Compute total points (`SUM`) per `equipo` (`GROUP BY`)",
        fr: "Calculer la somme des points (`SUM`) par `equipo` (`GROUP BY`)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasSum &&
            r.analysis.hasGroupBy &&
            /\bGROUP\s+BY\b[\s\S]*\bequipo\b/i.test(r.analysis.normalizedSql),
        ),
    },
    {
      id: "n23_m04_official_by_mapa",
      sticky: true,
      label: {
        es: "Filtrar solo partidas oficiales (`WHERE oficial = 1`) agrupando por `mapa`",
        en: "Filter official matches (`WHERE oficial = 1`) grouped by `mapa`",
        fr: "Filtrer les matchs officiels (`WHERE oficial = 1`) regroupés par `mapa`",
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
            /\bGROUP\s+BY\b[\s\S]*\bmapa\b/i.test(r.analysis.normalizedSql),
        ),
    },
    {
      id: "n23_m05_having_avg_equipo",
      sticky: true,
      label: {
        es: "Filtrar equipos con media superior a un umbral (`HAVING AVG(...)`)",
        en: "Filter teams above an average threshold (`HAVING AVG(...)`)",
        fr: "Filtrer les équipes au-dessus d'une moyenne (`HAVING AVG(...)`)",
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
            /\bGROUP\s+BY\b[\s\S]*\bequipo\b/i.test(r.analysis.normalizedSql) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n23_m06_having_count_jugador",
      sticky: true,
      label: {
        es: "Detectar jugadores con varias partidas (`GROUP BY jugador HAVING COUNT(*) ...`)",
        en: "Find active players (`GROUP BY jugador HAVING COUNT(*) ...`)",
        fr: "Repérer les joueurs actifs (`GROUP BY jugador HAVING COUNT(*) ...`)",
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
            /\bGROUP\s+BY\b[\s\S]*\bjugador\b/i.test(r.analysis.normalizedSql) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n23_m07_top3_equipos",
      sticky: true,
      label: {
        es: "Ranking Top 3 de equipos (`GROUP BY equipo ORDER BY ... DESC LIMIT 3`)",
        en: "Top 3 team leaderboard (`GROUP BY equipo ORDER BY ... DESC LIMIT 3`)",
        fr: "Classement Top 3 des équipes (`GROUP BY equipo ORDER BY ... DESC LIMIT 3`)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "partidas") &&
            r.analysis.hasGroupBy &&
            /\bGROUP\s+BY\b[\s\S]*\bequipo\b/i.test(r.analysis.normalizedSql) &&
            r.analysis.hasOrderBy &&
            r.analysis.hasOrderDesc &&
            r.analysis.hasLimit &&
            (r.resultRowCount ?? 0) >= 1 &&
            (r.resultRowCount ?? 0) <= 3,
        ),
    },
    {
      id: "n23_m08_bonus_combo",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: una consulta con `WHERE` + `GROUP BY` + `HAVING` + `ORDER BY` + >= 2 agregaciones",
        en: "Bonus: single query with `WHERE` + `GROUP BY` + `HAVING` + `ORDER BY` + >= 2 aggregates",
        fr: "Bonus : requête avec `WHERE` + `GROUP BY` + `HAVING` + `ORDER BY` + >= 2 agrégations",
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
            r.analysis.aggregateFunctions.length >= 2 &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
  ],
  hints: [
    {
      es: "Inserta tus 2 partidas con IDs `41` y `42` incluyendo tu nombre o apellido en `jugador`.",
      en: "Insert your 2 matches using IDs `41` and `42`, including your first or last name in `jugador`.",
      fr: "Insérez vos 2 matchs aux ID `41` et `42` en mettant votre prénom ou nom dans `jugador`.",
    },
    {
      es: "Ranking Top 3: `SELECT equipo, SUM(puntos) AS total FROM partidas GROUP BY equipo ORDER BY total DESC LIMIT 3;`.",
      en: "Top 3 leaderboard: `SELECT equipo, SUM(puntos) AS total FROM partidas GROUP BY equipo ORDER BY total DESC LIMIT 3;`.",
      fr: "Top 3 : `SELECT equipo, SUM(puntos) AS total FROM partidas GROUP BY equipo ORDER BY total DESC LIMIT 3;`.",
    },
    {
      es: "Para el Bonus une `WHERE oficial = 1`, `GROUP BY equipo`, `HAVING AVG(puntos) > 60`, `ORDER BY media DESC` usando `COUNT(*)` y `AVG(puntos)`.",
      en: "For the Bonus combine `WHERE oficial = 1`, `GROUP BY equipo`, `HAVING AVG(puntos) > 60`, `ORDER BY avg_pts DESC` using both `COUNT(*)` and `AVG(puntos)`.",
      fr: "Pour le Bonus combinez `WHERE oficial = 1`, `GROUP BY equipo`, `HAVING AVG(puntos) > 60`, `ORDER BY moy DESC` avec `COUNT(*)` et `AVG(puntos)`.",
    },
  ],
  referenceSolutionSql: `INSERT INTO partidas (id, jugador, equipo, mapa, puntos, asistencias, oficial, fecha) VALUES
  (41, 'Lola Mento', 'Pixel Wolves', 'SkyVault', 91, 9, 1, '2026-03-20'),
  (42, 'Lola Mento', 'Pixel Wolves', 'CyberDock', 87, 8, 1, '2026-03-21');
SELECT COUNT(*) AS total_partidas, ROUND(AVG(puntos), 2) AS media_global FROM partidas;
SELECT equipo, SUM(puntos) AS total_puntos FROM partidas GROUP BY equipo ORDER BY total_puntos DESC LIMIT 3;
SELECT mapa, COUNT(*) AS oficiales FROM partidas WHERE oficial = 1 GROUP BY mapa;
SELECT jugador, COUNT(*) AS jugadas FROM partidas GROUP BY jugador HAVING COUNT(*) >= 3;
SELECT equipo, COUNT(*) AS jugadas, ROUND(AVG(puntos), 2) AS media FROM partidas WHERE oficial = 1 GROUP BY equipo HAVING AVG(puntos) > 65 ORDER BY media DESC;`,
};
