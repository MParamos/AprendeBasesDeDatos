/**
 * World 2 · N14 — SELECT II (Precision Searches).
 * Adds 6 non-colliding warehouse restock rows so compound filters shine over any student DB.
 */

import { hasTable } from "../../engine/semanticValidator";
import type { SqlDatabaseSession } from "../../engine/sqlJsRuntime";
import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";

const WAREHOUSE_RESTOCK = [
  [201, "Super Zelda Retro", "Aventura", 1991, 44.99],
  [202, "Metroid Classic", "Accion", 1986, 29.5],
  [203, "Mega Drift Turbo", "Carreras", 1994, 19.99],
  [204, "Puzzle Quest 98", "Puzzle", 1998, 9.95],
  [205, "Dragon Pixel Saga", "RPG", 1993, 54.0],
  [206, "Super Castle DX", "Aventura", 1997, 32.0],
] as const;

function seedWarehouseRestock(session: SqlDatabaseSession): void {
  if (!hasTable(session, "videojuegos")) return;
  const schema = session.getTableInfo("videojuegos");
  const baseCols = ["id", "titulo", "genero", "anio", "precio"];
  const extraNotNull = schema.filter(
    (c) => !baseCols.includes(c.name.toLowerCase()) && c.notNull && c.defaultValue === null && c.pk === 0,
  );
  const cols = [...baseCols, ...extraNotNull.map((c) => c.name)];
  const extraDefaults = extraNotNull.map((c) =>
    /INT|REAL|FLOAT|DOUBLE|NUM/i.test(c.type) ? "3" : "'Retro'",
  );
  const suffix = extraDefaults.length > 0 ? `, ${extraDefaults.join(", ")}` : "";

  const valuesSql = WAREHOUSE_RESTOCK.map(
    ([id, titulo, genero, anio, precio]) =>
      `(${id}, '${titulo}', '${genero}', ${anio}, ${precio}${suffix})`,
  ).join(",\n");

  session.execute(
    `INSERT OR IGNORE INTO videojuegos (${cols.join(", ")}) VALUES\n${valuesSql};`,
  );
}

export const levelN14: SqlLevelDefinition = {
  id: "N14",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  seedFn: seedWarehouseRestock,
  briefing: {
    es: "Ha llegado una reposición de almacén (+6 clásicos retro con IDs 201–206, conservando intactos tus juegos). Domina búsquedas precisas combinando `AND`/`OR`, `LIKE`, `BETWEEN`/`IN`, `ORDER BY ... DESC` y `LIMIT`.",
    en: "A warehouse restock arrived (+6 retro classics with IDs 201–206, keeping all your games intact). Master precision queries combining `AND`/`OR`, `LIKE`, `BETWEEN`/`IN`, `ORDER BY ... DESC`, and `LIMIT`.",
    fr: "Un réassort d'entrepôt est arrivé (+6 classiques rétro aux ID 201–206, vos jeux restent intacts). Maîtrisez `AND`/`OR`, `LIKE`, `BETWEEN`/`IN`, `ORDER BY ... DESC` et `LIMIT`.",
  },
  goalSummary: {
    es: "Ejecuta filtros AND/OR, LIKE, BETWEEN/IN y ordenación ORDER BY ... DESC LIMIT.",
    en: "Run AND/OR, LIKE, BETWEEN/IN, and ORDER BY ... DESC LIMIT queries.",
    fr: "Exécutez AND/OR, LIKE, BETWEEN/IN et ORDER BY ... DESC LIMIT.",
  },
  expectedTablesHint: ["videojuegos", "clientes"],
  missions: [
    {
      id: "n14_compound_where",
      sticky: true,
      label: {
        es: "Filtro compuesto con `AND` u `OR` sobre `videojuegos`",
        en: "Compound filter with `AND` or `OR` on `videojuegos`",
        fr: "Filtre composé avec `AND` ou `OR` sur `videojuegos`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere &&
            (r.analysis.hasAnd || r.analysis.hasOr),
        ),
    },
    {
      id: "n14_like_search",
      sticky: true,
      label: {
        es: "Búsqueda parcial de texto con `LIKE`",
        en: "Partial text search using `LIKE`",
        fr: "Recherche textuelle partielle avec `LIKE`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasLike,
        ),
    },
    {
      id: "n14_between_or_in",
      sticky: true,
      label: {
        es: "Filtro por rango o lista con `BETWEEN` o `IN (...)`",
        en: "Range or list filter using `BETWEEN` or `IN (...)`",
        fr: "Filtre par intervalle ou liste avec `BETWEEN` ou `IN (...)`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            (r.analysis.hasBetween || r.analysis.hasIn),
        ),
    },
    {
      id: "n14_order_desc_limit",
      sticky: true,
      label: {
        es: "Ordenar con `ORDER BY ... DESC` y recortar con `LIMIT`",
        en: "Sort using `ORDER BY ... DESC` and slice with `LIMIT`",
        fr: "Trier avec `ORDER BY ... DESC` et limiter avec `LIMIT`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasOrderBy &&
            r.analysis.hasOrderDesc &&
            r.analysis.hasLimit,
        ),
    },
    {
      id: "n14_bonus_combo",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: combinar `WHERE` compuesto + `ORDER BY` + `LIMIT` en una sola consulta",
        en: "Bonus: combine compound `WHERE` + `ORDER BY` + `LIMIT` in a single query",
        fr: "Bonus : combiner `WHERE` composé + `ORDER BY` + `LIMIT` en une seule requête",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere &&
            (r.analysis.hasAnd || r.analysis.hasOr) &&
            r.analysis.hasOrderBy &&
            r.analysis.hasLimit,
        ),
    },
  ],
  hints: [
    {
      es: "Ejemplo `LIKE`: `SELECT titulo FROM videojuegos WHERE titulo LIKE '%Super%';`.",
      en: "`LIKE` example: `SELECT titulo FROM videojuegos WHERE titulo LIKE '%Super%';`.",
      fr: "Exemple `LIKE` : `SELECT titulo FROM videojuegos WHERE titulo LIKE '%Super%';`.",
    },
    {
      es: "Ejemplo `BETWEEN`: `SELECT titulo, anio FROM videojuegos WHERE anio BETWEEN 1990 AND 1997;`.",
      en: "`BETWEEN` example: `SELECT titulo, anio FROM videojuegos WHERE anio BETWEEN 1990 AND 1997;`.",
      fr: "Exemple `BETWEEN` : `SELECT titulo, anio FROM videojuegos WHERE anio BETWEEN 1990 AND 1997;`.",
    },
    {
      es: "Combo Bonus: `SELECT titulo, precio FROM videojuegos WHERE precio >= 20 AND anio >= 1990 ORDER BY precio DESC LIMIT 3;`.",
      en: "Bonus combo: `SELECT titulo, precio FROM videojuegos WHERE precio >= 20 AND anio >= 1990 ORDER BY precio DESC LIMIT 3;`.",
      fr: "Combo Bonus : `SELECT titulo, precio FROM videojuegos WHERE precio >= 20 AND anio >= 1990 ORDER BY precio DESC LIMIT 3;`.",
    },
  ],
  referenceSolutionSql: `SELECT titulo, genero FROM videojuegos WHERE titulo LIKE '%Super%';
SELECT titulo, anio FROM videojuegos WHERE anio BETWEEN 1990 AND 1997;
SELECT titulo, precio FROM videojuegos WHERE precio >= 15 AND anio >= 1990 ORDER BY precio DESC LIMIT 3;`,
};
