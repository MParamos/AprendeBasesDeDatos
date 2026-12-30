/**
 * World 5 · N28 — Final Challenge #4: Architect of Alexandria (12 autonomous milestones, clean DB).
 */

import {
  hasConstraintInSchema,
  verifyForeignKeysClean,
  verifyStudentSignatureInDb,
} from "../../engine/semanticValidator";
import type { SqlExecutedRecord, SqlLevelDefinition } from "../sqlLevelTypes";

const WRITE_CMDS = new Set(["INSERT", "UPDATE", "DELETE"]);

function analyzeTxBlocks(history: readonly SqlExecutedRecord[]): {
  hasRollbackWithWrite: boolean;
  hasCommitWithMultiWrite: boolean;
} {
  let inTx = false;
  let txWriteCount = 0;
  let hasRollbackWithWrite = false;
  let hasCommitWithMultiWrite = false;

  for (const r of history) {
    if (!r.ok) continue;
    if (r.analysis.isBeginTransaction) {
      inTx = true;
      txWriteCount = 0;
    } else if (r.analysis.isFullRollback) {
      if (inTx && txWriteCount >= 1) {
        hasRollbackWithWrite = true;
      }
      inTx = false;
      txWriteCount = 0;
    } else if (r.analysis.isCommitTransaction) {
      if (inTx && txWriteCount >= 2) {
        hasCommitWithMultiWrite = true;
      }
      inTx = false;
      txWriteCount = 0;
    } else if (inTx && WRITE_CMDS.has(r.analysis.commandType)) {
      txWriteCount++;
    }
  }

  return { hasRollbackWithWrite, hasCommitWithMultiWrite };
}

