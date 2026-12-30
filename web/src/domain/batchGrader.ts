/**
 * Pure batch grading and forensic analysis engine for Aprende Bases de Datos.
 *
 * Inspects student `.zip` archives using `inspectSaveZipForGrading`, computes
 * world stars, challenge milestones, weighted 0–10 grades, local integrity &
 * plausibility warnings (5 checks), and cross-student copy alerts (3 checks).
 */

import {
  LEVELS,
  WORLDS,
  getLevelsForWorld,
  getMaxStarsForWorlds,
  getSelectedLevels,
  normalizeSelectedWorlds,
} from "../../../shared/curriculumManifest";
import {
  allWarnings,
  formatDuration,
  type BatchSummary,
  type ChallengeMilestoneProgress,
  type FilterCounts,
  type GradedSubmission,
  type GradedSubmissionError,
  type GradedSubmissionOk,
  type SqliteSnapshotInspector,
  type SubmissionWarning,
  type WorldStarsSummary,
} from "./batchTypes";
import { computeStarsRuleOfThreeGrade } from "./starsEvaluator";
import { extractSignatureTokens } from "./studentIdentity";
import type { StudentProfile } from "./types";
import { SaveZipError, inspectSaveZipForGrading } from "./zipArchiveCodec";

export { buildBatchCsv, buildBatchTsv, sanitizeSpreadsheetCell } from "./batchExporter";
export {
  allWarnings,
  formatDuration,
  type BatchExportLabels,
  type BatchSummary,
  type ChallengeMilestoneProgress,
  type FilterCounts,
  type GradedSubmission,
  type GradedSubmissionBase,
  type GradedSubmissionError,
  type GradedSubmissionOk,
  type SqliteSnapshotInspector,
  type SubmissionErrorCode,
  type SubmissionWarning,
  type SubmissionWarningCode,
  type TeacherLabelEntry,
  type TeacherLabelMap,
  type VerifiedSqliteSnapshot,
  type WorldStarsSummary,
} from "./batchTypes";
export {
  MAX_LABELS_JSON_BYTES,
  TeacherLabelsError,
  exportTeacherLabelsJson,
  parseTeacherLabelsJson,
  type TeacherLabelsErrorCode,
} from "./teacherLabelsCodec";

const CHALLENGE_IDS = ["N15", "N19", "N23", "N28"] as const;
const CREATIVE_LEVEL_IDS = new Set<string>(["N09", "N15", "N28"]);
const SQLITE_HEADER = "SQLite format 3\0";
const encoder = new TextEncoder();

function hasSqliteMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 100) return false;
  for (let i = 0; i < SQLITE_HEADER.length; i++) {
    if (bytes[i] !== SQLITE_HEADER.charCodeAt(i)) return false;
  }
  return true;
}

export interface GradeSubmissionOptions {
  readonly inspectSnapshot?: SqliteSnapshotInspector;
}

