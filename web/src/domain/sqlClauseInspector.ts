/**
 * Pure SQL lexical sanitizer, statement splitter, and pedagogical clause inspector.
 *
 * Strips SQL comments and single-quoted string literals before keyword matching so
 * text values (e.g. `'UPDATE without WHERE'`) never trigger false positives.
 */

export type SqlCommandType =
  | "SELECT"
  | "INSERT"
  | "UPDATE"
  | "DELETE"
  | "CREATE"
  | "ALTER"
  | "DROP"
  | "BEGIN"
  | "COMMIT"
  | "ROLLBACK"
  | "SAVEPOINT"
  | "RELEASE"
  | "PRAGMA"
  | "OTHER";

export type AggregateFunctionName = "COUNT" | "SUM" | "AVG" | "MIN" | "MAX";

export interface SqlClauseAnalysis {
  readonly normalizedSql: string;
  readonly commandType: SqlCommandType;
  readonly targetTable: string | null;
  readonly hasWhere: boolean;
  readonly isWriteWithoutWhere: boolean;
  readonly isMultiRowInsert: boolean;
  readonly hasSelectStar: boolean;
  readonly hasDistinct: boolean;
  readonly hasAnd: boolean;
  readonly hasOr: boolean;
  readonly hasLike: boolean;
  readonly hasBetween: boolean;
  readonly hasIn: boolean;
  readonly hasOrderBy: boolean;
  readonly hasOrderDesc: boolean;
  readonly hasLimit: boolean;
  readonly hasGroupBy: boolean;
  readonly hasHaving: boolean;
  readonly hasAliasAs: boolean;
  readonly hasInnerJoin: boolean;
  readonly hasLeftJoin: boolean;
  readonly hasJoin: boolean;
  readonly joinCount: number;
  readonly hasIsNull: boolean;
  readonly hasIsNotNull: boolean;
  readonly aggregateFunctions: readonly AggregateFunctionName[];
  readonly hasCountStar: boolean;
  readonly hasCountColumn: boolean;
  readonly hasSum: boolean;
  readonly hasAvg: boolean;
  readonly hasMin: boolean;
  readonly hasMax: boolean;
  readonly hasRound: boolean;
  readonly updateSetColumnCount: number;
  readonly hasArithmeticInSet: boolean;
  readonly isBeginTransaction: boolean;
  readonly isCommitTransaction: boolean;
  readonly isFullRollback: boolean;
  readonly isRollbackToSavepoint: boolean;
  readonly savepointName: string | null;
}

/**
 * Replaces SQL comments (`-- ...` and `/* ... *\/`) with spaces and replaces
 * single-quoted string literals (preserving escaped `''` pairs) with `''`.
 */
