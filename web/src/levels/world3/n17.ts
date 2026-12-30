/**
 * World 3 · N17 — Undo Safely: ROLLBACK.
 * Allows controlled destructive writes inside `BEGIN` without penalty so students feel ROLLBACK.
 */

import { hasTable } from "../../engine/semanticValidator";
import {
  computeTableColumnSum,
  isTargetTable,
  type SqlExecutedRecord,
  type SqlLevelDefinition,
} from "../sqlLevelTypes";
import { seedBankChain } from "./seed";

function hadDisasterThenRollback(history: readonly SqlExecutedRecord[]): number {
  let sawDisasterInTx = false;
  for (let i = 0; i < history.length; i++) {
    const r = history[i]!;
    if (!r.ok) continue;
    if (r.analysis.isBeginTransaction) {
      sawDisasterInTx = false;
    } else if (
      r.wasInTransaction &&
      isTargetTable(r, "cuentas") &&
      r.rowsAffected >= 1 &&
      (r.analysis.isWriteWithoutWhere ||
        r.analysis.commandType === "DELETE" ||
        /\bsaldo\s*=\s*0\b/i.test(r.analysis.normalizedSql))
    ) {
      sawDisasterInTx = true;
    } else if (r.analysis.isFullRollback && sawDisasterInTx) {
      return i;
    } else if (r.analysis.isCommitTransaction) {
      sawDisasterInTx = false;
    }
  }
  return -1;
}

