/**
 * World 3 · N19 — Challenge #2: Vault Audit (8 autonomous milestones, clean DB).
 */

import { hasTable, verifyStudentSignatureInDb } from "../../engine/semanticValidator";
import {
  computeTableColumnSum,
  isTargetTable,
  type SqlExecutedRecord,
  type SqlLevelDefinition,
} from "../sqlLevelTypes";
import { seedVaultChallenge } from "./seed";

function analyzeVaultChallengeFlow(history: readonly SqlExecutedRecord[]): {
  sawDisasterInTx: boolean;
  sawCleanRollbackAfterDisaster: boolean;
  sawAtomicTransfer: boolean;
  sawMovimientoSameTx: boolean;
  sawCommitAfterTransfer: boolean;
  sawSavepointRollbackToBeforeCommit: boolean;
} {
  let inTx = false;
  let txDisaster = false;
  let txDebits = 0;
  let txCredits = 0;
  let txMovInsert = false;
  let txSavepoint = false;
  let txRollbackTo = false;

  let sawDisasterInTx = false;
  let sawCleanRollbackAfterDisaster = false;
  let sawAtomicTransfer = false;
  let sawMovimientoSameTx = false;
  let sawCommitAfterTransfer = false;
  let sawSavepointRollbackToBeforeCommit = false;

  for (const r of history) {
    if (!r.ok) continue;
    if (r.analysis.isBeginTransaction) {
      inTx = true;
      txDisaster = false;
      txDebits = 0;
      txCredits = 0;
      txMovInsert = false;
      txSavepoint = false;
      txRollbackTo = false;
    } else if (r.analysis.isFullRollback) {
      if (txDisaster) sawCleanRollbackAfterDisaster = true;
      inTx = false;
    } else if (inTx && r.analysis.isCommitTransaction) {
      if (txDebits >= 1 && txCredits >= 1 && txMovInsert) {
        sawCommitAfterTransfer = true;
      }
      if (txSavepoint && txRollbackTo) {
        sawSavepointRollbackToBeforeCommit = true;
      }
      inTx = false;
    } else if (inTx) {
      if (
        (r.analysis.commandType === "UPDATE" || r.analysis.commandType === "DELETE") &&
        isTargetTable(r, "cuentas")
      ) {
        if (r.analysis.isWriteWithoutWhere && r.rowsAffected >= 1) {
          txDisaster = true;
          sawDisasterInTx = true;
        } else if (r.analysis.commandType === "DELETE" && r.rowsAffected >= 1) {
          txDisaster = true;
          sawDisasterInTx = true;
        } else if (r.analysis.commandType === "UPDATE" && r.analysis.hasWhere && r.rowsAffected === 1) {
          if (/saldo\s*=\s*saldo\s*-/i.test(r.analysis.normalizedSql)) txDebits++;
          else if (/saldo\s*=\s*saldo\s*\+/i.test(r.analysis.normalizedSql)) txCredits++;
          else if (/saldo\s*=\s*0\b/i.test(r.analysis.normalizedSql)) {
            txDisaster = true;
            sawDisasterInTx = true;
          } else {
            txDebits++;
          }
          if (txDebits >= 1 && txCredits >= 1) {
            sawAtomicTransfer = true;
          }
        }
      } else if (r.analysis.commandType === "INSERT" && isTargetTable(r, "movimientos")) {
        txMovInsert = true;
        if (txDebits >= 1 && txCredits >= 1) {
          sawMovimientoSameTx = true;
        }
      } else if (r.analysis.commandType === "SAVEPOINT" && r.analysis.savepointName) {
        txSavepoint = true;
      } else if (r.analysis.isRollbackToSavepoint && txSavepoint) {
        txRollbackTo = true;
      }
    }
  }

  return {
    sawDisasterInTx,
    sawCleanRollbackAfterDisaster,
    sawAtomicTransfer,
    sawMovimientoSameTx,
    sawCommitAfterTransfer,
    sawSavepointRollbackToBeforeCommit,
  };
}

