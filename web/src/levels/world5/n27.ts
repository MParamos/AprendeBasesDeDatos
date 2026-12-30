/**
 * World 5 · N27 — Master Combo: JOIN + WHERE + GROUP BY + HAVING.
 * Combines multi-table joins with row filters, aggregations, group filters, and Top 3 rankings.
 */

import { type SqlLevelDefinition } from "../sqlLevelTypes";
import { seedN25LibraryExtras } from "./seed";

export const levelN27: SqlLevelDefinition = {
  id: "N27",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  seedFn: seedN25LibraryExtras,
  briefing: {
    es: "Antes del Reto Final toca unir todo lo aprendido: combina `JOIN`, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY ... DESC` y `LIMIT` para responder preguntas reales sobre los préstamos de la biblioteca.",
    en: "Before the Final Challenge, put everything together: combine `JOIN`, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY ... DESC`, and `LIMIT` to answer real library loan analytics questions.",
    fr: "Avant le défi final, combinez `JOIN`, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY ... DESC` et `LIMIT` pour analyser les emprunts de la bibliothèque.",
  },
  goalSummary: {
    es: "JOIN + GROUP BY, JOIN + WHERE + GROUP BY y JOIN + GROUP BY + HAVING (Bonus: Top 3 completo).",
    en: "JOIN + GROUP BY, JOIN + WHERE + GROUP BY, and JOIN + GROUP BY + HAVING (Bonus: full Top 3).",
    fr: "JOIN + GROUP BY, JOIN + WHERE + GROUP BY et JOIN + GROUP BY + HAVING (Bonus : Top 3 complet).",
  },
  expectedTablesHint: ["autores", "libros", "socios", "prestamos"],
  missions: [
    {
      id: "n27_join_group_by",
      sticky: true,
      label: {
        es: "Ejecutar `JOIN` + `GROUP BY` con `COUNT` o `SUM`",
        en: "Run a `JOIN` + `GROUP BY` with `COUNT` or `SUM`",
        fr: "Exécuter un `JOIN` + `GROUP BY` avec `COUNT` ou `SUM`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasJoin &&
            r.analysis.hasGroupBy &&
            (r.analysis.hasCountStar || r.analysis.hasCountColumn || r.analysis.hasSum) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n27_join_where_group_by",
      sticky: true,
      label: {
        es: "Combinar `JOIN` + `WHERE` (ej. por año/estado) + `GROUP BY`",
        en: "Combine `JOIN` + `WHERE` (e.g. year/status) + `GROUP BY`",
        fr: "Combiner `JOIN` + `WHERE` (ex. année/statut) + `GROUP BY`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasJoin &&
            r.analysis.hasWhere &&
            r.analysis.hasGroupBy &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n27_join_group_having",
      sticky: true,
      label: {
        es: "Detectar los más activos con `JOIN` + `GROUP BY` + `HAVING`",
        en: "Spot the most active records using `JOIN` + `GROUP BY` + `HAVING`",
        fr: "Repérer les plus actifs avec `JOIN` + `GROUP BY` + `HAVING`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasJoin &&
            r.analysis.hasGroupBy &&
            r.analysis.hasHaving &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n27_bonus_top3_combo",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: ranking Top 3 con `LEFT JOIN` (o triple `JOIN`) + `WHERE` + `GROUP BY` + `HAVING` + `ORDER BY ... DESC LIMIT 3`",
        en: "Bonus: Top 3 ranking using `LEFT JOIN` (or triple `JOIN`) + `WHERE` + `GROUP BY` + `HAVING` + `ORDER BY ... DESC LIMIT 3`",
        fr: "Bonus : Top 3 avec `LEFT JOIN` (ou triple `JOIN`) + `WHERE` + `GROUP BY` + `HAVING` + `ORDER BY ... DESC LIMIT 3`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            (r.analysis.hasLeftJoin || r.analysis.joinCount >= 2) &&
            r.analysis.hasWhere &&
            r.analysis.hasGroupBy &&
            r.analysis.hasHaving &&
            r.analysis.hasOrderBy &&
            r.analysis.hasOrderDesc &&
            r.analysis.hasLimit &&
            (r.resultRowCount ?? 0) >= 1 &&
            (r.resultRowCount ?? 0) <= 3,
        ),
    },
  ],
  hints: [
    {
      es: "Préstamos por socio: `SELECT s.nombre, COUNT(p.id) AS total FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id GROUP BY s.id, s.nombre;`.",
      en: "Loans per member: `SELECT s.nombre, COUNT(p.id) AS total FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id GROUP BY s.id, s.nombre;`.",
      fr: "Emprunts par membre : `SELECT s.nombre, COUNT(p.id) AS total FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id GROUP BY s.id, s.nombre;`.",
    },
    {
      es: "Filtra por año `WHERE p.anio = 2025` y agrupa con `HAVING COUNT(p.id) >= 1`.",
      en: "Filter by year `WHERE p.anio = 2025` and filter groups using `HAVING COUNT(p.id) >= 1`.",
      fr: "Filtrez par année `WHERE p.anio = 2025` et regroupez avec `HAVING COUNT(p.id) >= 1`.",
    },
    {
      es: "Bonus Top 3: `SELECT s.nombre, COUNT(p.id) AS total FROM socios s LEFT JOIN prestamos p ON s.id = p.socio_id WHERE s.ciudad <> '' GROUP BY s.id, s.nombre HAVING COUNT(p.id) >= 1 ORDER BY total DESC LIMIT 3;`.",
      en: "Top 3 Bonus: `SELECT s.nombre, COUNT(p.id) AS total FROM socios s LEFT JOIN prestamos p ON s.id = p.socio_id WHERE s.ciudad <> '' GROUP BY s.id, s.nombre HAVING COUNT(p.id) >= 1 ORDER BY total DESC LIMIT 3;`.",
      fr: "Bonus Top 3 : `SELECT s.nombre, COUNT(p.id) AS total FROM socios s LEFT JOIN prestamos p ON s.id = p.socio_id WHERE s.ciudad <> '' GROUP BY s.id, s.nombre HAVING COUNT(p.id) >= 1 ORDER BY total DESC LIMIT 3;`.",
    },
  ],
  referenceSolutionSql: `SELECT s.nombre, COUNT(p.id) AS total FROM socios s LEFT JOIN prestamos p ON s.id = p.socio_id WHERE p.anio >= 2024 GROUP BY s.id, s.nombre HAVING COUNT(p.id) >= 1 ORDER BY total DESC LIMIT 3;`,
};