async function sha256HexString(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256HexBytes(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function normalizeTokenText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function defaultLabelFromFilename(fileName: string): string {
  return fileName.replace(/\.zip$/i, "").replace(/[_-]+/g, " ").trim() || fileName;
}

function defaultLabelFromStudent(student: StudentProfile, fileName: string): string {
  const last = student.lastName.trim();
  const first = student.firstName.trim();
  if (last && first) return `${last}, ${first}`;
  return first || last || defaultLabelFromFilename(fileName);
}

function computeDurationSeconds(startedIso: string, savedIso: string): number | null {
  const startMs = Date.parse(startedIso);
  const endMs = Date.parse(savedIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return null;
  }
  return Math.round((endMs - startMs) / 1000);
}

function parseSqlStatementsFromLog(sqlLogText: string): string[] {
  const out: string[] = [];
  for (const rawLine of sqlLogText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const sepIdx = line.lastIndexOf(" | ");
    const sqlPart = sepIdx >= 0 ? line.slice(sepIdx + 3) : line;
    const normalized = sqlPart.trim().toLowerCase().replace(/\s+/g, " ");
    if (normalized) out.push(normalized);
  }
  return out;
}

/**
 * Constructs a preflight error record for an oversized `.zip` before reading its bytes.
 */
export function createOversizedSubmissionError(
  fileName: string,
  fileSizeBytes: number,
  maxBytes: number,
  loadedAtOrder = 0,
  customMessage?: string,
): GradedSubmissionError {
  const id = `${loadedAtOrder}-${Math.random().toString(36).slice(2, 10)}`;
  const maxMb = Math.round(maxBytes / (1024 * 1024));
  const actualMb = (fileSizeBytes / (1024 * 1024)).toFixed(1);
  return {
    status: "error",
    id,
    fileName,
    fileSizeBytes,
    zipSha256: `oversized-${loadedAtOrder}-${fileSizeBytes}`,
    teacherLabel: defaultLabelFromFilename(fileName),
    teacherNotes: "",
    loadedAtOrder,
    errorMessage:
      customMessage ??
      `Archive exceeds safe limit of ${maxMb} MiB (${actualMb} MiB) and was not loaded into memory.`,
    errorCode: "zip_err_too_large_preflight",
    errorVars: { maxMb, actualMb },
    localWarnings: [],
    batchWarnings: [],
  };
}

/**
 * Inspects and grades a single student `.zip` submission without throwing on
 * malformed or tampered archives.
 */
export async function gradeSubmissionZip(
  fileName: string,
  zipBytes: Uint8Array,
  loadedAtOrder = 0,
  options?: GradeSubmissionOptions,
): Promise<GradedSubmission> {
  const id = `${loadedAtOrder}-${Math.random().toString(36).slice(2, 10)}`;
  try {
    const inspected = await inspectSaveZipForGrading(zipBytes);
    const { state, sqlLogText } = inspected;

    const selectedWorlds = normalizeSelectedWorlds(state.selectedWorlds);
    const selectedWorldSet = new Set(selectedWorlds);
    const selectedLevels = getSelectedLevels(selectedWorlds);
    const maxStars = getMaxStarsForWorlds(selectedWorlds);

    const starsByWorld: WorldStarsSummary[] = WORLDS.map((world) => {
      const earned = getLevelsForWorld(world.id).reduce(
        (sum, meta) => sum + (state.levels[meta.id]?.bestStars ?? 0),
        0,
      );
      return { worldId: world.id, earned, max: world.maxStars };
    });
    const totalStars = starsByWorld
      .filter((entry) => selectedWorldSet.has(entry.worldId))
      .reduce((sum, entry) => sum + entry.earned, 0);
    const clearedLevelsCount = selectedLevels.filter(
      (meta) => (state.levels[meta.id]?.bestStars ?? 0) >= 1,
    ).length;
    const clearedSqlLevelsCount = selectedLevels.filter(
      (meta) => meta.kind !== "concept" && (state.levels[meta.id]?.bestStars ?? 0) >= 1,
    ).length;

    const challenges: ChallengeMilestoneProgress[] = CHALLENGE_IDS.map((chId) => {
      const meta = LEVELS.find((l) => l.id === chId)!;
      const attempts = state.levels[chId]?.attempts ?? [];
      let bestDone = 0;
      for (const att of attempts) {
        const count = Object.values(att.milestonesState).filter(Boolean).length;
        if (count > bestDone) bestDone = count;
      }
      return {
        levelId: chId,
        done: Math.min(meta.milestoneCount, bestDone),
        total: meta.milestoneCount,
      };
    });
    const selectedChallenges = challenges.filter((ch) => {
      const meta = LEVELS.find((l) => l.id === ch.levelId)!;
      return selectedWorldSet.has(meta.worldId);
    });
    const totalChallengeMilestones = selectedChallenges.reduce((sum, ch) => sum + ch.done, 0);
    const maxChallengeMilestones = selectedChallenges.reduce((sum, ch) => sum + ch.total, 0);
    const percent = maxStars > 0 ? Math.round((totalStars / maxStars) * 100) : 0;
    const scoreOutOf10 = computeStarsRuleOfThreeGrade(totalStars, maxStars);

    let totalAttempts = 0;
    let attemptSqlCount = 0;
    let entryExtPasteChars = 0;
    let totalSqlStringChars = 0;
    const normalizedSqlSeq: string[] = [];
    const creativeSamples: string[] = [];
    const fallbackSamples: string[] = [];
    const challengeSamples: string[] = [];
    let maxConceptAttempts = 0;
    let worstConceptLevelId = "";
    let m1Stars = 0;
    let m1DurationSeconds = 0;
    let sqlErrorCount = 0;
    let sqlHintsTotal = 0;
    let sqlExtraAttempts = 0;

    for (const meta of LEVELS) {
      const lvl = state.levels[meta.id];
      if (!lvl) continue;
      totalAttempts += lvl.attempts.length;

      if (meta.kind === "concept") {
        m1Stars += lvl.bestStars;
        if (lvl.attempts.length > maxConceptAttempts) {
          maxConceptAttempts = lvl.attempts.length;
          worstConceptLevelId = meta.id;
        }
        for (const att of lvl.attempts) {
          m1DurationSeconds += Math.max(0, att.durationSeconds || 0);
        }
      } else if (lvl.bestStars >= 1 && lvl.attempts.length > 1) {
        sqlExtraAttempts++;
      }

      for (const att of lvl.attempts) {
        if (meta.kind !== "concept") {
          sqlHintsTotal += Math.max(0, att.hintsUsed || 0);
        }
        attemptSqlCount += att.sqlEntries.length;
        for (const sqlEntry of att.sqlEntries) {
          if (meta.kind !== "concept" && !sqlEntry.ok) {
            sqlErrorCount++;
          }
          const norm = sqlEntry.sql.trim().toLowerCase().replace(/\s+/g, " ");
          if (norm) normalizedSqlSeq.push(norm);
          totalSqlStringChars += sqlEntry.sql.length;
          if (sqlEntry.pasteMeta?.isExternal) {
            entryExtPasteChars += sqlEntry.pasteMeta.pastedChars;
          }
        }
        if (att.customDataSample && att.customDataSample.length > 0) {
          for (const sample of att.customDataSample) {
            const normSample = normalizeTokenText(sample);
            if (!normSample) continue;
            fallbackSamples.push(normSample);
            if (CREATIVE_LEVEL_IDS.has(meta.id)) {
              creativeSamples.push(normSample);
            }
            if ((CHALLENGE_IDS as readonly string[]).includes(meta.id)) {
              challengeSamples.push(normSample);
            }
          }
        }
      }
    }

    const logSqlSeq = parseSqlStatementsFromLog(sqlLogText);
    const totalSqlCommands = Math.max(
      state.telemetry.totalSqlCommands,
      attemptSqlCount,
      logSqlSeq.length,
    );

    const externalPasteChars = Math.max(state.telemetry.externalPasteChars, entryExtPasteChars);
    const typedChars = state.telemetry.totalTypedSqlChars;
    const denominator =
      externalPasteChars + typedChars > 0 ? externalPasteChars + typedChars : totalSqlStringChars;
    const externalPasteRatioPct =
      denominator > 0 ? Math.min(100, Math.round((externalPasteChars / denominator) * 100)) : 0;

    const effectiveSqlSeq = normalizedSqlSeq.length > 0 ? normalizedSqlSeq : logSqlSeq;
    const sqlHistoryHash =
      effectiveSqlSeq.length >= 4 ? await sha256HexString(effectiveSqlSeq.join("\n")) : null;

    const dataSamplePool = creativeSamples.length > 0 ? creativeSamples : fallbackSamples;
    const uniqueSortedSamples = [...new Set(dataSamplePool)].sort();
    const customDataHash =
      uniqueSortedSamples.length >= 3
        ? await sha256HexString(uniqueSortedSamples.join("\n"))
        : null;

    const durationSeconds = computeDurationSeconds(state.sessionStartedAtIso, state.savedAtIso);
    const localWarnings: SubmissionWarning[] = [];

    if (!inspected.integrityValid) {
      localWarnings.push({
        code: "integrity_mismatch",
        severity: "error",
        message: "Internal SHA-256 hash mismatch: archive was modified after saving.",
      });
    }

    // Real SQLite snapshot verification (magic header always, WASM table inspection when injected).
    const snapshotEntries = Object.entries(inspected.snapshotsByName);
    const verifiedChallengeSnapshotSamples: string[] = [];
    const snapshotIssues: string[] = [];

    for (const [snapName, snapBytes] of snapshotEntries) {
      if (!hasSqliteMagicHeader(snapBytes)) {
        snapshotIssues.push(`${snapName}: invalid SQLite`);
        continue;
      }
      if (options?.inspectSnapshot) {
        const report = await options.inspectSnapshot(snapBytes, snapName);
        if (!report.validSqlite) {
          snapshotIssues.push(`${snapName}: invalid SQLite`);
          continue;
        }
        if (report.tables.length === 0) {
          snapshotIssues.push(`${snapName}: 0 tables`);
          continue;
        }
        if (/^(N15|N19|N23|N28)/i.test(snapName)) {
          for (const s of report.stringSamples) {
            const norm = normalizeTokenText(s);
            if (norm) verifiedChallengeSnapshotSamples.push(norm);
          }
        }
      }
    }

    if (clearedSqlLevelsCount >= 4 && snapshotEntries.length === 0) {
      snapshotIssues.push("missing .sqlite snapshots");
    }

    if (snapshotIssues.length > 0) {
      const detail = snapshotIssues.join("; ");
      localWarnings.push({
        code: "snapshot_mismatch",
        severity: "error",
        message: `SQLite snapshot verification failed: ${detail}.`,
        params: { detail },
      });
    }

    if (
      (clearedSqlLevelsCount >= 1 || totalChallengeMilestones >= 1) &&
      totalSqlCommands === 0 &&
      sqlLogText.trim().length === 0
    ) {
      localWarnings.push({
        code: "zero_history_with_progress",
        severity: "warn",
        message: "SQL progress exists with zero recorded commands in historial_sql.log.",
      });
    } else if (
      clearedSqlLevelsCount >= 10 &&
      ((durationSeconds !== null && durationSeconds < 180) ||
        totalSqlCommands < clearedSqlLevelsCount * 2)
    ) {
      localWarnings.push({
        code: "fast_completion",
        severity: "warn",
        message: `Unusually fast completion: ${clearedSqlLevelsCount} SQL levels in ${formatDuration(durationSeconds)} with ${totalSqlCommands} command(s).`,
        params: {
          levels: clearedSqlLevelsCount,
          duration: formatDuration(durationSeconds),
          commands: totalSqlCommands,
        },
      });
    }

    const effectiveM1Duration =
      m1DurationSeconds > 0
        ? m1DurationSeconds
        : clearedSqlLevelsCount === 0
          ? durationSeconds
          : null;
    if (
      selectedWorldSet.has("M1") &&
      m1Stars >= 18 &&
      effectiveM1Duration !== null &&
      effectiveM1Duration > 0 &&
      effectiveM1Duration < 60
    ) {
      localWarnings.push({
        code: "fast_concept_completion",
        severity: "warn",
        message: `Unusually fast World 1 completion: ${m1Stars} ★ in ${formatDuration(effectiveM1Duration)}.`,
        params: {
          stars: m1Stars,
          duration: formatDuration(effectiveM1Duration),
        },
      });
    }

    if (maxConceptAttempts >= 5) {
      localWarnings.push({
        code: "excessive_retries",
        severity: "warn",
        message: `Excessive concept retries on ${worstConceptLevelId}: ${maxConceptAttempts} attempt(s).`,
        params: {
          level: worstConceptLevelId,
          count: maxConceptAttempts,
        },
      });
    }

    if (
      clearedSqlLevelsCount >= 15 &&
      sqlErrorCount === 0 &&
      sqlHintsTotal === 0 &&
      sqlExtraAttempts === 0 &&
      durationSeconds !== null &&
      durationSeconds < 1200
    ) {
      localWarnings.push({
        code: "suspiciously_perfect_sql",
        severity: "warn",
        message: `Flawless SQL run: ${clearedSqlLevelsCount} levels with 0 errors, 0 hints, and 0 retries in ${formatDuration(durationSeconds)}.`,
        params: {
          levels: clearedSqlLevelsCount,
          duration: formatDuration(durationSeconds),
        },
      });
    }

    if (externalPasteRatioPct >= 50 && externalPasteChars >= 120) {
      localWarnings.push({
        code: "high_paste_ratio",
        severity: "warn",
        message: `High external paste ratio: ${externalPasteRatioPct}% (${externalPasteChars} chars).`,
        params: { pct: externalPasteRatioPct, chars: externalPasteChars },
      });
    }

    const signaturePool =
      verifiedChallengeSnapshotSamples.length > 0
        ? verifiedChallengeSnapshotSamples
        : challengeSamples;
    if (signaturePool.length > 0) {
      const tokens = extractSignatureTokens(state.student);
      if (tokens.length > 0) {
        const haystack = signaturePool.join(" ");
        if (!tokens.some((tok) => haystack.includes(tok))) {
          localWarnings.push({
            code: "signature_name_mismatch",
            severity: "warn",
            message: "Challenge authorship samples do not match the student's name tokens.",
          });
        }
      }
    }

    return {
      status: "ok",
      id,
      fileName,
      fileSizeBytes: zipBytes.byteLength,
      zipSha256: inspected.zipSha256,
      teacherLabel: defaultLabelFromStudent(state.student, fileName),
      teacherNotes: "",
      loadedAtOrder,
      student: state.student,
      lang: state.lang,
      integrityValid: inspected.integrityValid,
      sessionStartedAtIso: state.sessionStartedAtIso,
      savedAtIso: state.savedAtIso,
      resumedCount: state.resumedSessions.length,
      durationSeconds,
      totalStars,
      maxStars,
      selectedWorlds,
      starsByWorld,
      clearedLevelsCount,
      totalLevelsCount: selectedLevels.length,
      challenges,
      totalChallengeMilestones,
      maxChallengeMilestones,
      percent,
      scoreOutOf10,
      totalAttempts,
      totalSqlCommands,
      externalPasteRatioPct,
      externalPasteChars,
      levels: state.levels,
      sqlHistoryHash,
      customDataHash,
      embeddedReportText: inspected.embeddedReportText,
      localWarnings,
      batchWarnings: [],
    };
  } catch (err) {
    const zipSha256 = await sha256HexBytes(zipBytes);
    const errorMessage = err instanceof Error ? err.message : String(err);
    const errorCode = err instanceof SaveZipError ? err.code : undefined;
    const errorVars = err instanceof SaveZipError ? err.vars : undefined;
    return {
      status: "error",
      id,
      fileName,
      fileSizeBytes: zipBytes.byteLength,
      zipSha256,
      teacherLabel: defaultLabelFromFilename(fileName),
      teacherNotes: "",
      loadedAtOrder,
      errorMessage,
      ...(errorCode ? { errorCode } : {}),
      ...(errorVars ? { errorVars } : {}),
      localWarnings: [],
      batchWarnings: [],
    };
  }
}

/**
 * Cross-checks all loaded submissions for identical ZIP bytes, identical
 * normalized SQL histories, and identical creative custom-data fingerprints.
 */
export function analyzeBatchForensics(
  submissions: readonly GradedSubmission[],
): GradedSubmission[] {
  const byZipHash = new Map<string, GradedSubmission[]>();
  const bySqlHash = new Map<string, GradedSubmissionOk[]>();
  const byDataHash = new Map<string, GradedSubmissionOk[]>();

  for (const sub of submissions) {
    const zipGroup = byZipHash.get(sub.zipSha256) ?? [];
    zipGroup.push(sub);
    byZipHash.set(sub.zipSha256, zipGroup);

    if (sub.status === "ok" && sub.sqlHistoryHash) {
      const sqlGroup = bySqlHash.get(sub.sqlHistoryHash) ?? [];
      sqlGroup.push(sub);
      bySqlHash.set(sub.sqlHistoryHash, sqlGroup);
    }

    if (sub.status === "ok" && sub.customDataHash) {
      const dataGroup = byDataHash.get(sub.customDataHash) ?? [];
      dataGroup.push(sub);
      byDataHash.set(sub.customDataHash, dataGroup);
    }
  }

  return submissions.map((sub) => {
    const batchWarnings: SubmissionWarning[] = [];

    const zipPeers = (byZipHash.get(sub.zipSha256) ?? []).filter((other) => other.id !== sub.id);
    if (zipPeers.length > 0) {
      const peerNames = zipPeers.map((p) => p.teacherLabel || p.fileName).join(", ");
      batchWarnings.push({
        code: "duplicate_zip",
        severity: "warn",
        message: `Identical .zip archive (SHA-256) to: ${peerNames}.`,
        params: { peers: peerNames },
      });
    }

    if (sub.status === "ok" && sub.sqlHistoryHash) {
      const sqlPeers = (bySqlHash.get(sub.sqlHistoryHash) ?? []).filter(
        (other) => other.id !== sub.id && other.zipSha256 !== sub.zipSha256,
      );
      if (sqlPeers.length > 0) {
        const peerNames = sqlPeers.map((p) => p.teacherLabel || p.fileName).join(", ");
        batchWarnings.push({
          code: "duplicate_sql_history",
          severity: "warn",
          message: `Identical normalized SQL history to: ${peerNames}.`,
          params: { peers: peerNames },
        });
      }
    }

    if (sub.status === "ok" && sub.customDataHash) {
      const dataPeers = (byDataHash.get(sub.customDataHash) ?? []).filter(
        (other) => other.id !== sub.id && other.zipSha256 !== sub.zipSha256,
      );
      if (dataPeers.length > 0) {
        const peerNames = dataPeers.map((p) => p.teacherLabel || p.fileName).join(", ");
        batchWarnings.push({
          code: "duplicate_custom_data",
          severity: "warn",
          message: `Identical custom data sample fingerprint to: ${peerNames}.`,
          params: { peers: peerNames },
        });
      }
    }

    return { ...sub, batchWarnings };
  });
}

/** Aggregates batch KPI metrics across all loaded submissions. */
export function summarizeBatch(submissions: readonly GradedSubmission[]): BatchSummary {
  const valid = submissions.filter((s): s is GradedSubmissionOk => s.status === "ok");
  const avgScoreAll =
    valid.length > 0
      ? Math.round((valid.reduce((sum, s) => sum + s.scoreOutOf10, 0) / valid.length) * 100) / 100
      : null;

  return {
    total: submissions.length,
    validCount: valid.length,
    errorCount: submissions.length - valid.length,
    completed100Count: valid.filter((s) => s.totalStars === s.maxStars).length,
    warningCount: submissions.filter((s) => allWarnings(s).length > 0).length,
    avgScoreAll,
  };
}

/** Computes dynamic chip counts for the `/corrector` filter toolbar. */
export function getFilterCounts(submissions: readonly GradedSubmission[]): FilterCounts {
  const summary = summarizeBatch(submissions);
  return {
    all: summary.validCount,
    completed100: summary.completed100Count,
    warnings: summary.warningCount,
    errors: summary.errorCount,
  };
}