function hasPositiveStudentAccount(
  ctx: Parameters<SqlLevelDefinition["missions"][number]["evaluate"]>[0],
): boolean {
  if (!ctx.student || !hasTable(ctx.session, "cuentas")) return false;
  if (!verifyStudentSignatureInDb(ctx.session, ctx.student)) return false;
  const data = ctx.session.getTableData("cuentas");
  const iSaldo = data.columns.findIndex((c) => c.toLowerCase() === "saldo");
  const iTitular = data.columns.findIndex((c) => c.toLowerCase() === "titular");
  if (iSaldo < 0 || iTitular < 0 || data.rows.length < 5) return false;
  const firstNorm = ctx.student.firstName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const lastNorm = ctx.student.lastName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return data.rows.some((row) => {
    const holder = String(row[iTitular] ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    const saldo = Number(row[iSaldo]);
    return (
      Number.isFinite(saldo) &&
      saldo > 0 &&
      ((firstNorm.length >= 3 && holder.includes(firstNorm)) ||
        (lastNorm.length >= 3 && holder.includes(lastNorm)))
    );
  });
}

function noNegativeBalances(
  ctx: Parameters<SqlLevelDefinition["missions"][number]["evaluate"]>[0],
): boolean {
  if (!hasTable(ctx.session, "cuentas")) return false;
  const res = ctx.session.execute("SELECT MIN(saldo) FROM cuentas;");
  if (!res.ok || res.results.length === 0 || res.results[0]!.values.length === 0) return false;
  const minVal = res.results[0]!.values[0]![0];
  return typeof minVal === "number" && minVal >= 0;
}

export const levelN19: SqlLevelDefinition = {
  id: "N19",
  kind: "challenge",
  persistenceMode: "clean_db",
  allowWriteWithoutWhere: true,
  transactionUiMode: true,
  seedFn: seedVaultChallenge,
  briefing: {
    es: "🏆 Reto autónomo #2 (cámara limpia, suma inicial 2000): consulta saldos, abre una cuenta con TU nombre (saldo > 0), simula y revierte un desastre con `ROLLBACK`, ejecuta una transferencia atómica con apunte en `movimientos` y confirma con `COMMIT;` (Bonus: usa `SAVEPOINT` + `ROLLBACK TO`).",
    en: "🏆 Autonomous Challenge #2 (clean vault, initial sum 2000): inspect balances, open an account under YOUR name (balance > 0), trigger and revert a disaster with `ROLLBACK`, run an atomic transfer with a `movimientos` entry, and `COMMIT;` (Bonus: use `SAVEPOINT` + `ROLLBACK TO`).",
    fr: "🏆 Défi autonome #2 (coffre vierge, total initial 2000) : consultez les soldes, ouvrez un compte à VOTRE nom (solde > 0), annulez un désastre avec `ROLLBACK`, réalisez un virement atomique journalisé dans `movimientos` et validez avec `COMMIT;`.",
  },
  goalSummary: {
    es: "8 hitos automáticos · 1★ >= 5 · 2★ >= 7 · 3★ = 8/8 con Bonus SAVEPOINT.",
    en: "8 automated milestones · 1★ >= 5 · 2★ >= 7 · 3★ = 8/8 with SAVEPOINT Bonus.",
    fr: "8 jalons automatiques · 1★ >= 5 · 2★ >= 7 · 3★ = 8/8 avec Bonus SAVEPOINT.",
  },
  expectedTablesHint: ["cuentas", "movimientos"],
  missions: [
    {
      id: "n19_m01_select_initial",
      sticky: true,
      label: {
        es: "Consultar los saldos iniciales de `cuentas`",
        en: "Inspect initial balances in `cuentas`",
        fr: "Consulter les soldes initiaux de `cuentas`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) => r.ok && r.analysis.commandType === "SELECT" && isTargetTable(r, "cuentas"),
        ),
    },
    {
      id: "n19_m02_signed_account",
      label: {
        es: "Crear una cuenta propia con tu nombre/apellido y saldo > 0",
        en: "Open a personal account with your first/last name and balance > 0",
        fr: "Ouvrir un compte à votre prénom/nom avec solde > 0",
      },
      evaluate: (ctx) => hasPositiveStudentAccount(ctx),
    },
    {
      id: "n19_m03_disaster_in_tx",
      sticky: true,
      label: {
        es: "Simular un error grave dentro de `BEGIN` sobre `cuentas`",
        en: "Simulate a critical mistake inside `BEGIN` on `cuentas`",
        fr: "Simuler une erreur grave dans `BEGIN` sur `cuentas`",
      },
      evaluate: (ctx) => analyzeVaultChallengeFlow(ctx.executedHistory).sawDisasterInTx,
    },
    {
      id: "n19_m04_clean_rollback",
      sticky: true,
      label: {
        es: "Revertir el desastre limpiamente con `ROLLBACK;`",
        en: "Revert the disaster cleanly with `ROLLBACK;`",
        fr: "Annuler proprement le désastre avec `ROLLBACK;`",
      },
      evaluate: (ctx) => analyzeVaultChallengeFlow(ctx.executedHistory).sawCleanRollbackAfterDisaster,
    },
    {
      id: "n19_m05_atomic_transfer",
      sticky: true,
      label: {
        es: "Ejecutar transferencia atómica (débito y crédito) en una nueva transacción",
        en: "Run an atomic transfer (debit & credit) in a new transaction",
        fr: "Effectuer un virement atomique (débit et crédit) dans une nouvelle transaction",
      },
      evaluate: (ctx) => analyzeVaultChallengeFlow(ctx.executedHistory).sawAtomicTransfer,
    },
    {
      id: "n19_m06_movimiento_same_tx",
      sticky: true,
      label: {
        es: "Registrar el apunte correspondiente en `movimientos` dentro de la misma transacción",
        en: "Log the matching entry in `movimientos` inside the same transaction",
        fr: "Enregistrer l'écriture dans `movimientos` dans la même transaction",
      },
      evaluate: (ctx) => analyzeVaultChallengeFlow(ctx.executedHistory).sawMovimientoSameTx,
    },
    {
      id: "n19_m07_commit_coherent",
      label: {
        es: "Confirmar con `COMMIT;` manteniendo total coherente (> 2000) y sin saldos negativos",
        en: "Confirm with `COMMIT;` keeping coherent total (> 2000) and zero negative balances",
        fr: "Valider avec `COMMIT;` avec total cohérent (> 2000) et aucun solde négatif",
      },
      evaluate: (ctx) => {
        if (ctx.transactionStatus.inTransaction) return false;
        const flow = analyzeVaultChallengeFlow(ctx.executedHistory);
        if (!flow.sawCommitAfterTransfer) return false;
        const total = computeTableColumnSum(ctx.session.getTableData("cuentas"), "saldo");
        return total !== null && total > 2000 && noNegativeBalances(ctx);
      },
    },
    {
      id: "n19_m08_bonus_savepoint",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: usar `SAVEPOINT` + `ROLLBACK TO` antes de confirmar con `COMMIT;`",
        en: "Bonus: use `SAVEPOINT` + `ROLLBACK TO` before confirming with `COMMIT;`",
        fr: "Bonus : utiliser `SAVEPOINT` + `ROLLBACK TO` avant `COMMIT;`",
      },
      evaluate: (ctx) =>
        analyzeVaultChallengeFlow(ctx.executedHistory).sawSavepointRollbackToBeforeCommit,
    },
  ],
  hints: [
    {
      es: "Empieza con `SELECT * FROM cuentas;` e inserta tu cuenta: `INSERT INTO cuentas (id, titular, tipo, saldo) VALUES (5, 'Tu Nombre', 'Ahorro', 500);`.",
      en: "Start with `SELECT * FROM cuentas;` and insert yours: `INSERT INTO cuentas (id, titular, tipo, saldo) VALUES (5, 'Your Name', 'Savings', 500);`.",
      fr: "Commencez par `SELECT * FROM cuentas;` et ajoutez votre compte avec `INSERT INTO cuentas ...`.",
    },
    {
      es: "Simulacro: `BEGIN; DELETE FROM cuentas; ROLLBACK;` (todo regresa intacto).",
      en: "Drill: `BEGIN; DELETE FROM cuentas; ROLLBACK;` (everything comes back intact).",
      fr: "Exercice : `BEGIN; DELETE FROM cuentas; ROLLBACK;` (tout revient intact).",
    },
    {
      es: "Para el Bonus añade `SAVEPOINT sp_test; UPDATE cuentas SET saldo = 0; ROLLBACK TO sp_test;` antes de tu `COMMIT;` final.",
      en: "For the Bonus add `SAVEPOINT sp_test; UPDATE cuentas SET saldo = 0; ROLLBACK TO sp_test;` right before your final `COMMIT;`.",
      fr: "Pour le Bonus ajoutez `SAVEPOINT sp_test; UPDATE cuentas SET saldo = 0; ROLLBACK TO sp_test;` avant le `COMMIT;` final.",
    },
  ],
  referenceSolutionSql: `SELECT * FROM cuentas;
INSERT INTO cuentas (id, titular, tipo, saldo) VALUES (5, 'Esther Colero', 'Ahorro', 500);
BEGIN;
UPDATE cuentas SET saldo = 0;
ROLLBACK;
BEGIN;
UPDATE cuentas SET saldo = saldo - 100 WHERE id = 1;
UPDATE cuentas SET saldo = saldo + 100 WHERE id = 5;
INSERT INTO movimientos (cuenta_id, concepto, importe) VALUES (5, 'Transferencia inicial', 100);
SAVEPOINT chequeo;
UPDATE cuentas SET saldo = 0 WHERE id = 2;
ROLLBACK TO chequeo;
COMMIT;`,
};
