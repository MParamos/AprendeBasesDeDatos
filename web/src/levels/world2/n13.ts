/**
 * World 2 · N13 — CREATE TABLE II (Quality Constraints & Codd's Rule 10).
 * Builds `clientes` with PK, NOT NULL, UNIQUE, CHECK, and DEFAULT.
 */

import {
  hasConstraintInSchema,
  hasTable,
  verifyRowCount,
} from "../../engine/semanticValidator";
import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";

const CONSTRAINT_ERROR_CODES = new Set([
  "unique_constraint",
  "not_null_constraint",
  "check_constraint",
]);

export const levelN13: SqlLevelDefinition = {
  id: "N13",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  introSteps: [
    {
      stepId: "r10_why",
      badge: "Codd · R10",
      title: {
        es: "Integridad dentro de la BD",
        en: "Integrity inside the database",
        fr: "Intégrité dans la base",
      },
      captionText: {
        es: "La Regla 10 de Codd exige que las reglas de validez vivan en el propio SGBD, no solo en el formulario web.",
        en: "Codd's Rule 10 requires validity rules to live inside the DBMS itself, not only in a web form.",
        fr: "La règle 10 de Codd exige que les règles de validité vivent dans le SGBD, pas seulement dans le formulaire web.",
      },
      exampleCode: "CHECK (edad >= 14)",
    },
    {
      stepId: "r10_identity",
      badge: "PK · NOT NULL · UNIQUE",
      title: {
        es: "Identidad sin duplicados ni vacíos",
        en: "No duplicates or missing values",
        fr: "Ni doublons ni valeurs manquantes",
      },
      captionText: {
        es: "`NOT NULL` prohíbe huecos, `UNIQUE` evita emails repetidos y `PRIMARY KEY` combina ambos para identificar la fila.",
        en: "`NOT NULL` forbids missing data, `UNIQUE` stops duplicate emails, and `PRIMARY KEY` uniquely identifies rows.",
        fr: "`NOT NULL` interdit les vides, `UNIQUE` empêche les e-mails en double et `PRIMARY KEY` identifie chaque ligne.",
      },
      exampleCode: "email TEXT UNIQUE NOT NULL",
    },
    {
      stepId: "r10_default",
      badge: "DEFAULT",
      title: {
        es: "Valores automáticos seguros",
        en: "Safe default values",
        fr: "Valeurs par défaut sûres",
      },
      captionText: {
        es: "`DEFAULT` rellena una columna automáticamente cuando un INSERT no la especifica.",
        en: "`DEFAULT` automatically fills a column whenever an INSERT omits it.",
        fr: "`DEFAULT` remplit automatiquement une colonne lorsqu'un INSERT ne la précise pas.",
      },
      exampleCode: "socio_activo INTEGER DEFAULT 1",
    },
  ],
  briefing: {
    es: "Ahora PixelVault necesita registrar socios en la tabla `clientes` aplicando la Regla 10 de Codd: protege los datos con `PRIMARY KEY`, `NOT NULL`, `UNIQUE`, `CHECK` y `DEFAULT`, provoca un rechazo real y luego inserta 3 clientes válidos.",
    en: "PixelVault now needs a `clientes` table enforcing Codd's Rule 10: protect rows with `PRIMARY KEY`, `NOT NULL`, `UNIQUE`, `CHECK`, and `DEFAULT`, intentionally trigger one SQLite rejection, then insert 3 valid members.",
    fr: "PixelVault doit maintenant créer la table `clientes` selon la Règle 10 de Codd : protégez les données avec `PRIMARY KEY`, `NOT NULL`, `UNIQUE`, `CHECK` et `DEFAULT`, déclenchez un rejet réel puis insérez 3 clients valides.",
  },
  goalSummary: {
    es: "Crea `clientes` con las 5 restricciones, provoca 1 rechazo SQLite e inserta >= 3 clientes válidos.",
    en: "Create `clientes` with all 5 constraints, trigger 1 SQLite rejection, and insert >= 3 valid clients.",
    fr: "Créez `clientes` avec les 5 contraintes, provoquez 1 rejet SQLite et insérez >= 3 clients valides.",
  },
  expectedTablesHint: ["clientes", "videojuegos"],
  starterSql: `CREATE TABLE clientes (\n  id INTEGER PRIMARY KEY,\n  nombre TEXT NOT NULL,\n  email TEXT UNIQUE NOT NULL,\n  edad INTEGER CHECK (edad >= 14),\n  socio_activo INTEGER DEFAULT 1\n);`,
  missions: [
    {
      id: "n13_clientes_constraints",
      label: {
        es: "Crear `clientes` con PK, NOT NULL, UNIQUE, CHECK y DEFAULT",
        en: "Create `clientes` with PK, NOT NULL, UNIQUE, CHECK, and DEFAULT",
        fr: "Créer `clientes` avec PK, NOT NULL, UNIQUE, CHECK et DEFAULT",
      },
      evaluate: (ctx) =>
        hasTable(ctx.session, "clientes") &&
        hasConstraintInSchema(ctx.session, "clientes", "PRIMARY KEY") &&
        hasConstraintInSchema(ctx.session, "clientes", "NOT NULL") &&
        hasConstraintInSchema(ctx.session, "clientes", "UNIQUE") &&
        hasConstraintInSchema(ctx.session, "clientes", "CHECK") &&
        hasConstraintInSchema(ctx.session, "clientes", "DEFAULT"),
    },
    {
      id: "n13_trigger_rejection",
      sticky: true,
      label: {
        es: "Provocar 1 inserción rechazada por restricción (CHECK, UNIQUE o NOT NULL)",
        en: "Trigger 1 rejected INSERT due to a constraint (CHECK, UNIQUE, or NOT NULL)",
        fr: "Provoquer 1 INSERT rejeté par une contrainte (CHECK, UNIQUE ou NOT NULL)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            !r.ok &&
            r.analysis.commandType === "INSERT" &&
            isTargetTable(r, "clientes") &&
            Boolean(r.errorCode && CONSTRAINT_ERROR_CODES.has(r.errorCode)),
        ),
    },
    {
      id: "n13_three_valid_clients",
      label: {
        es: "Insertar al menos 3 clientes válidos en `clientes`",
        en: "Insert at least 3 valid members into `clientes`",
        fr: "Insérer au moins 3 clients valides dans `clientes`",
      },
      evaluate: (ctx) => verifyRowCount(ctx.session, "clientes", 3),
    },
    {
      id: "n13_bonus_omit_default",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: insertar un cliente omitiendo la columna con DEFAULT",
        en: "Bonus: insert a member omitting the column with DEFAULT",
        fr: "Bonus : insérer un client en omettant la colonne ayant DEFAULT",
      },
      evaluate: (ctx) => {
        if (!hasTable(ctx.session, "clientes")) return false;
        const defaultCols = ctx.session
          .getTableInfo("clientes")
          .filter((c) => c.defaultValue !== null)
          .map((c) => c.name.toLowerCase());
        if (defaultCols.length === 0) return false;
        return ctx.executedHistory.some((r) => {
          if (!r.ok || r.analysis.commandType !== "INSERT" || !isTargetTable(r, "clientes")) {
            return false;
          }
          const colMatch = r.analysis.normalizedSql.match(
            /\bINSERT(?:\s+OR\s+\w+)?\s+INTO\s+[`"[\]\w.]+\s*\(([^)]+)\)\s*VALUES\b/i,
          );
          if (!colMatch?.[1]) return false;
          const listed = new Set(
            colMatch[1]
              .split(",")
              .map((c) => c.trim().replace(/^[`"[]|[`"\]]$/g, "").toLowerCase()),
          );
          return defaultCols.some((defCol) => !listed.has(defCol));
        });
      },
    },
  ],
  hints: [
    {
      es: "Prueba una edad inválida para provocar un rechazo CHECK: `INSERT INTO clientes (id, nombre, email, edad) VALUES (99, 'Prueba', 'p@pixel.es', 10);`.",
      en: "Try an invalid age to trigger a CHECK rejection: `INSERT INTO clientes (id, nombre, email, edad) VALUES (99, 'Test', 't@pixel.io', 10);`.",
      fr: "Essayez un âge invalide pour déclencher CHECK : `INSERT INTO clientes (id, nombre, email, edad) VALUES (99, 'Test', 't@pixel.fr', 10);`.",
    },
    {
      es: "También puedes duplicar el email de un cliente ya insertado para comprobar la restricción `UNIQUE`.",
      en: "You can also duplicate an existing email to verify the `UNIQUE` constraint.",
      fr: "Vous pouvez aussi dupliquer un e-mail existant pour tester `UNIQUE`.",
    },
    {
      es: "Al omitir `socio_activo` en un INSERT, SQLite lo rellenará automáticamente con `1` (Bonus).",
      en: "Omitting `socio_activo` in an INSERT lets SQLite auto-fill `1` (Bonus).",
      fr: "Omettre `socio_activo` dans un INSERT laisse SQLite renseigner `1` automatiquement (Bonus).",
    },
  ],
  referenceSolutionSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  edad INTEGER CHECK (edad >= 14),
  socio_activo INTEGER DEFAULT 1
);
INSERT INTO clientes (id, nombre, email, edad) VALUES
  (1, 'Esther Colero', 'esther@pixelvault.test', 22),
  (2, 'Lola Mento', 'lola@pixelvault.test', 19),
  (3, 'Armando Bronca', 'armando@pixelvault.test', 27);`,
};
