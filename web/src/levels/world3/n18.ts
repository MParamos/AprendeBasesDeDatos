/**
 * World 3 · N18 — Atomicity & SAVEPOINT.
 * Performs an atomic transfer, creates a savepoint, rolls back only the unwanted step, and commits.
 */

import { verifyNumericInvariant } from "../../engine/semanticValidator";
import {
  computeTableColumnSum,
  isTargetTable,
  type SqlExecutedRecord,
  type SqlLevelDefinition,
} from "../sqlLevelTypes";
import { seedBankChain } from "./seed";

function analyzeSavepointFlow(history: readonly SqlExecutedRecord[]): {
  hasTransferInTx: boolean;
  hasSavepoint: boolean;
  hasRollbackToAfterEdit: boolean;
  hasCommitAfterRollbackTo: boolean;
} {
  let inTx = false;
  let debitSeen = false;
  let creditSeen = false;
  let spSeen = false;
  let editAfterSp = false;
  let rbToSeen = false;
  let commitAfterRbTo = false;

  for (const r of history) {
    if (!r.ok) continue;
    if (r.analysis.isBeginTransaction) {
      inTx = true;
      debitSeen = false;
      creditSeen = false;
      spSeen = false;
      editAfterSp = false;
      rbToSeen = false;
    } else if (r.analysis.isFullRollback) {
      inTx = false;
      debitSeen = false;
      creditSeen = false;
      spSeen = false;
      editAfterSp = false;
      rbToSeen = false;
    } else if (inTx && r.analysis.commandType === "UPDATE" && isTargetTable(r, "cuentas")) {
      if (!spSeen && r.analysis.hasWhere && r.rowsAffected === 1) {
        if (/saldo\s*=\s*saldo\s*-/i.test(r.analysis.normalizedSql)) debitSeen = true;
        else if (/saldo\s*=\s*saldo\s*\+/i.test(r.analysis.normalizedSql)) creditSeen = true;
        else debitSeen = true;
      } else if (spSeen && r.rowsAffected >= 1) {
        editAfterSp = true;
      }
    } else if (inTx && r.analysis.commandType === "DELETE" && isTargetTable(r, "cuentas") && spSeen) {
      editAfterSp = true;
    } else if (inTx && r.analysis.commandType === "SAVEPOINT" && r.analysis.savepointName) {
      spSeen = true;
    } else if (inTx && r.analysis.isRollbackToSavepoint && spSeen && editAfterSp) {
      rbToSeen = true;
    } else if (inTx && r.analysis.isCommitTransaction) {
      if (rbToSeen) commitAfterRbTo = true;
      inTx = false;
    }
  }

  return {
    hasTransferInTx: debitSeen && creditSeen,
    hasSavepoint: spSeen,
    hasRollbackToAfterEdit: rbToSeen,
    hasCommitAfterRollbackTo: commitAfterRbTo,
  };
}

