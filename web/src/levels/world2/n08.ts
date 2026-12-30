/**
 * World 2 · N08 — CREATE TABLE I (Your First Table).
 * Starts the PixelVault `world_chain` with the `videojuegos` table.
 */

import { hasColumns, hasTable } from "../../engine/semanticValidator";
import type { SqlLevelDefinition } from "../sqlLevelTypes";

export const levelN08: SqlLevelDefinition = {
  id: "N08",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  briefing: {
    es: "Bienvenido a PixelVault, una tienda de videojuegos retro. Antes de guardar ningún juego necesitas definir los cimientos: la tabla `videojuegos` con sus columnas, tipos de datos y clave primaria.",
    en: "Welcome to PixelVault, a retro video game shop. Before storing any games, build the foundation: the `videojuegos` table with proper columns, data types, and a primary key.",
    fr: "Bienvenue chez PixelVault, une boutique de jeux rétro. Avant d'enregistrer le moindre jeu, définissez les fondations : la table `videojuegos`, ses colonnes, ses types et sa clé primaire.",
  },
  goalSummary: {
    es: "Crea la tabla videojuegos con id (PRIMARY KEY), titulo, genero, anio y precio.",
    en: "Create the videojuegos table with id (PRIMARY KEY), titulo, genero, anio, and precio.",
    fr: "Créez la table videojuegos avec id (PRIMARY KEY), titulo, genero, anio et precio.",
  },
  expectedTablesHint: ["videojuegos"],
  starterSql: `CREATE TABLE videojuegos (\n  id INTEGER PRIMARY KEY,\n  \n);`,
  missions: [
    {
      id: "n08_table_exists",
      label: {
        es: "Crear la tabla `videojuegos`",
        en: "Create the `videojuegos` table",
        fr: "Créer la table `videojuegos`",
      },
      evaluate: (ctx) => hasTable(ctx.session, "videojuegos"),
    },
    {
      id: "n08_required_columns",
      label: {
        es: "Incluir columnas: id, titulo, genero, anio, precio",
        en: "Include columns: id, titulo, genero, anio, precio",
        fr: "Inclure les colonnes : id, titulo, genero, anio, precio",
      },
      evaluate: (ctx) =>
        hasColumns(ctx.session, "videojuegos", ["id", "titulo", "genero", "anio", "precio"]),
    },
    {
      id: "n08_primary_key",
      label: {
        es: "Definir una clave primaria (PRIMARY KEY)",
        en: "Define a primary key (PRIMARY KEY)",
        fr: "Définir une clé primaire (PRIMARY KEY)",
      },
      evaluate: (ctx) =>
        hasTable(ctx.session, "videojuegos") &&
        ctx.session.getTableInfo("videojuegos").some((col) => col.pk > 0),
    },
    {
      id: "n08_bonus_quality",
      isBonus: true,
      label: {
        es: "Bonus: añadir columna extra (ej. plataforma/stock) o NOT NULL en titulo",
        en: "Bonus: add an extra column (e.g. plataforma/stock) or NOT NULL on titulo",
        fr: "Bonus : ajouter une colonne extra (ex. plataforma/stock) ou NOT NULL sur titulo",
      },
      evaluate: (ctx) => {
        if (!hasTable(ctx.session, "videojuegos")) return false;
        const cols = ctx.session.getTableInfo("videojuegos");
        const tituloCol = cols.find((c) => c.name.toLowerCase() === "titulo");
        const createSql = ctx.session.getTableSql("videojuegos") ?? "";
        return (
          cols.length >= 6 ||
          Boolean(tituloCol?.notNull) ||
          /\b(AUTOINCREMENT|CHECK|UNIQUE)\b/i.test(createSql)
        );
      },
    },
  ],
  hints: [
    {
      es: "Empieza con `CREATE TABLE videojuegos ( ... );` y recuerda separar cada columna con una coma.",
      en: "Start with `CREATE TABLE videojuegos ( ... );` and separate each column definition with a comma.",
      fr: "Commencez par `CREATE TABLE videojuegos ( ... );` en séparant chaque colonne par une virgule.",
    },
    {
      es: "Tipos recomendados: `id INTEGER PRIMARY KEY`, `titulo TEXT`, `genero TEXT`, `anio INTEGER`, `precio REAL`.",
      en: "Recommended types: `id INTEGER PRIMARY KEY`, `titulo TEXT`, `genero TEXT`, `anio INTEGER`, `precio REAL`.",
      fr: "Types conseillés : `id INTEGER PRIMARY KEY`, `titulo TEXT`, `genero TEXT`, `anio INTEGER`, `precio REAL`.",
    },
    {
      es: "Para el Bonus añade `NOT NULL` a `titulo` o incluye una columna adicional como `stock INTEGER DEFAULT 1`.",
      en: "For the Bonus add `NOT NULL` to `titulo` or include an extra column like `stock INTEGER DEFAULT 1`.",
      fr: "Pour le Bonus ajoutez `NOT NULL` à `titulo` ou une colonne supplémentaire comme `stock INTEGER DEFAULT 1`.",
    },
  ],
  referenceSolutionSql: `CREATE TABLE videojuegos (
  id INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  genero TEXT,
  anio INTEGER,
  precio REAL,
  plataforma TEXT
);`,
};
