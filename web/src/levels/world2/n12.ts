/**
 * World 2 · N12 — DELETE I (Remove Discontinued Titles).
 * Encourages previewing with `SELECT ... WHERE` before deleting safely.
 */

import { hasTable } from "../../engine/semanticValidator";
import { isTargetTable, type SqlLevelDefinition } from "../sqlLevelTypes";

export const levelN12: SqlLevelDefinition = {
  id: "N12",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  briefing: {
    es: "Un título se ha descatalogado en PixelVault. La regla de oro antes de borrar datos en producción es ejecutar primero un `SELECT ... WHERE` para comprobar exactamente qué fila desaparecerá.",
    en: "A title has been discontinued at PixelVault. The golden rule before deleting data is to preview the exact target with `SELECT ... WHERE` first.",
    fr: "Un titre est arrêté chez PixelVault. La règle d'or avant toute suppression est de vérifier d'abord la ligne cible avec `SELECT ... WHERE`.",
  },
  goalSummary: {
    es: "Comprueba con SELECT ... WHERE, borra 1 fila concreta y conserva el resto de tu catálogo.",
    en: "Preview with SELECT ... WHERE, delete 1 targeted row, and keep the rest of your catalog intact.",
    fr: "Vérifiez avec SELECT ... WHERE, supprimez 1 ligne précise et gardez le reste intact.",
  },
  expectedTablesHint: ["videojuegos"],
  missions: [
    {
      id: "n12_select_before_delete",
      sticky: true,
      label: {
        es: "Previsualizar la fila con `SELECT ... WHERE` antes de borrar",
        en: "Preview the target row with `SELECT ... WHERE` before deleting",
        fr: "Prévisualiser la ligne avec `SELECT ... WHERE` avant de supprimer",
      },
      evaluate: (ctx) => {
        const firstSelectIdx = ctx.executedHistory.findIndex(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere,
        );
        if (firstSelectIdx < 0) return false;
        const firstDeleteIdx = ctx.executedHistory.findIndex(
          (r) => r.ok && r.analysis.commandType === "DELETE" && isTargetTable(r, "videojuegos"),
        );
        return firstDeleteIdx < 0 || firstSelectIdx < firstDeleteIdx;
      },
    },
    {
      id: "n12_delete_one_row",
      sticky: true,
      label: {
        es: "Borrar exactamente 1 videojuego con `DELETE FROM videojuegos WHERE ...`",
        en: "Delete exactly 1 game using `DELETE FROM videojuegos WHERE ...`",
        fr: "Supprimer exactement 1 jeu avec `DELETE FROM videojuegos WHERE ...`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "DELETE" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere &&
            r.rowsAffected === 1,
        ),
    },
    {
      id: "n12_remaining_intact",
      label: {
        es: "Mantener el resto del catálogo intacto (>= 2 filas activas)",
        en: "Keep the remaining catalog intact (>= 2 active rows)",
        fr: "Conserver le reste du catalogue intact (>= 2 lignes actives)",
      },
      evaluate: (ctx) => {
        if (!hasTable(ctx.session, "videojuegos")) return false;
        const beforeCount = ctx.entrySnapshot.videojuegos?.rows.length ?? 0;
        const afterCount = ctx.session.getTableData("videojuegos").rows.length;
        return afterCount >= 2 && (beforeCount === 0 || afterCount < beforeCount);
      },
    },
    {
      id: "n12_bonus_numeric_delete",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: borrar otra fila mediante condición numérica (`anio` o `precio`)",
        en: "Bonus: delete another row using a numeric condition (`anio` or `precio`)",
        fr: "Bonus : supprimer une autre ligne via une condition numérique (`anio` ou `precio`)",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "DELETE" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere &&
            r.rowsAffected === 1 &&
            /\b(anio|precio)\s*(<|>|<=|>=|=|!=|<>)/i.test(r.analysis.normalizedSql),
        ),
    },
  ],
  hints: [
    {
      es: "Empieza siempre con: `SELECT * FROM videojuegos WHERE id = 4;` para asegurarte de que existe y es el correcto.",
      en: "Always start with: `SELECT * FROM videojuegos WHERE id = 4;` to confirm the target row.",
      fr: "Commencez toujours par : `SELECT * FROM videojuegos WHERE id = 4;` pour vérifier la cible.",
    },
    {
      es: "Después ejecuta: `DELETE FROM videojuegos WHERE id = 4;`.",
      en: "Then run: `DELETE FROM videojuegos WHERE id = 4;`.",
      fr: "Ensuite exécutez : `DELETE FROM videojuegos WHERE id = 4;`.",
    },
    {
      es: "Para el Bonus borra una fila concreta filtrando por año o precio (p. ej. `WHERE anio = 1991` o `WHERE precio < 15`).",
      en: "For the Bonus delete one specific row filtering by year or price (e.g. `WHERE anio = 1991` or `WHERE precio < 15`).",
      fr: "Pour le Bonus supprimez une ligne précise selon l'année ou le prix (ex. `WHERE anio = 1991`).",
    },
  ],
  referenceSolutionSql: `SELECT * FROM videojuegos WHERE id = 4;
DELETE FROM videojuegos WHERE id = 4;`,
};
