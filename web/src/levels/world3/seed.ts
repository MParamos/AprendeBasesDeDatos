/**
 * Shared bank database seeds for World 3 ("Banco Codd" / N16–N19).
 *
 * Uses humorous pun account holders strictly aligned with project conventions.
 * - Chain (`N16`–`N18`): 4 accounts summing to `2500.00` (seeded only when empty).
 * - Challenge #2 (`N19`): 4 fresh accounts summing to `2000.00`.
 */

import { hasTable } from "../../engine/semanticValidator";
import type { SqlDatabaseSession } from "../../engine/sqlJsRuntime";

function ensureBankSchema(session: SqlDatabaseSession): void {
  session.execute(
    `CREATE TABLE IF NOT EXISTS cuentas (
      id INTEGER PRIMARY KEY,
      titular TEXT NOT NULL,
      tipo TEXT NOT NULL,
      saldo REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS movimientos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cuenta_id INTEGER NOT NULL,
      concepto TEXT NOT NULL,
      importe REAL NOT NULL,
      FOREIGN KEY (cuenta_id) REFERENCES cuentas(id)
    );`,
  );
}

/** Seeds the N16–N18 chain once (total balance = 2500.00). */
export function seedBankChain(session: SqlDatabaseSession): void {
  ensureBankSchema(session);
  if (!hasTable(session, "cuentas")) return;
  if (session.getTableData("cuentas").rows.length > 0) return;

  session.execute(
    `INSERT INTO cuentas (id, titular, tipo, saldo) VALUES
      (1, 'Esther Colero', 'Ahorro', 1000.0),
      (2, 'Lola Mento', 'Corriente', 800.0),
      (3, 'Armando Bronca', 'Ahorro', 500.0),
      (4, 'Elba Lazo', 'Corriente', 200.0);`,
  );
}

/** Seeds Challenge #2 (N19) clean vault database (total balance = 2000.00). */
export function seedVaultChallenge(session: SqlDatabaseSession): void {
  ensureBankSchema(session);
  session.execute(
    `INSERT INTO cuentas (id, titular, tipo, saldo) VALUES
      (1, 'Susana Torio', 'Ahorro', 900.0),
      (2, 'Zoila Guerra', 'Corriente', 600.0),
      (3, 'Helen Chufe', 'Ahorro', 350.0),
      (4, 'Enrique Cido', 'Corriente', 150.0);`,
  );
}