export const levelN18: SqlLevelDefinition = {
  id: "N18",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  transactionUiMode: true,
  seedFn: seedBankChain,
  briefing: {
    es: "Transfiere dinero de una cuenta a otra dentro de una transacción atómica, coloca un `SAVEPOINT`, haz un cambio erróneo después, revierte únicamente hasta ese punto con `ROLLBACK TO` y confirma con `COMMIT;` sin perder tu transferencia.",
    en: "Transfer money between two accounts inside an atomic transaction, create a `SAVEPOINT`, perform an unwanted edit afterward, roll back ONLY to that savepoint using `ROLLBACK TO`, and finish with `COMMIT;` without losing the transfer.",
    fr: "Effectuez un virement atomique entre deux comptes dans une transaction, posez un `SAVEPOINT`, faites une modification indésirable, revenez uniquement à ce point avec `ROLLBACK TO`, puis validez avec `COMMIT;`.",
  },
  goalSummary: {
    es: "Transferencia atómica + SAVEPOINT + error + ROLLBACK TO + COMMIT manteniendo el total intacto.",
    en: "Atomic transfer + SAVEPOINT + unwanted edit + ROLLBACK TO + COMMIT keeping total invariant.",
    fr: "Virement atomique + SAVEPOINT + erreur + ROLLBACK TO + COMMIT avec total inchangé.",
  },
  expectedTablesHint: ["cuentas", "movimientos"],
  missions: [
    {
      id: "n18_atomic_transfer",
      sticky: true,
      label: {
        es: "Ejecutar transferencia atómica (débito y crédito con WHERE) dentro de BEGIN",
        en: "Run an atomic transfer (debit and credit with WHERE) inside BEGIN",
        fr: "Effectuer un virement atomique (débit et crédit avec WHERE) dans BEGIN",
      },
      evaluate: (ctx) => analyzeSavepointFlow(ctx.executedHistory).hasTransferInTx,
    },
    {
      id: "n18_savepoint_created",
      sticky: true,
      label: {
        es: "Crear un punto de guardado con `SAVEPOINT nombre;`",
        en: "Create a savepoint with `SAVEPOINT name;`",
        fr: "Créer un point de sauvegarde avec `SAVEPOINT nom;`",
      },
      evaluate: (ctx) => analyzeSavepointFlow(ctx.executedHistory).hasSavepoint,
    },
    {
      id: "n18_rollback_to",
      sticky: true,
      label: {
        es: "Revertir un cambio posterior usando `ROLLBACK TO nombre;`",
        en: "Undo a later change using `ROLLBACK TO name;`",
        fr: "Annuler une modification ultérieure avec `ROLLBACK TO nom;`",
      },
      evaluate: (ctx) => analyzeSavepointFlow(ctx.executedHistory).hasRollbackToAfterEdit,
    },
    {
      id: "n18_commit_balanced",
      label: {
        es: "Confirmar con `COMMIT;` preservando la suma total exacta de `cuentas`",
        en: "Finish with `COMMIT;` preserving the exact total sum of `cuentas`",
        fr: "Valider avec `COMMIT;` en préservant la somme totale exacte de `cuentas`",
      },
      evaluate: (ctx) => {
        if (ctx.transactionStatus.inTransaction) return false;
        const flow = analyzeSavepointFlow(ctx.executedHistory);
        if (!flow.hasCommitAfterRollbackTo) return false;
        const expectedSum = computeTableColumnSum(ctx.entrySnapshot.cuentas, "saldo") ?? 2500;
        return verifyNumericInvariant(ctx.session, "SELECT SUM(saldo) FROM cuentas;", expectedSum);
      },
    },
    {
      id: "n18_bonus_sum_check",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: comprobar el invariante con `SELECT SUM(saldo) FROM cuentas;`",
        en: "Bonus: verify the invariant using `SELECT SUM(saldo) FROM cuentas;`",
        fr: "Bonus : vérifier l'invariant avec `SELECT SUM(saldo) FROM cuentas;`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.analysis.commandType === "SELECT" &&
            isTargetTable(r, "cuentas") &&
            r.analysis.hasSum,
        ),
    },
  ],
  hints: [
    {
      es: "Ejemplo: `BEGIN; UPDATE cuentas SET saldo = saldo - 200 WHERE id = 1; UPDATE cuentas SET saldo = saldo + 200 WHERE id = 2;`.",
      en: "Example: `BEGIN; UPDATE cuentas SET saldo = saldo - 200 WHERE id = 1; UPDATE cuentas SET saldo = saldo + 200 WHERE id = 2;`.",
      fr: "Exemple : `BEGIN; UPDATE cuentas SET saldo = saldo - 200 WHERE id = 1; UPDATE cuentas SET saldo = saldo + 200 WHERE id = 2;`.",
    },
    {
      es: "Luego: `SAVEPOINT antes_ajuste; UPDATE cuentas SET saldo = saldo - 500 WHERE id = 3; ROLLBACK TO antes_ajuste; COMMIT;`.",
      en: "Next: `SAVEPOINT before_adj; UPDATE cuentas SET saldo = saldo - 500 WHERE id = 3; ROLLBACK TO before_adj; COMMIT;`.",
      fr: "Ensuite : `SAVEPOINT avant_ajust; UPDATE cuentas SET saldo = saldo - 500 WHERE id = 3; ROLLBACK TO avant_ajust; COMMIT;`.",
    },
    {
      es: "Para el Bonus comprueba la suma total: `SELECT SUM(saldo) FROM cuentas;`.",
      en: "For the Bonus check the bank invariant: `SELECT SUM(saldo) FROM cuentas;`.",
      fr: "Pour le Bonus vérifiez le total : `SELECT SUM(saldo) FROM cuentas;`.",
    },
  ],
  referenceSolutionSql: `BEGIN;
UPDATE cuentas SET saldo = saldo - 200 WHERE id = 1;
UPDATE cuentas SET saldo = saldo + 200 WHERE id = 2;
SAVEPOINT antes_ajuste;
UPDATE cuentas SET saldo = saldo - 500 WHERE id = 3;
ROLLBACK TO antes_ajuste;
COMMIT;
SELECT SUM(saldo) FROM cuentas;`,
};
