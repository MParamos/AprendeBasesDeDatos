/**
 * World 2 · N15 — Challenge #1: Launch Your Own Shop (10 autonomous milestones, clean DB).
 */

import {
  hasConstraintInSchema,
  verifyStudentSignatureInDb,
} from "../../engine/semanticValidator";
import type { SqlLevelDefinition } from "../sqlLevelTypes";

function findTableWithPkAndConstraints(
  ctx: Parameters<SqlLevelDefinition["missions"][number]["evaluate"]>[0],
): string | null {
  for (const table of ctx.session.listUserTables()) {
    const hasPk =
      hasConstraintInSchema(ctx.session, table, "PRIMARY KEY") ||
      ctx.session.getTableInfo(table).some((c) => c.pk > 0);
    if (!hasPk) continue;
    const count = (
      ["NOT NULL", "CHECK", "UNIQUE", "DEFAULT"] as const
    ).filter((c) => hasConstraintInSchema(ctx.session, table, c)).length;
    if (count >= 2) return table;
  }
  return null;
}

export const levelN15: SqlLevelDefinition = {
  id: "N15",
  kind: "challenge",
  persistenceMode: "clean_db",
  briefing: {
    es: "🏆 Reto autónomo #1 (base de datos limpia): crea desde cero el catálogo de TU propia tienda (juegos, cómics, vinilos, instrumentos...). Incluye tu nombre o apellido en al menos un dato como firma de autoría y completa los 10 hitos.",
    en: "🏆 Autonomous Challenge #1 (clean database): build YOUR own shop catalog from scratch (games, comics, vinyls, instruments...). Include your first or last name in at least one value as your authorship signature and clear all 10 milestones.",
    fr: "🏆 Défi autonome #1 (base vierge) : créez le catalogue de VOTRE propre boutique depuis zéro (jeux, BD, vinyles...). Incluez votre prénom ou nom dans au moins une donnée comme signature et validez les 10 jalons.",
  },
  goalSummary: {
    es: "10 hitos automáticos · 1★ >= 6 · 2★ >= 9 · 3★ = 10/10 con Bonus y sin errores críticos.",
    en: "10 automated milestones · 1★ >= 6 · 2★ >= 9 · 3★ = 10/10 with Bonus and zero critical errors.",
    fr: "10 jalons automatiques · 1★ >= 6 · 2★ >= 9 · 3★ = 10/10 avec Bonus et zéro erreur critique.",
  },
  missions: [
    {
      id: "n15_m01_table_pk_constraints",
      label: {
        es: "Crear una tabla propia con PRIMARY KEY y >= 2 restricciones",
        en: "Create a custom table with PRIMARY KEY and >= 2 constraints",
        fr: "Créer une table avec PRIMARY KEY et >= 2 contraintes",
      },
      evaluate: (ctx) => findTableWithPkAndConstraints(ctx) !== null,
    },
    {
      id: "n15_m02_five_rows",
      sticky: true,
      label: {
        es: "Insertar al menos 5 registros válidos",
        en: "Insert at least 5 valid rows",
        fr: "Insérer au moins 5 lignes valides",
      },
      evaluate: (ctx) =>
        ctx.session
          .listUserTables()
          .some((t) => ctx.session.getTableData(t).rows.length >= 5),
    },
    {
      id: "n15_m03_student_signature",
      label: {
        es: "Firmar al menos un registro con tu nombre o apellido",
        en: "Sign at least one record with your first or last name",
        fr: "Signer au moins une ligne avec votre prénom ou nom",
      },
      evaluate: (ctx) =>
        ctx.student !== null && verifyStudentSignatureInDb(ctx.session, ctx.student),
    },
    {
      id: "n15_m04_check_or_unique_active",
      label: {
        es: "Tener activa al menos una restricción CHECK o UNIQUE en el esquema",
        en: "Have at least one CHECK or UNIQUE constraint active in the schema",
        fr: "Avoir au moins une contrainte CHECK ou UNIQUE active dans le schéma",
      },
      evaluate: (ctx) =>
        ctx.session
          .listUserTables()
          .some(
            (t) =>
              hasConstraintInSchema(ctx.session, t, "CHECK") ||
              hasConstraintInSchema(ctx.session, t, "UNIQUE"),
          ),
    },
    {
      id: "n15_m05_projection_compound_where",
      sticky: true,
      label: {
        es: "SELECT con columnas específicas (sin *) y WHERE compuesto (AND/OR)",
        en: "SELECT specific columns (no *) with compound WHERE (AND/OR)",
        fr: "SELECT de colonnes précises (sans *) avec WHERE composé (AND/OR)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            !r.analysis.hasSelectStar &&
            r.analysis.hasWhere &&
            (r.analysis.hasAnd || r.analysis.hasOr),
        ),
    },
    {
      id: "n15_m06_like_or_between",
      sticky: true,
      label: {
        es: "SELECT utilizando LIKE o BETWEEN",
        en: "SELECT using LIKE or BETWEEN",
        fr: "SELECT utilisant LIKE ou BETWEEN",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            (r.analysis.hasLike || r.analysis.hasBetween),
        ),
    },
    {
      id: "n15_m07_order_limit",
      sticky: true,
      label: {
        es: "SELECT ordenado (ORDER BY) y limitado (LIMIT)",
        en: "Sorted SELECT (ORDER BY) with LIMIT",
        fr: "SELECT trié (ORDER BY) avec LIMIT",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            r.analysis.hasOrderBy &&
            r.analysis.hasLimit,
        ),
    },
    {
      id: "n15_m08_safe_update",
      sticky: true,
      label: {
        es: "UPDATE seguro con WHERE afectando >= 1 fila",
        en: "Safe UPDATE with WHERE affecting >= 1 row",
        fr: "UPDATE sûr avec WHERE affectant >= 1 ligne",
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
      id: "n15_m09_safe_delete",
      sticky: true,
      label: {
        es: "DELETE seguro de 1 fila con WHERE (dejando >= 4 filas activas)",
        en: "Safe DELETE of 1 row with WHERE (leaving >= 4 active rows)",
        fr: "DELETE sûr d'1 ligne avec WHERE (laissant >= 4 lignes actives)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "DELETE" &&
            r.analysis.hasWhere &&
            r.rowsAffected === 1,
        ) &&
        ctx.session
          .listUserTables()
          .some((t) => ctx.session.getTableData(t).rows.length >= 4),
    },
    {
      id: "n15_m10_bonus_distinct_clean",
      isBonus: true,
      label: {
        es: "Bonus: ejecutar SELECT DISTINCT y cerrar sin errores críticos",
        en: "Bonus: run SELECT DISTINCT and finish with zero critical errors",
        fr: "Bonus : exécuter SELECT DISTINCT et finir sans erreur critique",
      },
      evaluate: (ctx) =>
        ctx.criticalErrors.length === 0 &&
        ctx.executedHistory.some(
          (r) => r.ok && r.analysis.commandType === "SELECT" && r.analysis.hasDistinct,
        ),
    },
  ],
  hints: [
    {
      es: "Diseña por ejemplo `productos(id PRIMARY KEY, nombre NOT NULL, categoria, precio CHECK (precio > 0), sku UNIQUE)`.",
      en: "Design e.g. `productos(id PRIMARY KEY, nombre NOT NULL, categoria, precio CHECK (precio > 0), sku UNIQUE)`.",
      fr: "Concevez par ex. `productos(id PRIMARY KEY, nombre NOT NULL, categoria, precio CHECK (precio > 0), sku UNIQUE)`.",
    },
    {
      es: "Inserta al menos 5 filas y escribe tu propio nombre o apellido en una de ellas (p. ej. `'Edicion de ...'`).",
      en: "Insert at least 5 rows and include your own first or last name in one of them (e.g. `'Edition by ...'`).",
      fr: "Insérez au moins 5 lignes et inscrivez votre prénom ou nom dans l'une d'elles.",
    },
    {
      es: "Si usas `DISTINCT` y nunca lanzaste un UPDATE/DELETE sin WHERE, obtendrás el hito Bonus 10/10.",
      en: "Use `DISTINCT` and never run UPDATE/DELETE without WHERE to lock in the 10/10 Bonus milestone.",
      fr: "Utilisez `DISTINCT` sans jamais lancer UPDATE/DELETE sans WHERE pour obtenir le Bonus 10/10.",
    },
  ],
  referenceSolutionSql: `CREATE TABLE productos (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  categoria TEXT NOT NULL,
  precio REAL CHECK (precio > 0),
  sku TEXT UNIQUE
);
INSERT INTO productos (id, nombre, categoria, precio, sku) VALUES
  (1, 'Edicion Esther Colero', 'Vinilo', 29.95, 'SKU-01'),
  (2, 'Guitarra Retro', 'Musica', 149.00, 'SKU-02'),
  (3, 'Poster Arcade', 'Arte', 14.50, 'SKU-03'),
  (4, 'Vinilo Synth', 'Vinilo', 24.00, 'SKU-04'),
  (5, 'Teclado Mecanico', 'Retro', 89.00, 'SKU-05');
SELECT nombre, precio FROM productos WHERE precio >= 15 AND categoria = 'Vinilo';
SELECT nombre FROM productos WHERE nombre LIKE '%Retro%';
SELECT nombre, precio FROM productos ORDER BY precio DESC LIMIT 3;
UPDATE productos SET precio = 19.99 WHERE id = 3;
DELETE FROM productos WHERE id = 5;
SELECT DISTINCT categoria FROM productos;`,
};
