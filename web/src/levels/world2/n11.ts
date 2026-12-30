/**
 * World 2 · N11 — UPDATE I (Safe Price Updates).
 * Demonstrates targeted `UPDATE ... WHERE` and warns loudly if `WHERE` is omitted.
 */

import { hasTable } from "../../engine/semanticValidator";
import {
  countUnchangedRows,
  isTargetTable,
  type SqlLevelDefinition,
} from "../sqlLevelTypes";

export const levelN11: SqlLevelDefinition = {
  id: "N11",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  briefing: {
    es: "¡Temporada de rebajas en PixelVault! Cambia el precio de un solo juego y el género o año de otro distinto. Nunca olvides la cláusula `WHERE` si no quieres reescribir toda tu tienda.",
    en: "Sale season at PixelVault! Update the price of one single game and the genre or year of another. Never forget `WHERE`, or you will overwrite your entire shop!",
    fr: "C'est les soldes chez PixelVault ! Modifiez le prix d'un seul jeu et le genre ou l'année d'un autre. N'oubliez jamais `WHERE` sous peine d'écraser toute la boutique !",
  },
  goalSummary: {
    es: "Actualiza precio en 1 fila y genero/anio en otra fila manteniendo el resto intacto.",
    en: "Update price on 1 row and genre/year on another row while keeping the rest intact.",
    fr: "Mettez à jour precio sur 1 ligne et genero/anio sur une autre en gardant le reste intact.",
  },
  expectedTablesHint: ["videojuegos"],
  missions: [
    {
      id: "n11_update_price_one",
      sticky: true,
      label: {
        es: "Cambiar el `precio` de exactamente 1 videojuego con `WHERE`",
        en: "Update `precio` on exactly 1 video game using `WHERE`",
        fr: "Modifier `precio` d'exactement 1 jeu avec `WHERE`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "UPDATE" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere &&
            r.rowsAffected === 1 &&
            /\bprecio\b/i.test(r.analysis.normalizedSql),
        ),
    },
    {
      id: "n11_update_meta_one",
      sticky: true,
      label: {
        es: "Cambiar `genero` o `anio` de exactamente 1 videojuego con `WHERE`",
        en: "Update `genero` or `anio` on exactly 1 video game using `WHERE`",
        fr: "Modifier `genero` ou `anio` d'exactement 1 jeu avec `WHERE`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "UPDATE" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere &&
            r.rowsAffected === 1 &&
            /\b(genero|anio)\b/i.test(r.analysis.normalizedSql),
        ),
    },
    {
      id: "n11_rest_unchanged",
      label: {
        es: "Conservar el resto de filas sin modificar respecto a la entrada",
        en: "Keep the remaining rows unchanged relative to level entry",
        fr: "Conserver les autres lignes intactes par rapport à l'entrée",
      },
      evaluate: (ctx) => {
        if (!hasTable(ctx.session, "videojuegos")) return false;
        const before = ctx.entrySnapshot.videojuegos;
        const after = ctx.session.getTableData("videojuegos");
        if (!before) return after.rows.length >= 2;
        const minUnchanged = Math.max(1, before.rows.length - 2);
        return (
          after.rows.length === before.rows.length &&
          countUnchangedRows(before, after) >= minUnchanged
        );
      },
    },
    {
      id: "n11_bonus_arith_or_multi",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: usar aritmética en `SET` (ej. `precio * 0.9`) o actualizar 2+ columnas a la vez",
        en: "Bonus: use arithmetic in `SET` (e.g. `precio * 0.9`) or update 2+ columns together",
        fr: "Bonus : utiliser un calcul dans `SET` (ex. `precio * 0.9`) ou 2+ colonnes en une requête",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "UPDATE" &&
            isTargetTable(r, "videojuegos") &&
            r.analysis.hasWhere &&
            r.rowsAffected >= 1 &&
            (r.analysis.hasArithmeticInSet || r.analysis.updateSetColumnCount >= 2),
        ),
    },
  ],
  hints: [
    {
      es: "Apunta por clave primaria para estar seguro: `UPDATE videojuegos SET precio = 19.99 WHERE id = 1;`.",
      en: "Target the primary key to be exact: `UPDATE videojuegos SET precio = 19.99 WHERE id = 1;`.",
      fr: "Ciblez la clé primaire pour être précis : `UPDATE videojuegos SET precio = 19.99 WHERE id = 1;`.",
    },
    {
      es: "Si olvidaste el `WHERE` verás una alerta roja: pulsa «Deshacer última sentencia» para restaurar.",
      en: "If you forgot `WHERE`, a red alert appears: click \"Undo last statement\" to recover.",
      fr: "Si vous oubliez `WHERE`, une alerte rouge apparaît : cliquez sur « Annuler la dernière requête ».",
    },
    {
      es: "Para el Bonus combina aritmética y/o varias columnas: `UPDATE videojuegos SET precio = ROUND(precio * 0.9, 2), genero = 'Clasico' WHERE id = 2;`.",
      en: "For the Bonus combine arithmetic and/or multiple columns: `UPDATE videojuegos SET precio = ROUND(precio * 0.9, 2), genero = 'Classic' WHERE id = 2;`.",
      fr: "Pour le Bonus combinez un calcul et/ou plusieurs colonnes : `UPDATE videojuegos SET precio = ROUND(precio * 0.9, 2), genero = 'Classique' WHERE id = 2;`.",
    },
  ],
  referenceSolutionSql: `UPDATE videojuegos SET precio = ROUND(precio * 0.9, 2) WHERE id = 1;
UPDATE videojuegos SET genero = 'Clasico', anio = 1998 WHERE id = 2;`,
};
