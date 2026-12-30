/**
 * Shared library network seeds for World 5 ("Alejandría" / N24–N27).
 *
 * Strictly uses humorous pun names for authors and members, enforces
 * `PRAGMA foreign_keys = ON`, and resolves live `libros.id` values when
 * seeding `prestamos` so anti-parrot custom IDs from N24 never fail FK checks.
 */

import { hasTable } from "../../engine/semanticValidator";
import type { SqlDatabaseSession } from "../../engine/sqlJsRuntime";

/** Seeds the 5 parent authors for N24 once when `autores` is empty. */
export function seedN24Authors(session: SqlDatabaseSession): void {
  session.execute(
    `CREATE TABLE IF NOT EXISTS autores (
      id INTEGER PRIMARY KEY,
      nombre TEXT NOT NULL,
      pais TEXT NOT NULL
    );`,
  );
  if (!hasTable(session, "autores")) return;
  if (session.getTableData("autores").rows.length > 0) return;

  session.execute(
    `INSERT INTO autores (id, nombre, pais) VALUES
      (1, 'Ana Crónica', 'España'),
      (2, 'Ernesto Tirado', 'México'),
      (3, 'Teresa Caojos', 'Francia'),
      (4, 'Marcia Ana', 'Argentina'),
      (5, 'Zacaría Flores', 'España');`,
  );
}

/**
 * Ensures `autores`, `libros` (with fallback rows if entered standalone),
 * at least one unmatched author (for LEFT JOIN IS NULL), `socios`, and
 * `prestamos` referencing live `libros.id` rows.
 */
export function seedN25LibraryExtras(session: SqlDatabaseSession): void {
  seedN24Authors(session);

  if (!hasTable(session, "libros")) {
    session.execute(
      `CREATE TABLE libros (
        id INTEGER PRIMARY KEY,
        titulo TEXT NOT NULL,
        autor_id INTEGER NOT NULL,
        anio INTEGER,
        FOREIGN KEY (autor_id) REFERENCES autores(id)
      );
      INSERT INTO libros (id, titulo, autor_id, anio) VALUES
        (1, 'Historia del Bit', 1, 2021),
        (2, 'SQL Relacional', 2, 2023),
        (3, 'Claves y Puentes', 1, 2024),
        (4, 'Algebra de Codd', 3, 2022);`,
    );
  }

  // Guarantee at least one author has zero books so LEFT JOIN ... IS NULL always finds a row.
  const unmatchedRes = session.execute(
    "SELECT COUNT(*) FROM autores a WHERE NOT EXISTS (SELECT 1 FROM libros l WHERE l.autor_id = a.id);",
  );
  const unmatchedCount = Number(unmatchedRes.results[0]?.values[0]?.[0] ?? 0);
  if (unmatchedCount === 0) {
    session.execute(
      "INSERT OR IGNORE INTO autores (id, nombre, pais) VALUES (99, 'Dolores Fuertes', 'España');",
    );
  }

  session.execute(
    `CREATE TABLE IF NOT EXISTS socios (
      id INTEGER PRIMARY KEY,
      nombre TEXT NOT NULL,
      ciudad TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS prestamos (
      id INTEGER PRIMARY KEY,
      socio_id INTEGER NOT NULL,
      libro_id INTEGER NOT NULL,
      anio INTEGER NOT NULL,
      devuelto INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (socio_id) REFERENCES socios(id),
      FOREIGN KEY (libro_id) REFERENCES libros(id)
    );`,
  );

  if (session.getTableData("socios").rows.length === 0) {
    session.execute(
      `INSERT INTO socios (id, nombre, ciudad) VALUES
        (1, 'Esther Colero', 'Granada'),
        (2, 'Aitor Tilla', 'Madrid'),
        (3, 'Lola Mento', 'Sevilla'),
        (4, 'Armando Bronca', 'Valencia');`,
    );
  }

  if (session.getTableData("prestamos").rows.length === 0) {
    const bookRes = session.execute("SELECT id FROM libros ORDER BY id ASC;");
    const bookIds =
      bookRes.results[0]?.values
        .map((row) => Number(row[0]))
        .filter((n) => Number.isFinite(n)) ?? [];
    if (bookIds.length === 0) return;

    const pick = (i: number) => bookIds[i % bookIds.length]!;
    session.execute(
      `INSERT INTO prestamos (id, socio_id, libro_id, anio, devuelto) VALUES
        (1, 1, ${pick(0)}, 2024, 1),
        (2, 1, ${pick(1)}, 2025, 0),
        (3, 1, ${pick(2)}, 2025, 1),
        (4, 2, ${pick(0)}, 2025, 0),
        (5, 2, ${pick(1)}, 2024, 1),
        (6, 3, ${pick(2)}, 2025, 1);`,
    );
  }
}
