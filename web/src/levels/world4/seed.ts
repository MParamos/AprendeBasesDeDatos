/**
 * Shared eSports league seeds for World 4 ("Arena Estadística" / N20–N23).
 *
 * Uses humorous pun player names exclusively.
 * - Chain (`N20`–`N22`): 36 matches (seeded once when empty).
 * - Challenge #3 (`N23`): 40 matches on a clean database.
 */

import { hasTable } from "../../engine/semanticValidator";
import type { SqlDatabaseSession } from "../../engine/sqlJsRuntime";

type MatchTuple = readonly [
  id: number,
  jugador: string,
  equipo: string,
  mapa: string,
  puntos: number,
  asistencias: number,
  oficial: 0 | 1,
  fecha: string,
];

const BASE_36_MATCHES: readonly MatchTuple[] = [
  // Pixel Wolves (high scoring ~82 avg)
  [1, "Esther Colero", "Pixel Wolves", "SkyVault", 92, 8, 1, "2026-01-10"],
  [2, "Esther Colero", "Pixel Wolves", "CyberDock", 86, 7, 1, "2026-01-18"],
  [3, "Esther Colero", "Pixel Wolves", "NeoArena", 78, 6, 0, "2026-01-25"],
  [4, "Aitor Tilla", "Pixel Wolves", "SkyVault", 88, 9, 1, "2026-02-02"],
  [5, "Aitor Tilla", "Pixel Wolves", "CyberDock", 80, 5, 1, "2026-02-09"],
  [6, "Aitor Tilla", "Pixel Wolves", "LavaCore", 74, 4, 1, "2026-02-15"],
  [7, "Lola Mento", "Pixel Wolves", "SkyVault", 90, 10, 1, "2026-02-22"],
  [8, "Lola Mento", "Pixel Wolves", "NeoArena", 76, 6, 1, "2026-03-01"],
  [9, "Lola Mento", "Pixel Wolves", "LavaCore", 74, 5, 0, "2026-03-08"],
  // Neon Falcons (~72 avg)
  [10, "Armando Bronca", "Neon Falcons", "SkyVault", 82, 7, 1, "2026-01-11"],
  [11, "Armando Bronca", "Neon Falcons", "CyberDock", 74, 6, 1, "2026-01-19"],
  [12, "Armando Bronca", "Neon Falcons", "LavaCore", 66, 5, 1, "2026-01-26"],
  [13, "Elba Lazo", "Neon Falcons", "SkyVault", 78, 8, 1, "2026-02-03"],
  [14, "Elba Lazo", "Neon Falcons", "NeoArena", 70, 5, 0, "2026-02-10"],
  [15, "Elba Lazo", "Neon Falcons", "CyberDock", 68, 4, 1, "2026-02-16"],
  [16, "Susana Torio", "Neon Falcons", "SkyVault", 76, 6, 1, "2026-02-23"],
  [17, "Susana Torio", "Neon Falcons", "CyberDock", 72, 7, 1, "2026-03-02"],
  [18, "Susana Torio", "Neon Falcons", "LavaCore", 62, 4, 0, "2026-03-09"],
  // Turbo Cobras (~58 avg)
  [19, "Zoila Guerra", "Turbo Cobras", "SkyVault", 68, 5, 1, "2026-01-12"],
  [20, "Zoila Guerra", "Turbo Cobras", "CyberDock", 60, 4, 1, "2026-01-20"],
  [21, "Zoila Guerra", "Turbo Cobras", "NeoArena", 54, 3, 1, "2026-01-27"],
  [22, "Helen Chufe", "Turbo Cobras", "CyberDock", 62, 5, 1, "2026-02-04"],
  [23, "Helen Chufe", "Turbo Cobras", "NeoArena", 56, 4, 0, "2026-02-11"],
  [24, "Helen Chufe", "Turbo Cobras", "LavaCore", 52, 3, 1, "2026-02-17"],
  [25, "Enrique Cido", "Turbo Cobras", "SkyVault", 66, 6, 1, "2026-02-24"],
  [26, "Enrique Cido", "Turbo Cobras", "NeoArena", 54, 3, 1, "2026-03-03"],
  [27, "Enrique Cido", "Turbo Cobras", "LavaCore", 50, 2, 0, "2026-03-10"],
  // Byte Titans (~48 avg)
  [28, "Mario Neta", "Byte Titans", "SkyVault", 60, 4, 1, "2026-01-13"],
  [29, "Mario Neta", "Byte Titans", "CyberDock", 52, 3, 1, "2026-01-21"],
  [30, "Mario Neta", "Byte Titans", "LavaCore", 42, 2, 0, "2026-01-28"],
  [31, "Luz Cuesta", "Byte Titans", "CyberDock", 54, 4, 1, "2026-02-05"],
  [32, "Luz Cuesta", "Byte Titans", "NeoArena", 46, 3, 1, "2026-02-12"],
  [33, "Luz Cuesta", "Byte Titans", "LavaCore", 40, 2, 1, "2026-02-18"],
  [34, "Esteban Dido", "Byte Titans", "SkyVault", 58, 5, 1, "2026-02-25"],
  [35, "Esteban Dido", "Byte Titans", "NeoArena", 44, 3, 1, "2026-03-04"],
  [36, "Esteban Dido", "Byte Titans", "LavaCore", 36, 1, 0, "2026-03-11"],
];

const EXTRA_4_MATCHES: readonly MatchTuple[] = [
  [37, "Esther Colero", "Pixel Wolves", "SkyVault", 94, 11, 1, "2026-03-14"],
  [38, "Aitor Tilla", "Pixel Wolves", "NeoArena", 84, 7, 1, "2026-03-15"],
  [39, "Armando Bronca", "Neon Falcons", "CyberDock", 79, 8, 1, "2026-03-16"],
  [40, "Zoila Guerra", "Turbo Cobras", "SkyVault", 69, 6, 1, "2026-03-17"],
];

function ensureArenaSchema(session: SqlDatabaseSession): void {
  session.execute(
    `CREATE TABLE IF NOT EXISTS partidas (
      id INTEGER PRIMARY KEY,
      jugador TEXT NOT NULL,
      equipo TEXT NOT NULL,
      mapa TEXT NOT NULL,
      puntos INTEGER NOT NULL,
      asistencias INTEGER NOT NULL,
      oficial INTEGER NOT NULL CHECK (oficial IN (0, 1)),
      fecha TEXT NOT NULL
    );`,
  );
}

function insertMatches(session: SqlDatabaseSession, rows: readonly MatchTuple[]): void {
  const valuesSql = rows
    .map(
      ([id, jugador, equipo, mapa, puntos, asistencias, oficial, fecha]) =>
        `(${id}, '${jugador}', '${equipo}', '${mapa}', ${puntos}, ${asistencias}, ${oficial}, '${fecha}')`,
    )
    .join(",\n");
  session.execute(
    `INSERT INTO partidas (id, jugador, equipo, mapa, puntos, asistencias, oficial, fecha) VALUES\n${valuesSql};`,
  );
}

/** Seeds the 36-row World 4 chain once (preserves edits across N20–N22). */
export function seedArenaChain(session: SqlDatabaseSession): void {
  ensureArenaSchema(session);
  if (!hasTable(session, "partidas")) return;
  if (session.getTableData("partidas").rows.length > 0) return;
  insertMatches(session, BASE_36_MATCHES);
}

/** Seeds the 40-row clean database for Challenge #3 (N23). */
export function seedArenaChallenge(session: SqlDatabaseSession): void {
  ensureArenaSchema(session);
  insertMatches(session, [...BASE_36_MATCHES, ...EXTRA_4_MATCHES]);
}
