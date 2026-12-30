/**
 * World 5 · N26 — Leave No Row Behind: LEFT JOIN & IS NULL.
 * Contrasts `INNER JOIN` vs `LEFT JOIN` and highlights `COUNT(col)` vs `COUNT(*)`.
 */

import { hasTable } from "../../engine/semanticValidator";
import { type SqlLevelDefinition } from "../sqlLevelTypes";
import { seedN25LibraryExtras } from "./seed";

function refsAnyPair(normalizedSql: string): boolean {
  const hasAutLib = /\bautores\b/i.test(normalizedSql) && /\blibros\b/i.test(normalizedSql);
  const hasSocPre = /\bsocios\b/i.test(normalizedSql) && /\bprestamos\b/i.test(normalizedSql);
  return hasAutLib || hasSocPre;
}

export const levelN26: SqlLevelDefinition = {
  id: "N26",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  visualizerKind: "left_join_null_diff",
  seedFn: seedN25LibraryExtras,
  briefing: {
    es: "Compara `INNER JOIN` frente a `LEFT JOIN` en el visualizador: cuando un autor no tiene libros (o un socio no tiene préstamos), `LEFT JOIN` lo conserva rellenando la derecha con `NULL` (Regla 3 de Codd). Cuidado con `COUNT(*)` vs `COUNT(l.id)`.",
    en: "Compare `INNER JOIN` vs `LEFT JOIN` in the visualizer: unmatched authors or members are preserved with `NULL` on the right side (Codd's Rule 3). Watch out for the `COUNT(*)` vs `COUNT(l.id)` trap!",
    fr: "Comparez `INNER JOIN` et `LEFT JOIN` dans le visualiseur : les lignes sans correspondance sont conservées avec `NULL` à droite (Règle 3 de Codd). Attention au piège `COUNT(*)` vs `COUNT(l.id)` !",
  },
  goalSummary: {
    es: "Usa LEFT JOIN completo, filtra huérfanos con WHERE ... IS NULL y domina COUNT(col).",
    en: "Run a full LEFT JOIN, isolate unmatched rows with WHERE ... IS NULL, and master COUNT(col).",
    fr: "Exécutez un LEFT JOIN complet, isolez les absences avec WHERE ... IS NULL et utilisez COUNT(col).",
  },
  expectedTablesHint: ["autores", "libros", "socios", "prestamos"],
  missions: [
    {
      id: "n26_left_join_all",
      sticky: true,
      label: {
        es: "`LEFT JOIN` mostrando TODOS los `autores` junto a sus `libros` (incluidos `NULL`)",
        en: "`LEFT JOIN` listing ALL `autores` alongside their `libros` (including `NULL`s)",
        fr: "`LEFT JOIN` affichant TOUS les `autores` avec leurs `libros` (`NULL` inclus)",
      },
      evaluate: (ctx) => {
        if (!hasTable(ctx.session, "autores")) return false;
        const authorCount = ctx.session.getTableData("autores").rows.length;
        return ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasLeftJoin &&
            /\bautores\b/i.test(r.analysis.normalizedSql) &&
            /\blibros\b/i.test(r.analysis.normalizedSql) &&
            (r.resultRowCount ?? 0) >= authorCount,
        );
      },
    },
    {
      id: "n26_left_join_unmatched",
      sticky: true,
      label: {
        es: "Encontrar registros sin pareja usando `LEFT JOIN` + `WHERE ... IS NULL`",
        en: "Find unmatched rows using `LEFT JOIN` + `WHERE ... IS NULL`",
        fr: "Trouver les lignes sans correspondance avec `LEFT JOIN` + `WHERE ... IS NULL`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasLeftJoin &&
            r.analysis.hasWhere &&
            r.analysis.hasIsNull &&
            refsAnyPair(r.analysis.normalizedSql) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n26_is_null_safe",
      sticky: true,
      label: {
        es: "Usar `IS NULL` correctamente (nunca `= NULL`) devolviendo resultados reales",
        en: "Use `IS NULL` properly (never `= NULL`) returning real matches",
        fr: "Utiliser `IS NULL` correctement (jamais `= NULL`) avec des résultats réels",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasIsNull &&
            !/=\s*NULL\b/i.test(r.analysis.normalizedSql) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n26_bonus_count_col_zero",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: `LEFT JOIN` + `GROUP BY` + `COUNT(columna)` (sin `COUNT(*)`) mostrando los `0`",
        en: "Bonus: `LEFT JOIN` + `GROUP BY` + `COUNT(column)` (no `COUNT(*)`) showing `0` counts",
        fr: "Bonus : `LEFT JOIN` + `GROUP BY` + `COUNT(colonne)` (sans `COUNT(*)`) affichant les `0`",
      },
      evaluate: (ctx) => {
        if (!hasTable(ctx.session, "autores") || !hasTable(ctx.session, "socios")) return false;
        const minParents = Math.min(
          ctx.session.getTableData("autores").rows.length,
          ctx.session.getTableData("socios").rows.length,
        );
        return ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasLeftJoin &&
            r.analysis.hasGroupBy &&
            r.analysis.hasCountColumn &&
            !r.analysis.hasCountStar &&
            (r.resultRowCount ?? 0) >= minParents,
        );
      },
    },
  ],
  hints: [
    {
      es: "Todos los autores: `SELECT a.nombre, l.titulo FROM autores a LEFT JOIN libros l ON a.id = l.autor_id;`.",
      en: "All authors: `SELECT a.nombre, l.titulo FROM autores a LEFT JOIN libros l ON a.id = l.autor_id;`.",
      fr: "Tous les auteurs : `SELECT a.nombre, l.titulo FROM autores a LEFT JOIN libros l ON a.id = l.autor_id;`.",
    },
    {
      es: "Sin libros: `SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;`.",
      en: "Without books: `SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;`.",
      fr: "Sans livre : `SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;`.",
    },
    {
      es: "Bonus: `SELECT a.nombre, COUNT(l.id) AS total_libros FROM autores a LEFT JOIN libros l ON a.id = l.autor_id GROUP BY a.id, a.nombre;`.",
      en: "Bonus: `SELECT a.nombre, COUNT(l.id) AS total_books FROM autores a LEFT JOIN libros l ON a.id = l.autor_id GROUP BY a.id, a.nombre;`.",
      fr: "Bonus : `SELECT a.nombre, COUNT(l.id) AS nb_livres FROM autores a LEFT JOIN libros l ON a.id = l.autor_id GROUP BY a.id, a.nombre;`.",
    },
  ],
  referenceSolutionSql: `SELECT a.nombre, l.titulo FROM autores a LEFT JOIN libros l ON a.id = l.autor_id;
SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;
SELECT a.nombre, COUNT(l.id) AS total_libros FROM autores a LEFT JOIN libros l ON a.id = l.autor_id GROUP BY a.id, a.nombre;`,
};
