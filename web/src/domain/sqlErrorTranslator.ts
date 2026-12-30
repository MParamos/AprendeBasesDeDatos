/**
 * Pure trilingual (ES / EN / FR) pedagogical SQLite error translator with
 * Levenshtein-based keyword, table, and column typo suggestions.
 *
 * Self-contained inside `domain/` so it never depends on UI or i18n stores.
 */

import type { SupportedLang } from "./types";

export interface SqlErrorContext {
  readonly sql: string;
  readonly existingTables?: readonly string[];
  readonly columnsByTable?: Readonly<Record<string, readonly string[]>>;
}

export type SqlErrorCategory =
  | "keyword_typo"
  | "no_such_table"
  | "no_such_column"
  | "unique_constraint"
  | "not_null_constraint"
  | "check_constraint"
  | "foreign_key_constraint"
  | "strict_type_mismatch"
  | "aggregate_misuse"
  | "table_exists"
  | "tx_nested"
  | "tx_inactive"
  | "no_such_savepoint"
  | "unclosed_quote"
  | "unbalanced_parens"
  | "syntax_error"
  | "generic";

export interface TranslatedSqlError {
  readonly category: SqlErrorCategory;
  readonly rawError: string;
  readonly suggestion?: string;
  readonly message: string;
  readonly hint: string;
}

const SQL_KEYWORDS = [
  "SELECT",
  "FROM",
  "WHERE",
  "INSERT",
  "INTO",
  "VALUES",
  "UPDATE",
  "SET",
  "DELETE",
  "CREATE",
  "TABLE",
  "PRIMARY",
  "FOREIGN",
  "REFERENCES",
  "UNIQUE",
  "CHECK",
  "DEFAULT",
  "ORDER",
  "GROUP",
  "HAVING",
  "LIMIT",
  "DISTINCT",
  "BETWEEN",
  "LIKE",
  "INNER",
  "LEFT",
  "JOIN",
  "BEGIN",
  "COMMIT",
  "ROLLBACK",
  "SAVEPOINT",
  "RELEASE",
  "STRICT",
] as const;

/** Computes the classic Levenshtein edit distance between two strings. */
export function levenshteinDistance(a: string, b: string): number {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  const m = left.length;
  const n = right.length;

  if (m === 0) return n;
  if (n === 0) return m;

  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1).fill(0);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j]! + 1,
        curr[j - 1]! + 1,
        prev[j - 1]! + cost,
      );
    }
    const swap = prev;
    prev = curr;
    curr = swap;
  }

  return prev[n]!;
}

/** Finds the closest match within `maxDistance`, ignoring exact matches. */
export function findClosestMatch(
  input: string,
  candidates: readonly string[],
  maxDistance = 2,
): string | null {
  const target = input.toLowerCase();
  let best: string | null = null;
  let bestDist = maxDistance + 1;

  for (const candidate of candidates) {
    if (candidate.toLowerCase() === target) continue;
    const dist = levenshteinDistance(target, candidate);
    if (dist > 0 && dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

function hasUnclosedSingleQuote(sql: string): boolean {
  let inQuote = false;
  for (let i = 0; i < sql.length; i++) {
    if (sql[i] === "'") {
      if (inQuote && sql[i + 1] === "'") {
        i++;
        continue;
      }
      inQuote = !inQuote;
    }
  }
  return inQuote;
}

function hasUnbalancedParentheses(sql: string): boolean {
  let depth = 0;
  let inSingle = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]!;
    if (ch === "'") {
      if (inSingle && sql[i + 1] === "'") {
        i++;
        continue;
      }
      inSingle = !inSingle;
      continue;
    }
    if (inSingle) continue;
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (depth < 0) return true;
  }
  return depth !== 0;
}

function pick<T extends string>(lang: SupportedLang, copy: Record<SupportedLang, T>): T {
  return copy[lang];
}

function damerauLevenshteinDistance(a: string, b: string): number {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  const m = left.length;
  const n = right.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        val = Math.min(val, dp[i - 2]![j - 2]! + cost);
      }
      dp[i]![j] = val;
    }
  }
  return dp[m]![n]!;
}