export const levelN17: SqlLevelDefinition = {
  id: "N17",
  kind: "sql_guided",
  persistenceMode: "world_chain",
  allowWriteWithoutWhere: true,
  transactionUiMode: true,
  seedFn: seedBankChain,
  briefing: {
    es: "¡Simulacro en la cámara acorazada! Consulta primero `cuentas`, abre una transacción (`BEGIN;`), provoca un desastre controlado (por ejemplo poner saldos a 0 o borrar cuentas) y sálvalo todo ejecutando `ROLLBACK;`.",
    en: "Vault emergency drill! Inspect `cuentas` first, open a transaction (`BEGIN;`), trigger a controlled disaster (e.g. zero all balances or delete accounts), then rescue everything with `ROLLBACK;`.",
    fr: "Exercice d'alerte au coffre ! Consultez `cuentas`, ouvrez une transaction (`BEGIN;`), provoquez un désastre contrôlé puis sauvez toutes les données avec `ROLLBACK;`.",
  },
  goalSummary: {
    es: "Consulta cuentas, simula un desastre dentro de BEGIN y revierte intacto con ROLLBACK.",
    en: "Query cuentas, simulate a disaster inside BEGIN, and restore intact using ROLLBACK.",
    fr: "Consultez cuentas, simulez une erreur dans BEGIN et restaurez intact avec ROLLBACK.",
  },
  expectedTablesHint: ["cuentas", "movimientos"],
  missions: [
    {
      id: "n17_select_initial",
      sticky: true,
      label: {
        es: "Consultar los saldos iniciales con `SELECT` sobre `cuentas`",
        en: "Inspect initial balances using `SELECT` on `cuentas`",
        fr: "Consulter les soldes initiaux avec `SELECT` sur `cuentas`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) => r.ok && r.analysis.commandType === "SELECT" && isTargetTable(r, "cuentas"),
        ),
    },
    {
      id: "n17_disaster_in_tx",
      sticky: true,
      label: {
        es: "Ejecutar un `UPDATE` o `DELETE` destructivo en `cuentas` dentro de `BEGIN`",
        en: "Run a destructive `UPDATE` or `DELETE` on `cuentas` inside `BEGIN`",
        fr: "Exécuter un `UPDATE` ou `DELETE` destructif sur `cuentas` dans `BEGIN`",
      },
      evaluate: (ctx) =>
        ctx.executedHistory.some(
          (r) =>
            r.ok &&
            r.wasInTransaction === true &&
            isTargetTable(r, "cuentas") &&
            r.rowsAffected >= 1 &&
            (r.analysis.isWriteWithoutWhere ||
              r.analysis.commandType === "DELETE" ||
              /\bsaldo\s*=\s*0\b/i.test(r.analysis.normalizedSql)),
        ),
    },
    {
      id: "n17_rollback_restored",
      sticky: true,
      label: {
        es: "Ejecutar `ROLLBACK;` y restaurar filas y suma total exactas",
        en: "Run `ROLLBACK;` restoring exact row count and total balance",
        fr: "Exécuter `ROLLBACK;` et restaurer le nombre de lignes et le solde total exacts",
      },
      evaluate: (ctx) => {
        if (ctx.transactionStatus.inTransaction) return false;
        if (hadDisasterThenRollback(ctx.executedHistory) < 0) return false;
        if (!hasTable(ctx.session, "cuentas")) return false;
        const entry = ctx.entrySnapshot.cuentas;
        const current = ctx.session.getTableData("cuentas");
        const entrySum = computeTableColumnSum(entry, "saldo") ?? 2500;
        const currentSum = computeTableColumnSum(current, "saldo");
        const entryRows = entry?.rows.length ?? 4;
        return (
          current.rows.length === entryRows &&
          currentSum !== null &&
          Math.abs(currentSum - entrySum) < 0.01
        );
      },
    },
    {
      id: "n17_bonus_clean_tx",
      isBonus: true,
      sticky: true,
      label: {
        es: "Bonus: tras el ROLLBACK, abrir nueva transacción con UPDATE ... WHERE y hacer COMMIT",
        en: "Bonus: after ROLLBACK, open a new transaction with UPDATE ... WHERE and COMMIT",
        fr: "Bonus : après ROLLBACK, ouvrir une transaction avec UPDATE ... WHERE puis COMMIT",
      },
      evaluate: (ctx) => {
        const rbIdx = hadDisasterThenRollback(ctx.executedHistory);
        if (rbIdx < 0) return false;
        let sawBegin = false;
        let sawValidUpdate = false;
        for (let i = rbIdx + 1; i < ctx.executedHistory.length; i++) {
          const r = ctx.executedHistory[i]!;
          if (!r.ok) continue;
          if (r.analysis.isBeginTransaction) {
            sawBegin = true;
            sawValidUpdate = false;
          } else if (
            sawBegin &&
            r.analysis.commandType === "UPDATE" &&
            isTargetTable(r, "cuentas") &&
            r.analysis.hasWhere &&
            r.rowsAffected === 1
          ) {
            sawValidUpdate = true;
          } else if (sawBegin && sawValidUpdate && r.analysis.isCommitTransaction) {
            return true;
          }
        }
        return false;
      },
    },
  ],
  hints: [
    {
      es: "Consulta primero: `SELECT * FROM cuentas;`, después abre `BEGIN;`.",
      en: "Inspect first: `SELECT * FROM cuentas;`, then open `BEGIN;`.",
      fr: "Consultez d'abord : `SELECT * FROM cuentas;`, puis ouvrez `BEGIN;`.",
    },
    {
      es: "Ahora prueba el desastre dentro de la transacción: `UPDATE cuentas SET saldo = 0;` (sin WHERE, permitido en este simulacro; si borras `cuentas` con movimientos existentes, la clave foránea FK lo bloqueará).",
      en: "Now trigger the drill inside the transaction: `UPDATE cuentas SET saldo = 0;` (allowed without WHERE; deleting `cuentas` while `movimientos` references them is blocked by FK).",
      fr: "Déclenchez maintenant l'exercice dans la transaction : `UPDATE cuentas SET saldo = 0;` (supprimer `cuentas` référencée par `movimientos` est bloqué par la FK).",
    },
    {
      es: "Lanza `ROLLBACK;` para recuperar cada euro al instante.",
      en: "Run `ROLLBACK;` to restore every single coin immediately.",
      fr: "Exécutez `ROLLBACK;` pour récupérer chaque centime instantanément.",
    },
  ],
  referenceSolutionSql: `SELECT * FROM cuentas;
BEGIN;
UPDATE cuentas SET saldo = 0;
ROLLBACK;`,
};
