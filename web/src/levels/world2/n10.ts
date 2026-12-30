/**
 * World 2 · N10 — SELECT I (Explore & Filter).
 * Inherits student rows from N09. Adds 2 retro classics ONLY if the catalog lacks variance.
 */

import { hasTable } from "../../engine/semanticValidator";
import type { SqlDatabaseSession } from "../../engine/sqlJsRuntime";
import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";

function seedVarianceIfNeeded(session: SqlDatabaseSession): void {
  if (!hasTable(session, "videojuegos")) return;
  const data = session.getTableData("videojuegos");
  const idx = (name: string) =>
    data.columns.findIndex((c) => c.toLowerCase() === name.toLowerCase());
  const iPrice = idx("precio");
  const iYear = idx("anio");

  const prices = new Set(data.rows.map((r) => (iPrice >= 0 ? r[iPrice] : null)));
  const years = new Set(data.rows.map((r) => (iYear >= 0 ? r[iYear] : null)));
  if (data.rows.length >= 4 && (prices.size >= 2 || years.size >= 2)) {
    return;
  }

  const schema = session.getTableInfo("videojuegos");
  const baseCols = ["id", "titulo", "genero", "anio", "precio"];
  const extraNotNull = schema.filter(
    (c) => !baseCols.includes(c.name.toLowerCase()) && c.notNull && c.defaultValue === null && c.pk === 0,
  );
  const cols = [...baseCols, ...extraNotNull.map((c) => c.name)];
  const extraDefaults = extraNotNull.map((c) =>
    /INT|REAL|FLOAT|DOUBLE|NUM/i.test(c.type) ? "1" : "'Retro'",
  );

  const suffix = extraDefaults.length > 0 ? `, ${extraDefaults.join(", ")}` : "";
  session.execute(
    `INSERT OR IGNORE INTO videojuegos (${cols.join(", ")}) VALUES (101, 'Chrono Pixel', 'RPG', 1995, 39.99${suffix});
     INSERT OR IGNORE INTO videojuegos (${cols.join(", ")}) VALUES (102, 'Bit Runner', 'Arcade', 1984, 12.50${suffix});`,
  );
}

export const levelN10: SqlLevelDefinition = {
  id: "N10",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  seedFn: seedVarianceIfNeeded,
  briefing: {
    es: "Ahora toca consultar tu propio catálogo en `videojuegos`. Practica leer todas las columnas, proyectar solo las que te interesan y filtrar con `WHERE` para devolver un subconjunto exacto de tus filas.",
    en: "Now query your own `videojuegos` catalog. Practice reading all columns, projecting just a subset of columns, and filtering with `WHERE` to return a strict subset of your rows.",
    fr: "Interrogez maintenant votre propre catalogue `videojuegos`. Entraînez-vous à lire toutes les colonnes, à projeter certaines colonnes et à filtrer avec `WHERE` pour obtenir un sous-ensemble strict.",
  },
  goalSummary: {
    es: "Ejecuta SELECT *, una proyección de columnas y un WHERE selectivo sobre tus videojuegos.",
    en: "Run SELECT *, a column projection, and a selective WHERE query over your games.",
    fr: "Exécutez SELECT *, une projection de colonnes et un WHERE sélectif sur vos jeux.",
  },
  expectedTablesHint: ["videojuegos"],
  missions: [
    {
      id: "n10_select_star",
      sticky: true,
      label: {
        es: "Leer todo el catálogo con `SELECT * FROM videojuegos;`",
        en: "Read the whole catalog using `SELECT * FROM videojuegos;`",
        fr: "Lire tout le catalogue avec `SELECT * FROM videojuegos;`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasSelectStar,
        ),
    },
    {
      id: "n10_projection",
      sticky: true,
      label: {
        es: "Proyectar solo 2 o 3 columnas concretas (sin `*`)",
        en: "Project only 2 or 3 specific columns (no `*`)",
        fr: "Projeter uniquement 2 ou 3 colonnes précises (sans `*`)",
      },
      evaluate: (ctx) => {
        if (!hasTable(ctx.session, "videojuegos")) return false;
        const totalCols = ctx.session.getTableInfo("videojuegos").length;
        return ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            !r.analysis.hasSelectStar &&
            (r.resultColumnCount ?? 0) >= 2 &&
            (r.resultColumnCount ?? 0) < totalCols,
        );
      },
    },
    {
      id: "n10_where_subset",
      sticky: true,
      label: {
        es: "Filtrar con `WHERE` devolviendo un subconjunto estricto (>= 1 fila y < total)",
        en: "Filter with `WHERE` returning a strict subset (>= 1 row and < total)",
        fr: "Filtrer avec `WHERE` en renvoyant un sous-ensemble strict (>= 1 ligne et < total)",
      },
      evaluate: (ctx) => {
        if (!hasTable(ctx.session, "videojuegos")) return false;
        const totalRows = ctx.session.getTableData("videojuegos").rows.length;
        return ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere &&
            (r.resultRowCount ?? 0) >= 1 &&
            (r.resultRowCount ?? 0) < totalRows,
        );
      },
    },
    {
      id: "n10_bonus_exact_filter",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: filtrar por `titulo` o `genero` exacto encontrando al menos 1 juego",
        en: "Bonus: filter by exact `titulo` or `genero` matching at least 1 game",
        fr: "Bonus : filtrer par `titulo` ou `genero` exact trouvant au moins 1 jeu",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere &&
            /\b(titulo|genero)\s*=/i.test(r.analysis.normalizedSql) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
  ],
  hints: [
    {
      es: "Proyección: `SELECT titulo, precio FROM videojuegos;` (sin asterisco).",
      en: "Projection: `SELECT titulo, precio FROM videojuegos;` (omit the asterisk).",
      fr: "Projection : `SELECT titulo, precio FROM videojuegos;` (sans astérisque).",
    },
    {
      es: "Elige un umbral de precio o año que esté entre el mínimo y el máximo de *tus* propios juegos: `WHERE precio > 20`.",
      en: "Pick a price or year threshold sitting between the min and max of *your* own games: `WHERE precio > 20`.",
      fr: "Choisissez un seuil entre le min et le max de *vos* propres jeux : `WHERE precio > 20`.",
    },
    {
      es: "Para el Bonus busca un texto exacto de tu tabla: `SELECT * FROM videojuegos WHERE genero = 'RPG';`.",
      en: "For the Bonus match an exact text value in your table: `SELECT * FROM videojuegos WHERE genero = 'RPG';`.",
      fr: "Pour le Bonus cherchez un texte exact de votre table : `SELECT * FROM videojuegos WHERE genero = 'RPG';`.",
    },
  ],
  referenceSolutionSql: `SELECT * FROM videojuegos;
SELECT titulo, precio FROM videojuegos;
SELECT titulo, precio FROM videojuegos WHERE precio > 20;
SELECT titulo, genero FROM videojuegos WHERE genero = 'RPG';`,
};
