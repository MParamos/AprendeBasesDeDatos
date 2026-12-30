/**
 * World 5 · N24 — Connected Tables: FOREIGN KEY.
 * Introduces referential integrity (`PRAGMA foreign_keys = ON`) with `autores -> libros`.
 */

import {
  hasColumns,
  hasTable,
  verifyForeignKeysClean,
  verifyRowCount,
} from "../../engine/semanticValidator";
import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";
import { seedN24Authors } from "./seed";

export const levelN24: SqlLevelDefinition = {
  id: "N24",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  visualizerKind: "fk_schema_diagram",
  seedFn: seedN24Authors,
  briefing: {
    es: "Bienvenido a la Red Bibliotecaria de Alejandría. La tabla padre `autores` ya existe con 5 autores. Crea la tabla hija `libros` con `FOREIGN KEY (autor_id) REFERENCES autores(id)`, provoca un rechazo real intentando insertar un autor inexistente y luego añade >= 3 libros válidos.",
    en: "Welcome to the Alexandria Library Network. The parent `autores` table already holds 5 authors. Create the child `libros` table with `FOREIGN KEY (autor_id) REFERENCES autores(id)`, trigger a real FK rejection with a missing author ID, then insert >= 3 valid books.",
    fr: "Bienvenue dans le réseau Alexandrie. La table parente `autores` contient déjà 5 auteurs. Créez la table enfant `libros` avec `FOREIGN KEY (autor_id) REFERENCES autores(id)`, provoquez un rejet FK puis insérez >= 3 livres valides.",
  },
  goalSummary: {
    es: "Crea `libros` con FK a `autores(id)`, provoca 1 rechazo FK e inserta >= 3 libros válidos.",
    en: "Create `libros` with FK to `autores(id)`, trigger 1 FK rejection, and insert >= 3 valid books.",
    fr: "Créez `libros` avec FK vers `autores(id)`, provoquez 1 rejet FK et insérez >= 3 livres valides.",
  },
  expectedTablesHint: ["autores", "libros"],
  starterSql: `CREATE TABLE libros (\n  id INTEGER PRIMARY KEY,\n  titulo TEXT NOT NULL,\n  autor_id INTEGER NOT NULL,\n  anio INTEGER,\n  FOREIGN KEY (autor_id) REFERENCES autores(id)\n);`,
  missions: [
    {
      id: "n24_libros_fk",
      label: {
        es: "Crear `libros` con PK (`id`), `titulo`, y `FOREIGN KEY (autor_id) REFERENCES autores(id)`",
        en: "Create `libros` with PK (`id`), `titulo`, and `FOREIGN KEY (autor_id) REFERENCES autores(id)`",
        fr: "Créer `libros` avec PK (`id`), `titulo` et `FOREIGN KEY (autor_id) REFERENCES autores(id)`",
      },
      evaluate: (ctx) => {
        if (!hasColumns(ctx.session, "libros", ["id", "titulo", "autor_id"])) return false;
        const hasPk = ctx.session.getTableInfo("libros").some((c) => c.pk > 0);
        const fks = ctx.session.getForeignKeys("libros");
        return (
          hasPk &&
          fks.some(
            (fk) =>
              fk.targetTable.toLowerCase() === "autores" &&
              fk.fromColumn.toLowerCase() === "autor_id",
          )
        );
      },
    },
    {
      id: "n24_fk_rejection_triggered",
      sticky: true,
      label: {
        es: "Provocar 1 inserción rechazada por clave foránea (`autor_id` inexistente)",
        en: "Trigger 1 rejected INSERT due to a foreign key violation (non-existent `autor_id`)",
        fr: "Provoquer 1 INSERT rejeté par clé étrangère (`autor_id` inexistant)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            !r.ok &&
            r.analysis.commandType === "INSERT" &&
            isTargetTable(r, "libros") &&
            r.errorCode === "foreign_key_constraint",
        ),
    },
    {
      id: "n24_valid_libros",
      label: {
        es: "Insertar al menos 3 libros válidos manteniendo `PRAGMA foreign_key_check` limpio",
        en: "Insert at least 3 valid books keeping `PRAGMA foreign_key_check` clean",
        fr: "Insérer au moins 3 livres valides avec `PRAGMA foreign_key_check` propre",
      },
      evaluate: (ctx) =>
        verifyRowCount(ctx.session, "libros", 3) && verifyForeignKeysClean(ctx.session),
    },
    {
      id: "n24_bonus_on_delete",
      isBonus: true,
      label: {
        es: "Bonus: definir `ON DELETE RESTRICT` o `ON DELETE CASCADE` en la clave foránea",
        en: "Bonus: declare `ON DELETE RESTRICT` or `ON DELETE CASCADE` on the foreign key",
        fr: "Bonus : déclarer `ON DELETE RESTRICT` ou `ON DELETE CASCADE` sur la clé étrangère",
      },
      evaluate: (ctx) => {
        for (const table of ctx.session.listUserTables()) {
          if (!hasTable(ctx.session, table)) continue;
          const createSql = ctx.session.getTableSql(table) ?? "";
          if (/\bON\s+DELETE\s+(RESTRICT|CASCADE)\b/i.test(createSql)) return true;
          const fks = ctx.session.getForeignKeys(table);
          if (fks.some((fk) => fk.onDelete === "RESTRICT" || fk.onDelete === "CASCADE")) {
            return true;
          }
        }
        return false;
      },
    },
  ],
  hints: [
    {
      es: "Para probar el bloqueo FK intenta insertar un libro con `autor_id = 999`: `INSERT INTO libros (id, titulo, autor_id, anio) VALUES (99, 'Huérfano', 999, 2025);`.",
      en: "To test FK protection try inserting `autor_id = 999`: `INSERT INTO libros (id, titulo, autor_id, anio) VALUES (99, 'Orphan', 999, 2025);`.",
      fr: "Pour tester le blocage FK essayez `autor_id = 999` : `INSERT INTO libros (id, titulo, autor_id, anio) VALUES (99, 'Orphelin', 999, 2025);`.",
    },
    {
      es: "Deja algún autor sin libros (p. ej. usa solo `autor_id` 1, 2 y 3) para verlo brillar en `LEFT JOIN`.",
      en: "Leave an author without books (e.g. only use `autor_id` 1, 2, and 3) to see them clearly in `LEFT JOIN`.",
      fr: "Laissez un auteur sans livre (ex. utilisez `autor_id` 1, 2 et 3) pour observer `LEFT JOIN`.",
    },
    {
      es: "Bonus: añade `ON DELETE RESTRICT` al final de `FOREIGN KEY (autor_id) REFERENCES autores(id) ON DELETE RESTRICT`.",
      en: "Bonus: append `ON DELETE RESTRICT` to `FOREIGN KEY (autor_id) REFERENCES autores(id) ON DELETE RESTRICT`.",
      fr: "Bonus : ajoutez `ON DELETE RESTRICT` à la fin de la déclaration `FOREIGN KEY`.",
    },
  ],
  referenceSolutionSql: `CREATE TABLE libros (
  id INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  autor_id INTEGER NOT NULL,
  anio INTEGER,
  FOREIGN KEY (autor_id) REFERENCES autores(id) ON DELETE RESTRICT
);
INSERT INTO libros (id, titulo, autor_id, anio) VALUES (99, 'Libro Huerfano', 999, 2025);
INSERT INTO libros (id, titulo, autor_id, anio) VALUES
  (1, 'Historia del Bit', 1, 2021),
  (2, 'SQL Relacional', 2, 2023),
  (3, 'Claves y Puentes', 1, 2024),
  (4, 'Algebra de Codd', 3, 2022);`,
};
