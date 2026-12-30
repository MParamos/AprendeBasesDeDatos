/**
 * World 5 · N25 — Joining Tables: INNER JOIN.
 * Connects `libros`, `autores`, `socios`, and `prestamos` using the interactive key matcher.
 */

import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";
import { seedN25LibraryExtras } from "./seed";

function refsTables(normalizedSql: string, names: readonly string[]): boolean {
  return names.every((name) => new RegExp(`\\b${name}\\b`, "i").test(normalizedSql));
}

export const levelN25: SqlLevelDefinition = {
  id: "N25",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  visualizerKind: "inner_join_matcher",
  seedFn: seedN25LibraryExtras,
  briefing: {
    es: "Se han añadido `socios` y `prestamos` vinculados a tus propios libros. Explora el emparejador visual y cruza `libros` con `autores` usando `INNER JOIN`, alias cortos y filtros `WHERE` (Bonus: triple JOIN de 3 tablas).",
    en: "We added `socios` and `prestamos` linked to your own books. Explore the key-matching visualizer and combine `libros` with `autores` using `INNER JOIN`, short aliases, and `WHERE` filters (Bonus: 3-table JOIN).",
    fr: "Les tables `socios` et `prestamos` ont été ajoutées à vos propres livres. Parcourez le schéma d'appariement puis croisez `libros` et `autores` avec `INNER JOIN`, des alias courts et `WHERE` (Bonus : triple JOIN).",
  },
  goalSummary: {
    es: "INNER JOIN `libros`+`autores`, consulta con alias+`WHERE` y conteo comparativo (Bonus: 3 tablas).",
    en: "INNER JOIN `libros`+`autores`, aliased+`WHERE` query, and row count check (Bonus: 3 tables).",
    fr: "INNER JOIN `libros`+`autores`, requête avec alias+`WHERE` et comptage comparatif (Bonus : 3 tables).",
  },
  expectedTablesHint: ["autores", "libros", "socios", "prestamos"],
  missions: [
    {
      id: "n25_inner_join_basic",
      sticky: true,
      label: {
        es: "Cruzar `libros` y `autores` mediante `INNER JOIN`",
        en: "Join `libros` and `autores` using `INNER JOIN`",
        fr: "Joindre `libros` et `autores` avec `INNER JOIN`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasInnerJoin &&
            refsTables(r.analysis.normalizedSql, ["libros", "autores"]) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n25_aliases_and_where",
      sticky: true,
      label: {
        es: "Repetir el `INNER JOIN` usando alias cortos (`l`, `a`) y un filtro `WHERE`",
        en: "Repeat the `INNER JOIN` using short table aliases (`l`, `a`) and a `WHERE` filter",
        fr: "Répéter `INNER JOIN` avec des alias courts (`l`, `a`) et un filtre `WHERE`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasInnerJoin &&
            r.analysis.hasWhere &&
            refsTables(r.analysis.normalizedSql, ["libros", "autores"]) &&
            /\b[a-z]\w*\.\w+\b/i.test(r.analysis.normalizedSql) &&
            /\b(?:FROM|JOIN)\s+(?:libros|autores)\s+(?:AS\s+)?(?!ON\b|WHERE\b|INNER\b|LEFT\b|JOIN\b)[a-z]\w*/i.test(
              r.analysis.normalizedSql,
            ) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n25_compare_counts",
      sticky: true,
      label: {
        es: "Comprobar el total con `COUNT` sobre `autores` o sobre el `INNER JOIN`",
        en: "Compare counts using `COUNT` on `autores` or across the `INNER JOIN`",
        fr: "Comparer les totaux avec `COUNT` sur `autores` ou sur le `INNER JOIN`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            (r.analysis.hasCountStar || r.analysis.hasCountColumn) &&
            (isTargetTable(r, "autores") || r.analysis.hasInnerJoin),
        ),
    },
    {
      id: "n25_bonus_triple_join",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: `INNER JOIN` de 3 tablas (`socios` + `prestamos` + `libros`)",
        en: "Bonus: 3-table `INNER JOIN` (`socios` + `prestamos` + `libros`)",
        fr: "Bonus : `INNER JOIN` sur 3 tables (`socios` + `prestamos` + `libros`)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.joinCount >= 2 &&
            refsTables(r.analysis.normalizedSql, ["socios", "prestamos", "libros"]) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
  ],
  hints: [
    {
      es: "Básico: `SELECT l.titulo, a.nombre FROM libros l INNER JOIN autores a ON l.autor_id = a.id;`.",
      en: "Basic: `SELECT l.titulo, a.nombre FROM libros l INNER JOIN autores a ON l.autor_id = a.id;`.",
      fr: "Basique : `SELECT l.titulo, a.nombre FROM libros l INNER JOIN autores a ON l.autor_id = a.id;`.",
    },
    {
      es: "Añade `WHERE a.pais = 'España'` (o cualquier país de tu tabla) para filtrar filas emparejadas.",
      en: "Add `WHERE a.pais = 'España'` (or any country present in your table) to filter matched rows.",
      fr: "Ajoutez `WHERE a.pais = 'España'` pour filtrer les lignes appariées.",
    },
    {
      es: "Triple JOIN Bonus: `SELECT s.nombre, l.titulo FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id INNER JOIN libros l ON p.libro_id = l.id;`.",
      en: "Triple JOIN Bonus: `SELECT s.nombre, l.titulo FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id INNER JOIN libros l ON p.libro_id = l.id;`.",
      fr: "Bonus triple JOIN : `SELECT s.nombre, l.titulo FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id INNER JOIN libros l ON p.libro_id = l.id;`.",
    },
  ],
  referenceSolutionSql: `SELECT l.titulo, a.nombre FROM libros l INNER JOIN autores a ON l.autor_id = a.id WHERE a.pais = 'España';
SELECT COUNT(*) AS total_autores FROM autores;
SELECT s.nombre, l.titulo FROM socios s INNER JOIN prestamos p ON s.id = p.socio_id INNER JOIN libros l ON p.libro_id = l.id;`,
};