export const levelN28: SqlLevelDefinition = {
  id: "N28",
  kind: "challenge",
  persistenceMode: "clean_db",
  briefing: {
    es: "🏆 Reto Final #4 — Arquitecto de Alejandría (BD completamente limpia): diseña desde cero un esquema de 3 tablas relacionadas con claves foráneas, puebla tus datos (>=3, >=4, >=5 filas) con firma de autoría, practica transacciones (`ROLLBACK` y `COMMIT`), mantenimiento seguro (`UPDATE`/`DELETE` SIEMPRE con `WHERE` incluso en el simulacro `ROLLBACK`) y consultas `JOIN`.",
    en: "🏆 Final Challenge #4 — Architect of Alexandria (clean database): design a 3-table FK schema from scratch, populate your own data (>=3, >=4, >=5 rows) with your authorship signature, run transactions (`ROLLBACK` and `COMMIT`), perform safe writes (ALWAYS include `WHERE` on `UPDATE`/`DELETE`, even inside the `ROLLBACK` drill!), and execute `JOIN` queries.",
    fr: "🏆 Défi final #4 — Architecte d'Alexandrie (base vierge) : concevez un schéma de 3 tables liées par FK, peuplez vos données (>=3, >=4, >=5 lignes) signées, pratiquez les transactions (`ROLLBACK` et `COMMIT`), des écritures sûres (`WHERE` obligatoire) et des `JOIN`.",
  },
  goalSummary: {
    es: "12 hitos automáticos · 1★ >= 7 · 2★ >= 11 · 3★ = 12/12 con Bonus y sin errores críticos.",
    en: "12 automated milestones · 1★ >= 7 · 2★ >= 11 · 3★ = 12/12 with Bonus and zero critical errors.",
    fr: "12 jalons automatiques · 1★ >= 7 · 2★ >= 11 · 3★ = 12/12 avec Bonus et zéro erreur critique.",
  },
  missions: [
    {
      id: "n28_m01_parent_table",
      label: {
        es: "Crear tabla padre con PRIMARY KEY y `NOT NULL` o `UNIQUE`",
        en: "Create a parent table with PRIMARY KEY and `NOT NULL` or `UNIQUE`",
        fr: "Créer une table parente avec PRIMARY KEY et `NOT NULL` ou `UNIQUE`",
      },
      evaluate: (ctx) =>
        ctx.session.listUserTables().some((t) => {
          const hasPk =
            hasConstraintInSchema(ctx.session, t, "PRIMARY KEY") ||
            ctx.session.getTableInfo(t).some((c) => c.pk > 0);
          return (
            hasPk &&
            (hasConstraintInSchema(ctx.session, t, "NOT NULL") ||
              hasConstraintInSchema(ctx.session, t, "UNIQUE"))
          );
        }),
    },
    {
      id: "n28_m02_child_check_fk",
      label: {
        es: "Crear tabla hija con PRIMARY KEY, `CHECK` y `FOREIGN KEY`",
        en: "Create a child table with PRIMARY KEY, `CHECK`, and `FOREIGN KEY`",
        fr: "Créer une table enfant avec PRIMARY KEY, `CHECK` et `FOREIGN KEY`",
      },
      evaluate: (ctx) =>
        ctx.session.listUserTables().some((t) => {
          const hasPk =
            hasConstraintInSchema(ctx.session, t, "PRIMARY KEY") ||
            ctx.session.getTableInfo(t).some((c) => c.pk > 0);
          return (
            hasPk &&
            hasConstraintInSchema(ctx.session, t, "CHECK") &&
            ctx.session.getForeignKeys(t).length >= 1
          );
        }),
    },
    {
      id: "n28_m03_third_table_fk",
      label: {
        es: "Tener >= 3 tablas y >= 2 tablas distintas declarando `FOREIGN KEY`",
        en: "Have >= 3 tables with >= 2 distinct tables declaring a `FOREIGN KEY`",
        fr: "Avoir >= 3 tables dont >= 2 tables distinctes déclarant une `FOREIGN KEY`",
      },
      evaluate: (ctx) => {
        const tables = ctx.session.listUserTables();
        const tablesWithFk = tables.filter((t) => ctx.session.getForeignKeys(t).length >= 1);
        return tables.length >= 3 && tablesWithFk.length >= 2;
      },
    },
    {
      id: "n28_m04_populated",
      sticky: true,
      label: {
        es: "Poblar las 3 tablas con >= 3, >= 4 y >= 5 registros respectivamente",
        en: "Populate the 3 tables with >= 3, >= 4, and >= 5 rows respectively",
        fr: "Peupler les 3 tables avec >= 3, >= 4 et >= 5 lignes respectivement",
      },
      evaluate: (ctx) => {
        const counts = ctx.session
          .listUserTables()
          .map((t) => ctx.session.getTableData(t).rows.length)
          .sort((a, b) => b - a);
        return counts.length >= 3 && counts[0]! >= 5 && counts[1]! >= 4 && counts[2]! >= 3;
      },
    },
    {
      id: "n28_m05_student_signature",
      label: {
        es: "Incluir tu nombre o apellido en al menos una fila como firma de autoría",
        en: "Include your first or last name in at least one row as an authorship signature",
        fr: "Inclure votre prénom ou nom dans au moins une ligne comme signature",
      },
      evaluate: (ctx) =>
        ctx.student !== null && verifyStudentSignatureInDb(ctx.session, ctx.student),
    },
    {
      id: "n28_m06_fk_integrity",
      label: {
        es: "Integridad referencial intacta (`PRAGMA foreign_key_check` limpio y >= 2 FKs)",
        en: "Clean referential integrity (`PRAGMA foreign_key_check` empty and >= 2 FKs)",
        fr: "Intégrité référentielle propre (`PRAGMA foreign_key_check` vide et >= 2 FK)",
      },
      evaluate: (ctx) => {
        const totalFks = ctx.session
          .listUserTables()
          .reduce((sum, t) => sum + ctx.session.getForeignKeys(t).length, 0);
        return totalFks >= 2 && verifyForeignKeysClean(ctx.session);
      },
    },
    {
      id: "n28_m07_tx_rollback",
      sticky: true,
      label: {
        es: "Ejecutar un cambio controlado dentro de `BEGIN` (con `WHERE`) y revertirlo con `ROLLBACK`",
        en: "Run a controlled change inside `BEGIN` (with `WHERE`) and revert it with `ROLLBACK`",
        fr: "Exécuter un changement dans `BEGIN` (avec `WHERE`) et l'annuler avec `ROLLBACK`",
      },
      evaluate: (ctx) => analyzeTxBlocks(ctx.executedHistory).hasRollbackWithWrite,
    },
    {
      id: "n28_m08_tx_combined_commit",
      sticky: true,
      label: {
        es: "Ejecutar una operación combinada (>= 2 escrituras en `BEGIN`) y confirmarla con `COMMIT`",
        en: "Run a combined operation (>= 2 writes inside `BEGIN`) and confirm with `COMMIT`",
        fr: "Exécuter une opération combinée (>= 2 écritures dans `BEGIN`) et valider avec `COMMIT`",
      },
      evaluate: (ctx) =>
        !ctx.transactionStatus.inTransaction &&
        analyzeTxBlocks(ctx.executedHistory).hasCommitWithMultiWrite,
    },
    {
      id: "n28_m09_safe_update",
      sticky: true,
      label: {
        es: "Ejecutar un `UPDATE` seguro con `WHERE` afectando >= 1 fila",
        en: "Run a safe `UPDATE` with `WHERE` affecting >= 1 row",
        fr: "Exécuter un `UPDATE` sûr avec `WHERE` affectant >= 1 ligne",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "UPDATE" &&
            r.analysis.hasWhere &&
            r.rowsAffected >= 1,
        ),
    },
    {
      id: "n28_m10_safe_delete",
      sticky: true,
      label: {
        es: "Ejecutar un `DELETE` seguro con `WHERE` respetando claves foráneas",
        en: "Run a safe `DELETE` with `WHERE` preserving foreign key integrity",
        fr: "Exécuter un `DELETE` sûr avec `WHERE` en préservant les clés étrangères",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "DELETE" &&
            r.analysis.hasWhere &&
            r.rowsAffected >= 1,
        ) && verifyForeignKeysClean(ctx.session),
    },
    {
      id: "n28_m11_inner_join",
      sticky: true,
      label: {
        es: "Resolver una consulta `INNER JOIN` devolviendo filas reales",
        en: "Execute an `INNER JOIN` query returning real rows",
        fr: "Exécuter une requête `INNER JOIN` renvoyant des lignes réelles",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasInnerJoin &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
    {
      id: "n28_m12_bonus_left_or_combo",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: `LEFT JOIN ... IS NULL` o combo `JOIN + GROUP BY + HAVING`, sin errores críticos",
        en: "Bonus: `LEFT JOIN ... IS NULL` or `JOIN + GROUP BY + HAVING` combo, zero critical errors",
        fr: "Bonus : `LEFT JOIN ... IS NULL` ou combo `JOIN + GROUP BY + HAVING`, zéro erreur critique",
      },
      evaluate: (ctx) =>
        ctx.criticalErrors.length === 0 &&
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            ((r.analysis.hasLeftJoin && r.analysis.hasIsNull) ||
              (r.analysis.hasJoin && r.analysis.hasGroupBy && r.analysis.hasHaving)) &&
            (r.resultRowCount ?? 0) >= 1,
        ),
    },
  ],
  hints: [
    {
      es: "Diseña 3 tablas enlazadas: por ejemplo `autores(id PK, nombre NOT NULL)` -> `libros(id PK, titulo, anio CHECK (anio >= 1900), autor_id FK)` -> `prestamos(id PK, libro_id FK, lector, estado)`.",
      en: "Design 3 linked tables, e.g. `autores(id PK, nombre NOT NULL)` -> `libros(id PK, titulo, anio CHECK (anio >= 1900), autor_id FK)` -> `prestamos(id PK, libro_id FK, lector, estado)`.",
      fr: "Concevez 3 tables liées : `autores` -> `libros` (avec `CHECK` et `FK`) -> `prestamos` (avec `FK`).",
    },
    {
      es: "En el simulacro `ROLLBACK` usa siempre `WHERE` (ej. `BEGIN; UPDATE libros SET anio = 2000 WHERE id = 1; ROLLBACK;`) para evitar `write_without_where`.",
      en: "Inside the `ROLLBACK` drill always keep `WHERE` (e.g. `BEGIN; UPDATE libros SET anio = 2000 WHERE id = 1; ROLLBACK;`) to avoid `write_without_where`.",
      fr: "Dans le test `ROLLBACK` gardez toujours `WHERE` pour éviter l'erreur critique `write_without_where`.",
    },
    {
      es: "Para el Bonus 12/12 cierra con `LEFT JOIN ... WHERE ... IS NULL` (dejando un padre sin hijos) o con `JOIN + GROUP BY + HAVING`.",
      en: "For the 12/12 Bonus finish with `LEFT JOIN ... WHERE ... IS NULL` (leave one parent without children) or `JOIN + GROUP BY + HAVING`.",
      fr: "Pour le Bonus 12/12 terminez par `LEFT JOIN ... WHERE ... IS NULL` ou `JOIN + GROUP BY + HAVING`.",
    },
  ],
  referenceSolutionSql: `CREATE TABLE autores (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE
);
CREATE TABLE libros (
  id INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  anio INTEGER CHECK (anio >= 1900),
  autor_id INTEGER NOT NULL,
  disponible INTEGER DEFAULT 1,
  FOREIGN KEY (autor_id) REFERENCES autores(id)
);
CREATE TABLE prestamos (
  id INTEGER PRIMARY KEY,
  libro_id INTEGER NOT NULL,
  lector TEXT NOT NULL,
  estado TEXT NOT NULL,
  FOREIGN KEY (libro_id) REFERENCES libros(id)
);
INSERT INTO autores (id, nombre) VALUES
  (1, 'Lola Mento'),
  (2, 'Ana Crónica'),
  (3, 'Zacaría Flores');
INSERT INTO libros (id, titulo, anio, autor_id) VALUES
  (1, 'Cronicas SQL', 2022, 1),
  (2, 'Puentes de Datos', 2023, 1),
  (3, 'Algebra Viva', 2021, 2),
  (4, 'Indices B-Tree', 2024, 2),
  (5, 'Transacciones Zen', 2025, 1);
INSERT INTO prestamos (id, libro_id, lector, estado) VALUES
  (1, 1, 'Esther Colero', 'activo'),
  (2, 2, 'Aitor Tilla', 'devuelto'),
  (3, 3, 'Elba Lazo', 'activo'),
  (4, 4, 'Armando Bronca', 'devuelto');
BEGIN;
UPDATE libros SET anio = 1999 WHERE id = 1;
ROLLBACK;
BEGIN;
INSERT INTO prestamos (id, libro_id, lector, estado) VALUES (5, 5, 'Lola Mento', 'activo');
UPDATE libros SET disponible = 0 WHERE id = 5;
COMMIT;
DELETE FROM prestamos WHERE id = 2;
SELECT a.nombre, l.titulo FROM autores a INNER JOIN libros l ON a.id = l.autor_id;
SELECT a.nombre FROM autores a LEFT JOIN libros l ON a.id = l.autor_id WHERE l.id IS NULL;`,
};
