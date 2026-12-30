/**
 * World 2 · N09 — INSERT I (Stock the Shelf).
 * Inherits `videojuegos` from N08; validates custom student-authored rows (anti-parrot).
 */

import { hasTable } from "../../engine/semanticValidator";
import {
  hasExplicitInsertColumns,
  isTargetTable,
  type SqlLevelDefinition,
} from "../sqlLevelTypes";

function countValidDistinctGames(
  ctx: Parameters<SqlLevelDefinition["missions"][number]["evaluate"]>[0],
): { validCount: number; distinctPrices: number; distinctYears: number } {
  if (!hasTable(ctx.session, "videojuegos")) {
    return { validCount: 0, distinctPrices: 0, distinctYears: 0 };
  }
  const data = ctx.session.getTableData("videojuegos");
  const idx = (name: string) =>
    data.columns.findIndex((c) => c.toLowerCase() === name.toLowerCase());
  const iTitulo = idx("titulo");
  const iAnio = idx("anio");
  const iPrecio = idx("precio");

  const titles = new Set<string>();
  const prices = new Set<number>();
  const years = new Set<number>();

  for (const row of data.rows) {
    const titulo = iTitulo >= 0 ? row[iTitulo] : null;
    const anio = iAnio >= 0 ? row[iAnio] : null;
    const precio = iPrecio >= 0 ? row[iPrecio] : null;

    if (typeof titulo !== "string" || titulo.trim().length === 0) continue;
    if (typeof anio !== "number" || anio < 1970 || anio > 2030) continue;
    if (typeof precio !== "number" || precio <= 0) continue;

    titles.add(titulo.trim().toLowerCase());
    prices.add(precio);
    years.add(anio);
  }

  return {
    validCount: titles.size,
    distinctPrices: prices.size,
    distinctYears: years.size,
  };
}

export const levelN09: SqlLevelDefinition = {
  id: "N09",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  briefing: {
    es: "Tu estantería `videojuegos` existe pero está vacía. Inserta al menos 4 juegos inventados por ti (año 1970–2030, precio > 0) con precios o años variados. No hay lista obligatoria: ¡tú eres el dueño de la tienda!",
    en: "Your `videojuegos` shelf exists, yet it is empty. Insert at least 4 games of your own choosing (year 1970–2030, price > 0) with varied prices or years. There is no fixed list—you own the shop!",
    fr: "Votre rayon `videojuegos` existe mais il est vide. Insérez au moins 4 jeux de votre choix (année 1970–2030, prix > 0) avec des prix ou années variés. Aucune liste imposée : c'est votre boutique !",
  },
  goalSummary: {
    es: "Inserta >= 4 videojuegos válidos propios usando columnas explícitas y compruébalos con SELECT.",
    en: "Insert >= 4 valid custom video games with explicit columns and verify them with SELECT.",
    fr: "Insérez >= 4 jeux vidéo valides personnalisés avec colonnes explicites puis vérifiez avec SELECT.",
  },
  expectedTablesHint: ["videojuegos"],
  starterSql: `INSERT INTO videojuegos (id, titulo, genero, anio, precio)\nVALUES (1, '', '', 1995, 19.99);`,
  missions: [
    {
      id: "n09_explicit_insert",
      sticky: true,
      label: {
        es: "Ejecutar INSERT indicando los nombres de columna",
        en: "Run an INSERT listing explicit column names",
        fr: "Exécuter un INSERT avec les noms de colonnes explicites",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "INSERT" &&
            isTargetTable(r, "videojuegos") &&
            hasExplicitInsertColumns(r.analysis.normalizedSql),
        ),
    },
    {
      id: "n09_min_four_valid_games",
      label: {
        es: "Guardar al menos 4 videojuegos distintos y válidos (precio > 0, año 1970–2030)",
        en: "Store at least 4 distinct valid games (price > 0, year 1970–2030)",
        fr: "Stocker au moins 4 jeux distincts valides (prix > 0, année 1970–2030)",
      },
      evaluate: (ctx) => {
        const stats = countValidDistinctGames(ctx);
        return stats.validCount >= 4 && (stats.distinctPrices >= 2 || stats.distinctYears >= 2);
      },
    },
    {
      id: "n09_verify_select",
      sticky: true,
      label: {
        es: "Comprobar tu escaparate con un SELECT sobre `videojuegos`",
        en: "Verify your shelf using SELECT on `videojuegos`",
        fr: "Vérifier votre vitrine avec un SELECT sur `videojuegos`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n09_bonus_multi_row",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: insertar varias filas en UNA sola sentencia VALUES (...), (...)",
        en: "Bonus: insert multiple rows in a SINGLE VALUES (...), (...) statement",
        fr: "Bonus : insérer plusieurs lignes en UNE seule requête VALUES (...), (...)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "INSERT" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.isMultiRowInsert,
        ),
    },
  ],
  hints: [
    {
      es: "Las comillas simples `'texto'` son obligatorias para `titulo` y `genero`; los números van sin comillas.",
      en: "Single quotes `'text'` are required for `titulo` and `genero`; numbers omit quotes.",
      fr: "Les apostrophes `'texte'` sont requises pour `titulo` et `genero` ; les nombres restent sans apostrophes.",
    },
    {
      es: "Ejemplo de inserción múltiple: `INSERT INTO videojuegos (id, titulo, genero, anio, precio) VALUES (2, 'A', 'RPG', 1998, 25.0), (3, 'B', 'Arcade', 1986, 15.5);`",
      en: "Multi-row example: `INSERT INTO videojuegos (id, titulo, genero, anio, precio) VALUES (2, 'A', 'RPG', 1998, 25.0), (3, 'B', 'Arcade', 1986, 15.5);`",
      fr: "Exemple multiple : `INSERT INTO videojuegos (id, titulo, genero, anio, precio) VALUES (2, 'A', 'RPG', 1998, 25.0), (3, 'B', 'Arcade', 1986, 15.5);`",
    },
    {
      es: "Después de insertar tus 4 juegos, ejecuta `SELECT * FROM videojuegos;` para completar la verificación.",
      en: "After inserting your 4 games, run `SELECT * FROM videojuegos;` to finish verification.",
      fr: "Après avoir inséré vos 4 jeux, exécutez `SELECT * FROM videojuegos;` pour vérifier.",
    },
  ],
  referenceSolutionSql: `INSERT INTO videojuegos (id, titulo, genero, anio, precio)
VALUES
  (1, 'Pixel Odyssey', 'RPG', 1996, 34.95),
  (2, 'Turbo Kart 64', 'Carreras', 1997, 24.50),
  (3, 'Cyber Ninja', 'Accion', 1991, 18.00),
  (4, 'Star Blocks', 'Puzzle', 1989, 12.90);
SELECT * FROM videojuegos;`,
};