function findClosestKeyword(token: string): string | null {
  const upper = token.toUpperCase();
  if ((SQL_KEYWORDS as readonly string[]).includes(upper)) return null;
  const maxDist = upper.length <= 4 ? 1 : 2;
  let best: string | null = null;
  let bestDist = maxDist + 1;
  for (const kw of SQL_KEYWORDS) {
    const dist = damerauLevenshteinDistance(upper, kw);
    if (dist > 0 && dist < bestDist) {
      bestDist = dist;
      best = kw;
    }
  }
  return best;
}

function detectKeywordTypo(sql: string, rawError: string): { token: string; keyword: string } | null {
  const nearMatch = rawError.match(/near\s+"([^"]+)"/i);
  if (nearMatch?.[1]) {
    const token = nearMatch[1].trim();
    if (/^[A-Za-z]{3,}$/.test(token)) {
      const closest = findClosestKeyword(token);
      if (closest) return { token, keyword: closest };
    }
  }

  const firstWord = sql.trim().match(/^([A-Za-z]{3,})\b/)?.[1];
  if (firstWord) {
    const closest = findClosestKeyword(firstWord);
    if (closest) return { token: firstWord, keyword: closest };
  }

  return null;
}

function flattenColumns(ctx: SqlErrorContext): readonly string[] {
  if (!ctx.columnsByTable) return [];
  const all = new Set<string>();
  for (const cols of Object.values(ctx.columnsByTable)) {
    for (const col of cols) all.add(col);
  }
  return [...all];
}

/**
 * Translates a raw SQLite error string into a friendly, actionable trilingual explanation.
 */