export function stripSqlCommentsAndStrings(sql: string): string {
  let out = "";
  let i = 0;
  const n = sql.length;

  while (i < n) {
    const ch = sql[i]!;
    const next = i + 1 < n ? sql[i + 1] : "";

    // Line comment: -- until newline
    if (ch === "-" && next === "-") {
      out += " ";
      i += 2;
      while (i < n && sql[i] !== "\n") {
        i++;
      }
      continue;
    }

    // Block comment: /* ... */
    if (ch === "/" && next === "*") {
      out += " ";
      i += 2;
      while (i < n) {
        if (sql[i] === "*" && sql[i + 1] === "/") {
          i += 2;
          break;
        }
        i++;
      }
      continue;
    }

    // Single-quoted string literal (handle doubled '' escapes)
    if (ch === "'") {
      out += "''";
      i++;
      while (i < n) {
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Splits a multi-statement SQL string on semicolons outside quotes and comments.
 */
export function splitSqlStatements(sql: string): readonly string[] {
  const statements: string[] = [];
  let start = 0;
  let i = 0;
  const n = sql.length;

  while (i < n) {
    const ch = sql[i]!;
    const next = i + 1 < n ? sql[i + 1] : "";

    if (ch === "-" && next === "-") {
      i += 2;
      while (i < n && sql[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < n) {
        if (sql[i] === "*" && sql[i + 1] === "/") {
          i += 2;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      while (i < n) {
        if (sql[i] === quote) {
          if (sql[i + 1] === quote) {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === ";") {
      const piece = sql.slice(start, i).trim();
      if (piece && stripSqlCommentsAndStrings(piece).trim().length > 0) {
        statements.push(piece);
      }
      start = i + 1;
    }
    i++;
  }

  const tail = sql.slice(start).trim();
  if (tail && stripSqlCommentsAndStrings(tail).trim().length > 0) {
    statements.push(tail);
  }

  return statements;
}

function unquoteIdentifier(raw: string): string {
  return raw.replace(/^[`"[]|[`"\]]$/g, "").trim();
}

function extractCommandType(upper: string): SqlCommandType {
  if (/^WITH\b/.test(upper) || /^SELECT\b/.test(upper)) return "SELECT";
  if (/^INSERT\b/.test(upper) || /^REPLACE\b/.test(upper)) return "INSERT";
  if (/^UPDATE\b/.test(upper)) return "UPDATE";
  if (/^DELETE\b/.test(upper)) return "DELETE";
  if (/^CREATE\b/.test(upper)) return "CREATE";
  if (/^ALTER\b/.test(upper)) return "ALTER";
  if (/^DROP\b/.test(upper)) return "DROP";
  if (/^BEGIN\b/.test(upper)) return "BEGIN";
  if (/^COMMIT\b/.test(upper) || /^END\b/.test(upper)) return "COMMIT";
  if (/^ROLLBACK\b/.test(upper)) return "ROLLBACK";
  if (/^SAVEPOINT\b/.test(upper)) return "SAVEPOINT";
  if (/^RELEASE\b/.test(upper)) return "RELEASE";
  if (/^PRAGMA\b/.test(upper)) return "PRAGMA";
  return "OTHER";
}

function extractTargetTable(cleaned: string, commandType: SqlCommandType): string | null {
  let match: RegExpMatchArray | null = null;
  if (commandType === "CREATE") {
    match = cleaned.match(
      /^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"[\]\w.]+)/i,
    );
  } else if (commandType === "INSERT") {
    match = cleaned.match(
      /^(?:INSERT(?:\s+OR\s+\w+)?|REPLACE)\s+INTO\s+([`"[\]\w.]+)/i,
    );
  } else if (commandType === "UPDATE") {
    match = cleaned.match(/^UPDATE(?:\s+OR\s+\w+)?\s+([`"[\]\w.]+)/i);
  } else if (commandType === "DELETE") {
    match = cleaned.match(/^DELETE\s+FROM\s+([`"[\]\w.]+)/i);
  } else if (commandType === "SELECT") {
    match = cleaned.match(/\bFROM\s+([`"[\]\w.]+)/i);
  } else if (commandType === "ALTER") {
    match = cleaned.match(/^ALTER\s+TABLE\s+([`"[\]\w.]+)/i);
  } else if (commandType === "DROP") {
    match = cleaned.match(/^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([`"[\]\w.]+)/i);
  }

  if (!match?.[1]) return null;
  const raw = match[1].includes(".") ? match[1].split(".").pop()! : match[1];
  return unquoteIdentifier(raw) || null;
}

function countInsertValueTuples(cleaned: string): number {
  const valuesMatch = cleaned.match(/\bVALUES\s*\(/i);
  if (!valuesMatch || valuesMatch.index === undefined) return 0;

  let i = valuesMatch.index + valuesMatch[0].length - 1;
  let depth = 0;
  let tupleCount = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i]!;
    if (ch === "(") {
      if (depth === 0) tupleCount++;
      depth++;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
    } else if (depth === 0 && !/[\s,]/.test(ch)) {
      // Reached a trailing clause (e.g. RETURNING / ON CONFLICT)
      break;
    }
    i++;
  }
  return tupleCount;
}

function analyzeUpdateSet(cleaned: string): { count: number; hasArithmetic: boolean } {
  const setMatch = cleaned.match(/\bSET\s+([\s\S]*?)(?:\bWHERE\b|\bORDER\b|\bLIMIT\b|\bRETURNING\b|$)/i);
  if (!setMatch?.[1]) return { count: 0, hasArithmetic: false };

  const setClause = setMatch[1].trim();
  let depth = 0;
  let assignments = 0;
  for (let i = 0; i < setClause.length; i++) {
    const ch = setClause[i]!;
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) assignments++;
  }
  const hasArithmetic = /=\s*[^,]*[+\-*/]/.test(setClause);
  return { count: setClause.length > 0 ? assignments + 1 : 0, hasArithmetic };
}

function extractSavepointName(cleaned: string, commandType: SqlCommandType): string | null {
  if (commandType === "SAVEPOINT") {
    const m = cleaned.match(/^SAVEPOINT\s+([`"[\]\w]+)/i);
    return m?.[1] ? unquoteIdentifier(m[1]) : null;
  }
  if (commandType === "RELEASE") {
    const m = cleaned.match(/^RELEASE\s+(?:SAVEPOINT\s+)?([`"[\]\w]+)/i);
    return m?.[1] ? unquoteIdentifier(m[1]) : null;
  }
  if (commandType === "ROLLBACK") {
    const m = cleaned.match(/^ROLLBACK(?:\s+TRANSACTION)?\s+TO\s+(?:SAVEPOINT\s+)?([`"[\]\w]+)/i);
    return m?.[1] ? unquoteIdentifier(m[1]) : null;
  }
  return null;
}

/**
 * Inspects a single SQL statement for pedagogical clauses, safety flags,
 * aggregates, joins, and transaction directives.
 */
export function inspectSqlStatement(sql: string): SqlClauseAnalysis {
  const cleaned = stripSqlCommentsAndStrings(sql).replace(/\s+/g, " ").trim();
  const upper = cleaned.toUpperCase();
  const commandType = extractCommandType(upper);
  const targetTable = extractTargetTable(cleaned, commandType);

  const hasWhere = /\bWHERE\b/.test(upper);
  const isWriteWithoutWhere = (commandType === "UPDATE" || commandType === "DELETE") && !hasWhere;
  const isMultiRowInsert = commandType === "INSERT" && countInsertValueTuples(cleaned) >= 2;

  const hasSelectStar = /\bSELECT\s+(?:DISTINCT\s+)?(?:\w+\.)?\*/.test(upper);
  const hasDistinct = /\bSELECT\s+DISTINCT\b/.test(upper);
  const hasAnd = /\bAND\b/.test(upper);
  const hasOr = /\bOR\b/.test(upper);
  const hasLike = /\bLIKE\b/.test(upper);
  const hasBetween = /\bBETWEEN\b/.test(upper);
  const hasIn = /\bIN\s*\(/.test(upper);
  const hasOrderBy = /\bORDER\s+BY\b/.test(upper);
  const hasOrderDesc = /\bORDER\s+BY\b[\s\S]*\bDESC\b/.test(upper);
  const hasLimit = /\bLIMIT\b/.test(upper);
  const hasGroupBy = /\bGROUP\s+BY\b/.test(upper);
  const hasHaving = /\bHAVING\b/.test(upper);
  const hasAliasAs = /\bAS\s+[`"[\]\w]+/.test(upper);

  const hasLeftJoin = /\bLEFT\s+(?:OUTER\s+)?JOIN\b/.test(upper);
  const hasInnerJoin = /\bINNER\s+JOIN\b/.test(upper) || (/\bJOIN\b/.test(upper) && !hasLeftJoin && !/\bCROSS\s+JOIN\b/.test(upper));
  const joinMatches = upper.match(/\bJOIN\b/g);
  const joinCount = joinMatches ? joinMatches.length : 0;
  const hasJoin = joinCount > 0;

  const hasIsNotNull = /\bIS\s+NOT\s+NULL\b/.test(upper);
  const hasIsNull = /\bIS\s+NULL\b/.test(upper);

  const hasCountStar = /\bCOUNT\s*\(\s*\*\s*\)/.test(upper);
  const hasCountColumn = /\bCOUNT\s*\(\s*(?!\*\s*\))(?:DISTINCT\s+)?[^)]+\)/.test(upper);
  const hasSum = /\bSUM\s*\(/.test(upper);
  const hasAvg = /\bAVG\s*\(/.test(upper);
  const hasMin = /\bMIN\s*\(/.test(upper);
  const hasMax = /\bMAX\s*\(/.test(upper);
  const hasRound = /\bROUND\s*\(/.test(upper);

  const aggregateFunctions: AggregateFunctionName[] = [];
  if (hasCountStar || hasCountColumn) aggregateFunctions.push("COUNT");
  if (hasSum) aggregateFunctions.push("SUM");
  if (hasAvg) aggregateFunctions.push("AVG");
  if (hasMin) aggregateFunctions.push("MIN");
  if (hasMax) aggregateFunctions.push("MAX");

  const updateInfo = commandType === "UPDATE" ? analyzeUpdateSet(cleaned) : { count: 0, hasArithmetic: false };
  const savepointName = extractSavepointName(cleaned, commandType);

  const isBeginTransaction = commandType === "BEGIN";
  const isCommitTransaction = commandType === "COMMIT";
  const isRollbackToSavepoint = commandType === "ROLLBACK" && savepointName !== null;
  const isFullRollback = commandType === "ROLLBACK" && !isRollbackToSavepoint;

  return {
    normalizedSql: cleaned,
    commandType,
    targetTable,
    hasWhere,
    isWriteWithoutWhere,
    isMultiRowInsert,
    hasSelectStar,
    hasDistinct,
    hasAnd,
    hasOr,
    hasLike,
    hasBetween,
    hasIn,
    hasOrderBy,
    hasOrderDesc,
    hasLimit,
    hasGroupBy,
    hasHaving,
    hasAliasAs,
    hasInnerJoin,
    hasLeftJoin,
    hasJoin,
    joinCount,
    hasIsNull,
    hasIsNotNull,
    aggregateFunctions,
    hasCountStar,
    hasCountColumn,
    hasSum,
    hasAvg,
    hasMin,
    hasMax,
    hasRound,
    updateSetColumnCount: updateInfo.count,
    hasArithmeticInSet: updateInfo.hasArithmetic,
    isBeginTransaction,
    isCommitTransaction,
    isFullRollback,
    isRollbackToSavepoint,
    savepointName,
  };
}
