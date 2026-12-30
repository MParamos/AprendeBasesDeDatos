/**
 * World 3 · N16 — Transactions: BEGIN & COMMIT.
 * Introduces ACID properties and committing staged changes inside Banco Codd.
 */

import { isTargetTable, type SqlExecutedRecord, type SqlLevelDefinition } from "../sqlLevelTypes";
import { seedBankChain } from "./seed";

function findCommittedTxBlocks(history: readonly SqlExecutedRecord[]): (readonly SqlExecutedRecord[])[] {
  const blocks: SqlExecutedRecord[][] = [];
  let current: SqlExecutedRecord[] | null = null;

  for (const r of history) {
    if (!r.ok) continue;
    if (r.analysis.isBeginTransaction) {
      current = [r];
    } else if (r.analysis.isFullRollback) {
      current = null;
    } else if (r.analysis.isCommitTransaction) {
      if (current) {
        current.push(r);
        blocks.push(current);
      }
      current = null;
    } else if (current) {
      current.push(r);
    }
  }
  return blocks;
}

export const levelN16: SqlLevelDefinition = {
  id: "N16",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  transactionUiMode: true,
  seedFn: seedBankChain,
  introSteps: [
    {
      stepId: "acid_a",
      badge: "A · Atomicidad",
      title: {
        es: "Todo o nada",
        en: "All or nothing",
        fr: "Tout ou rien",
      },
      captionText: {
        es: "Todas las operaciones de una transacción se confirman juntas o no se aplica ninguna.",
        en: "Every operation in a transaction succeeds together or none of them take effect.",
        fr: "Toutes les opérations d'une transaction s'appliquent ensemble ou aucune.",
      },
      exampleCode: "BEGIN; ... COMMIT;",
    },
    {
      stepId: "acid_c",
      badge: "C · Consistencia",
      title: {
        es: "Reglas siempre válidas",
        en: "Rules always hold",
        fr: "Règles toujours valides",
      },
      captionText: {
        es: "La base de datos pasa de un estado coherente a otro respetando PK, FK y CHECK.",
        en: "The database moves from one valid state to another while honoring PK, FK, and CHECK.",
        fr: "La base passe d'un état valide à un autre en respectant PK, FK et CHECK.",
      },
    },
    {
      stepId: "acid_i",
      badge: "I · Aislamiento",
      title: {
        es: "Nadie ve borradores a medias",
        en: "No half-baked drafts leak",
        fr: "Aucun brouillon visible",
      },
      captionText: {
        es: "Mientras el banner ámbar esté activo, los cambios son borradores temporales hasta hacer COMMIT.",
        en: "While the amber banner is active, edits are staged drafts until COMMIT.",
        fr: "Tant que le bandeau ambre est actif, les changements restent des brouillons jusqu'à COMMIT.",
      },
    },
    {
      stepId: "acid_d",
      badge: "D · Durabilidad",
      title: {
        es: "Confirmado = seguro",
        en: "Committed = permanent",
        fr: "Validé = durable",
      },
      captionText: {
        es: "Una vez ejecutas COMMIT, las cuentas actualizadas quedan consolidadas en la instantánea.",
        en: "Once COMMIT runs, updated balances are safely locked into the snapshot.",
        fr: "Une fois COMMIT exécuté, les soldes mis à jour sont enregistrés durablement.",
      },
    },
  ],
  briefing: {
    es: "Bienvenido a Banco Codd. Abre una transacción con `BEGIN;`, observa cómo aparece el banner ámbar, realiza un ingreso en `cuentas` y consolídalo con `COMMIT;`.",
    en: "Welcome to Codd Bank. Open a transaction with `BEGIN;`, watch the amber banner appear, perform a deposit on `cuentas`, and lock it in with `COMMIT;`.",
    fr: "Bienvenue à la Banque Codd. Ouvrez une transaction avec `BEGIN;`, observez le bandeau ambre, créditez un compte dans `cuentas` puis validez avec `COMMIT;`.",
  },
  goalSummary: {
    es: "Abre BEGIN, actualiza un saldo en `cuentas` y confirma con COMMIT (Bonus: registra también en `movimientos`).",
    en: "Open BEGIN, update a balance in `cuentas`, and COMMIT (Bonus: also log into `movimientos`).",
    fr: "Ouvrez BEGIN, mettez à jour un solde dans `cuentas` puis COMMIT (Bonus : journalisez dans `movimientos`).",
  },
  expectedTablesHint: ["cuentas", "movimientos"],
  missions: [
    {
      id: "n16_begin",
      sticky: true,
      label: {
        es: "Abrir una transacción con `BEGIN;`",
        en: "Open a transaction using `BEGIN;`",
        fr: "Ouvrir une transaction avec `BEGIN;`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some((r) => r.ok && r.analysis.isBeginTransaction),
    },
    {
      id: "n16_update_in_tx",
      sticky: true,
      label: {
        es: "Realizar un ingreso (`UPDATE cuentas ... WHERE ...`) dentro de la transacción",
        en: "Perform a deposit (`UPDATE cuentas ... WHERE ...`) inside the transaction",
        fr: "Effectuer un dépôt (`UPDATE cuentas ... WHERE ...`) dans la transaction",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.wasInTransaction === true &&
            r.analysis.commandType === "UPDATE" &&
            isTargetTable(r, "cuentas") &&
            r.analysis.hasWhere &&
            r.rowsAffected >= 1,
        ),
    },
    {
      id: "n16_commit",
      sticky: true,
      label: {
        es: "Confirmar los cambios con `COMMIT;`",
        en: "Commit the staged changes using `COMMIT;`",
        fr: "Valider les changements avec `COMMIT;`",
      },
      evaluate: (ctx) =>
        !ctx.transactionStatus.inTransaction &&
        findCommittedTxBlocks(ctx.executedHistory).some((block) =>
          block.some(
            (r) =>
              r.analysis.commandType === "UPDATE" &&
              isTargetTable(r, "cuentas") &&
              r.analysis.hasWhere,
          ),
        ),
    },
    {
      id: "n16_bonus_movimiento",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: actualizar `cuentas` E insertar en `movimientos` dentro de la misma transacción",
        en: "Bonus: update `cuentas` AND insert into `movimientos` inside the same transaction",
        fr: "Bonus : mettre à jour `cuentas` ET insérer dans `movimientos` dans la même transaction",
      },
      evaluate: (ctx) =>
        findCommittedTxBlocks(ctx.executedHistory).some(
          (block) =>
            block.some(
              (r) =>
                r.analysis.commandType === "UPDATE" &&
                isTargetTable(r, "cuentas") &&
                r.analysis.hasWhere,
            ) &&
            block.some(
              (r) => r.analysis.commandType === "INSERT" && isTargetTable(r, "movimientos"),
            ),
        ),
    },
  ],
  hints: [
    {
      es: "Empieza ejecutando solo `BEGIN;` para ver el indicador ámbar en el visor de tablas.",
      en: "Start by running `BEGIN;` alone to see the amber indicator in the live table viewer.",
      fr: "Commencez par `BEGIN;` seul pour observer le bandeau ambre dans l'inspecteur de tables.",
    },
    {
      es: "Ejemplo de ingreso: `UPDATE cuentas SET saldo = saldo + 150 WHERE id = 1;`.",
      en: "Deposit example: `UPDATE cuentas SET saldo = saldo + 150 WHERE id = 1;`.",
      fr: "Exemple de dépôt : `UPDATE cuentas SET saldo = saldo + 150 WHERE id = 1;`.",
    },
    {
      es: "Para el Bonus añade antes de `COMMIT;`: `INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (1, 'Ingreso nomina', 150);`.",
      en: "For the Bonus add before `COMMIT;`: `INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (1, 'Payroll deposit', 150);`.",
      fr: "Pour le Bonus ajoutez avant `COMMIT;` : `INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (1, 'Salaire', 150);`.",
    },
  ],
  referenceSolutionSql: `BEGIN;
UPDATE cuentas SET saldo = saldo + 150 WHERE id = 1;
INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (1, 'Ingreso prueba', 150);
COMMIT;`,
};