export function translateSqlError(
  rawError: string,
  ctx: SqlErrorContext,
  lang: SupportedLang = "es",
): TranslatedSqlError {
  const lower = rawError.toLowerCase();
  const tables = ctx.existingTables ?? [];

  // 1. Unclosed single quotes
  if (lower.includes("unrecognized token") && hasUnclosedSingleQuote(ctx.sql)) {
    return {
      category: "unclosed_quote",
      rawError,
      message: pick(lang, {
        es: "Hay unas comillas simples (') sin cerrar en tu consulta.",
        en: "There is an unclosed single quote (') in your query.",
        fr: "Il manque une apostrophe fermante (') dans votre requête.",
      }),
      hint: pick(lang, {
        es: "Revisa que cada texto empiece y termine con comillas simples (ej. 'Zelda').",
        en: "Ensure every string literal starts and ends with matching single quotes (e.g. 'Zelda').",
        fr: "Vérifiez que chaque texte commence et se termine par des apostrophes (ex. 'Zelda').",
      }),
    };
  }

  // 2. Unbalanced parentheses
  if (lower.includes("syntax error") && hasUnbalancedParentheses(ctx.sql)) {
    return {
      category: "unbalanced_parens",
      rawError,
      message: pick(lang, {
        es: "Los paréntesis están desbalanceados en tu consulta.",
        en: "Your query has unbalanced parentheses.",
        fr: "Les parenthèses sont déséquilibrées dans votre requête.",
      }),
      hint: pick(lang, {
        es: "Comprueba que cada paréntesis de apertura '(' tenga su correspondiente cierre ')'.",
        en: "Make sure every opening '(' has a matching closing ')'.",
        fr: "Vérifiez que chaque parenthèse ouvrante '(' possède sa parenthèse fermante ')'.",
      }),
    };
  }

  // 3. No such table
  const missingTable = rawError.match(/no such table:\s*([\w.`"[\]]+)/i)?.[1];
  if (missingTable) {
    const cleanName = missingTable.replace(/[`"[\]]/g, "");
    const suggestion = findClosestMatch(cleanName, tables, 3);
    const listText = tables.length > 0 ? tables.join(", ") : "-";
    return {
      category: "no_such_table",
      rawError,
      suggestion: suggestion ?? undefined,
      message: pick(lang, {
        es: `La tabla "${cleanName}" no existe en esta base de datos.`,
        en: `Table "${cleanName}" does not exist in this database.`,
        fr: `La table « ${cleanName} » n'existe pas dans cette base de données.`,
      }),
      hint: suggestion
        ? pick(lang, {
            es: `¿Querías escribir "${suggestion}"? Tablas disponibles: ${listText}.`,
            en: `Did you mean "${suggestion}"? Available tables: ${listText}.`,
            fr: `Vouliez-vous écrire « ${suggestion} » ? Tables disponibles : ${listText}.`,
          })
        : pick(lang, {
            es: `Tablas disponibles actualmente: ${listText}.`,
            en: `Currently available tables: ${listText}.`,
            fr: `Tables actuellement disponibles : ${listText}.`,
          }),
    };
  }

  // 4. No such column
  const missingCol = rawError.match(/no such column:\s*([\w.`"[\]]+)/i)?.[1];
  if (missingCol) {
    const shortName = missingCol.includes(".")
      ? missingCol.split(".").pop()!.replace(/[`"[\]]/g, "")
      : missingCol.replace(/[`"[\]]/g, "");
    const allCols = flattenColumns(ctx);
    const suggestion = findClosestMatch(shortName, allCols, 3);
    const colsSummary = allCols.length > 0 ? allCols.join(", ") : "-";
    return {
      category: "no_such_column",
      rawError,
      suggestion: suggestion ?? undefined,
      message: pick(lang, {
        es: `La columna "${shortName}" no existe en la tabla consultada.`,
        en: `Column "${shortName}" does not exist in the queried table.`,
        fr: `La colonne « ${shortName} » n'existe pas dans la table interrogée.`,
      }),
      hint: suggestion
        ? pick(lang, {
            es: `¿Querías escribir "${suggestion}"? Columnas existentes: ${colsSummary}.`,
            en: `Did you mean "${suggestion}"? Available columns: ${colsSummary}.`,
            fr: `Vouliez-vous écrire « ${suggestion} » ? Colonnes existantes : ${colsSummary}.`,
          })
        : pick(lang, {
            es: `Revisa los nombres reales de columna (y recuerda usar comillas simples para textos). Disponibles: ${colsSummary}.`,
            en: `Check real column names (and use single quotes for text values). Available: ${colsSummary}.`,
            fr: `Vérifiez les noms exacts des colonnes (et utilisez des apostrophes pour les textes). Disponibles : ${colsSummary}.`,
          }),
    };
  }

  // 5. UNIQUE / PRIMARY KEY constraint
  const uniqueMatch = rawError.match(/UNIQUE constraint failed:\s*([^\n]+)/i);
  if (uniqueMatch?.[1]) {
    const target = uniqueMatch[1].trim();
    return {
      category: "unique_constraint",
      rawError,
      message: pick(lang, {
        es: `Valor duplicado en "${target}" (restricción UNIQUE / PRIMARY KEY).`,
        en: `Duplicate value in "${target}" (UNIQUE / PRIMARY KEY constraint).`,
        fr: `Valeur dupliquée dans « ${target} » (contrainte UNIQUE / PRIMARY KEY).`,
      }),
      hint: pick(lang, {
        es: "Cada fila necesita un valor distinto en esa columna. Cambia el dato o revisa si ya estaba insertado.",
        en: "Each row requires a distinct value for that column. Change the value or check existing rows.",
        fr: "Chaque ligne doit avoir une valeur unique dans cette colonne. Modifiez-la ou vérifiez les lignes existantes.",
      }),
    };
  }

  // 6. NOT NULL constraint
  const notNullMatch = rawError.match(/NOT NULL constraint failed:\s*([^\n]+)/i);
  if (notNullMatch?.[1]) {
    const target = notNullMatch[1].trim();
    return {
      category: "not_null_constraint",
      rawError,
      message: pick(lang, {
        es: `Falta un valor obligatorio en "${target}" (restricción NOT NULL).`,
        en: `Missing required value for "${target}" (NOT NULL constraint).`,
        fr: `Valeur obligatoire manquante pour « ${target} » (contrainte NOT NULL).`,
      }),
      hint: pick(lang, {
        es: "Incluye esa columna en tu INSERT/UPDATE con un valor válido (no vacío/NULL).",
        en: "Provide a non-NULL value for that column in your INSERT or UPDATE statement.",
        fr: "Renseignez une valeur non-NULL pour cette colonne dans votre INSERT ou UPDATE.",
      }),
    };
  }

  // 7. CHECK constraint
  const checkMatch = rawError.match(/CHECK constraint failed:\s*([^\n]+)/i);
  if (checkMatch?.[1]) {
    const rule = checkMatch[1].trim();
    return {
      category: "check_constraint",
      rawError,
      message: pick(lang, {
        es: `El dato incumple la regla de validación CHECK (${rule}).`,
        en: `The value violates CHECK constraint (${rule}).`,
        fr: `La donnée enfreint la contrainte CHECK (${rule}).`,
      }),
      hint: pick(lang, {
        es: "SQLite ha protegido la tabla (Regla 10 de Codd). Ajusta el valor para cumplir la condición.",
        en: "SQLite protected the table (Codd's Rule 10). Adjust the value to satisfy the condition.",
        fr: "SQLite a protégé la table (Règle 10 de Codd). Ajustez la valeur pour respecter la condition.",
      }),
    };
  }

  // 8. FOREIGN KEY constraint
  if (lower.includes("foreign key constraint failed")) {
    return {
      category: "foreign_key_constraint",
      rawError,
      message: pick(lang, {
        es: "Error de integridad referencial: la clave foránea (FOREIGN KEY) no coincide con ninguna fila padre.",
        en: "Referential integrity error: the FOREIGN KEY does not match any existing parent row.",
        fr: "Erreur d'intégrité référentielle : la clé étrangère (FOREIGN KEY) ne correspond à aucune ligne parente.",
      }),
      hint: pick(lang, {
        es: "Reglas 10 y 12 de Codd: inserta primero el registro padre o borra antes las filas hijas relacionadas.",
        en: "Codd's Rules 10 & 12: insert the parent record first or remove dependent child rows before deleting.",
        fr: "Règles 10 et 12 de Codd : insérez d'abord le parent ou supprimez les lignes enfants liées.",
      }),
    };
  }

  // 9. STRICT table datatype mismatch
  if (lower.includes("cannot store") && lower.includes("value in") && lower.includes("column")) {
    return {
      category: "strict_type_mismatch",
      rawError,
      message: pick(lang, {
        es: `Tipo de dato incompatible en una tabla STRICT (${rawError}).`,
        en: `Incompatible data type in a STRICT table (${rawError}).`,
        fr: `Type de donnée incompatible dans une table STRICT (${rawError}).`,
      }),
      hint: pick(lang, {
        es: "Envía un valor del tipo declarado en CREATE TABLE (sin comillas para números).",
        en: "Pass a value matching the declared column type (omit quotes for numbers).",
        fr: "Fournissez une valeur correspondant au type déclaré (sans apostrophes pour les nombres).",
      }),
    };
  }

  // 10. Misuse of aggregate (typically WHERE COUNT(*) instead of HAVING)
  if (lower.includes("misuse of aggregate")) {
    return {
      category: "aggregate_misuse",
      rawError,
      message: pick(lang, {
        es: "No puedes usar funciones agregadas (COUNT, SUM, AVG...) dentro de WHERE.",
        en: "Aggregate functions (COUNT, SUM, AVG...) cannot be used inside WHERE.",
        fr: "Les fonctions d'agrégation (COUNT, SUM, AVG...) ne peuvent pas être utilisées dans WHERE.",
      }),
      hint: pick(lang, {
        es: "WHERE filtra filas antes de agrupar; usa HAVING después de GROUP BY para filtrar grupos.",
        en: "WHERE filters rows before grouping; use HAVING after GROUP BY to filter aggregated groups.",
        fr: "WHERE filtre les lignes avant regroupement ; utilisez HAVING après GROUP BY pour filtrer les groupes.",
      }),
    };
  }

  // 11. Table already exists
  const existsMatch = rawError.match(/table\s+([\w`"[\]]+)\s+already exists/i)?.[1];
  if (existsMatch) {
    return {
      category: "table_exists",
      rawError,
      message: pick(lang, {
        es: `La tabla "${existsMatch}" ya existe.`,
        en: `Table "${existsMatch}" already exists.`,
        fr: `La table « ${existsMatch} » existe déjà.`,
      }),
      hint: pick(lang, {
        es: "No hace falta volver a crearla; puedes consultarla o usar CREATE TABLE IF NOT EXISTS.",
        en: "No need to recreate it; query it directly or use CREATE TABLE IF NOT EXISTS.",
        fr: "Inutile de la recréer ; interrogez-la directement ou utilisez CREATE TABLE IF NOT EXISTS.",
      }),
    };
  }

  // 12. Transaction state errors
  if (lower.includes("cannot start a transaction within a transaction")) {
    return {
      category: "tx_nested",
      rawError,
      message: pick(lang, {
        es: "Ya hay una transacción abierta; no puedes abrir otra con BEGIN.",
        en: "A transaction is already active; you cannot start a nested BEGIN.",
        fr: "Une transaction est déjà ouverte ; impossible de lancer un nouveau BEGIN.",
      }),
      hint: pick(lang, {
        es: "Cierra primero la actual con COMMIT o ROLLBACK, o usa SAVEPOINT para puntos intermedios.",
        en: "Finish the current one with COMMIT or ROLLBACK, or use SAVEPOINT for checkpoints.",
        fr: "Terminez d'abord la transaction avec COMMIT ou ROLLBACK, ou utilisez SAVEPOINT.",
      }),
    };
  }
  if (
    lower.includes("cannot commit - no transaction is active") ||
    lower.includes("cannot rollback - no transaction is active")
  ) {
    return {
      category: "tx_inactive",
      rawError,
      message: pick(lang, {
        es: "No hay ninguna transacción abierta que confirmar o deshacer.",
        en: "There is no active transaction to commit or roll back.",
        fr: "Aucune transaction active à valider ou annuler.",
      }),
      hint: pick(lang, {
        es: "Abre primero una transacción con BEGIN; antes de usar COMMIT o ROLLBACK.",
        en: "Start a transaction with BEGIN; before running COMMIT or ROLLBACK.",
        fr: "Démarrez d'abord une transaction avec BEGIN; avant d'exécuter COMMIT ou ROLLBACK.",
      }),
    };
  }
  const spMatch = rawError.match(/no such savepoint:\s*([\w`"[\]]+)/i)?.[1];
  if (spMatch) {
    return {
      category: "no_such_savepoint",
      rawError,
      message: pick(lang, {
        es: `El punto de guardado "${spMatch}" no existe en la transacción actual.`,
        en: `Savepoint "${spMatch}" does not exist in the current transaction.`,
        fr: `Le point de sauvegarde « ${spMatch} » n'existe pas dans la transaction active.`,
      }),
      hint: pick(lang, {
        es: "Revisa el nombre exacto que usaste en SAVEPOINT nombre;.",
        en: "Check the exact name you declared in SAVEPOINT name;.",
        fr: "Vérifiez le nom exact défini dans SAVEPOINT nom;.",
      }),
    };
  }

  // 13. Keyword typo via Levenshtein
  const typo = detectKeywordTypo(ctx.sql, rawError);
  if (typo) {
    return {
      category: "keyword_typo",
      rawError,
      suggestion: typo.keyword,
      message: pick(lang, {
        es: `Parece haber una errata en "${typo.token}". ¿Querías escribir "${typo.keyword}"?`,
        en: `Possible typo near "${typo.token}". Did you mean "${typo.keyword}"?`,
        fr: `Faute de frappe probable près de « ${typo.token} ». Vouliez-vous écrire « ${typo.keyword} » ?`,
      }),
      hint: pick(lang, {
        es: `Corrige "${typo.token}" por "${typo.keyword}" y vuelve a ejecutar la consulta.`,
        en: `Replace "${typo.token}" with "${typo.keyword}" and run the query again.`,
        fr: `Remplacez « ${typo.token} » par « ${typo.keyword} » et relancez la requête.`,
      }),
    };
  }

  // 14. Generic syntax error
  if (lower.includes("syntax error")) {
    return {
      category: "syntax_error",
      rawError,
      message: pick(lang, {
        es: `Error de sintaxis SQL (${rawError}).`,
        en: `SQL syntax error (${rawError}).`,
        fr: `Erreur de syntaxe SQL (${rawError}).`,
      }),
      hint: pick(lang, {
        es: "Comprueba el orden de cláusulas, comas sobrantes o palabras clave faltantes.",
        en: "Check clause order, trailing commas, or missing keywords.",
        fr: "Vérifiez l'ordre des clauses, les virgules en trop ou les mots-clés manquants.",
      }),
    };
  }

  return {
    category: "generic",
    rawError,
    message: pick(lang, {
      es: `SQLite devolvió un error: ${rawError}`,
      en: `SQLite reported an error: ${rawError}`,
      fr: `SQLite a renvoyé une erreur : ${rawError}`,
    }),
    hint: pick(lang, {
      es: "Revisa la sentencia y vuelve a intentarlo; los errores de prueba no restan estrellas.",
      en: "Review the statement and retry; syntax experiments never cost stars.",
      fr: "Vérifiez la requête et réessayez ; les essais de syntaxe ne retirent aucune étoile.",
    }),
  };
}
