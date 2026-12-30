/**
 * Pure trilingual (ES / EN / FR) plain-text delivery report and chronological
 * SQL history log formatters bundled inside portable `.zip` student archives.
 */

import {
  LEVELS,
  formatWorldLabel,
  getLevelsForWorld,
  getMaxStarsForWorlds,
  getSelectedLevels,
  getWorldById,
  normalizeSelectedWorlds,
} from "../../../shared/curriculumManifest";
import { computeStarsRuleOfThreeGrade } from "./starsEvaluator";
import type {
  LevelId,
  LevelProgressState,
  ResumedSessionSpan,
  SessionTelemetry,
  StudentProfile,
  SupportedLang,
} from "./types";

interface ReportLocaleStrings {
  readonly titleUpper: string;
  readonly subtitle: string;
  readonly labelStudent: string;
  readonly labelGroup: string;
  readonly labelStart: string;
  readonly labelSaved: string;
  readonly labelResumedCount: string;
  readonly labelSelectedWorlds: string;
  readonly labelPrivacy: string;
  readonly privacyValue: string;
  readonly summaryHeading: string;
  readonly starsLabel: string;
  readonly levelsClearedLabel: string;
  readonly challengeMilestonesLabel: string;
  readonly gradeLabel: string;
  readonly sqlCommandsLabel: string;
  readonly externalPasteLabel: string;
  readonly resumedHeading: string;
  readonly noResumed: string;
  readonly worldsHeading: string;
  readonly detailsHeading: string;
  readonly lockedLabel: string;
  readonly noAttemptsLabel: string;
  readonly attemptLabel: string;
  readonly modeLabels: Record<"initial" | "improve" | "branch_reset", string>;
  readonly hintsLabel: string;
  readonly solutionLabel: string;
  readonly yesWord: string;
  readonly noWord: string;
  readonly criticalErrorsLabel: string;
  readonly noneWord: string;
  readonly missionsLabel: string;
  readonly milestonesLabel: string;
  readonly sqlLabel: string;
}

const LOCALE: Readonly<Record<SupportedLang, ReportLocaleStrings>> = {
  es: {
    titleUpper: "APRENDE BASES DE DATOS",
    subtitle: "INFORME DE PROGRESO Y ENTREGA",
    labelStudent: "Alumno/a:",
    labelGroup: "Grupo / Curso:",
    labelStart: "Inicio de sesión:",
    labelSaved: "Guardado:",
    labelResumedCount: "Sesiones reanudadas:",
    labelSelectedWorlds: "Mundos seleccionados:",
    labelPrivacy: "Privacidad:",
    privacyValue: "Generado 100 % en la RAM del navegador (cero backend).",
    summaryHeading: "1. RESUMEN GLOBAL",
    starsLabel: "Estrellas:",
    levelsClearedLabel: "Pantallas superadas:",
    challengeMilestonesLabel: "Hitos en Retos:",
    gradeLabel: "Nota orientativa:",
    sqlCommandsLabel: "Sentencias SQL totales:",
    externalPasteLabel: "Pegado externo:",
    resumedHeading: "2. HISTORIAL DE SESIONES REANUDADAS",
    noResumed: "  (Ninguna sesión reanudada todavía)",
    worldsHeading: "3. PROGRESO POR MUNDOS",
    detailsHeading: "4. DETALLE COMPLETO POR PANTALLA (INTENTOS 1..N)",
    lockedLabel: "Bloqueada",
    noAttemptsLabel: "  (Sin intentos registrados)",
    attemptLabel: "Intento",
    modeLabels: {
      initial: "inicial",
      improve: "mejora",
      branch_reset: "reinicio de rama",
    },
    hintsLabel: "Pistas",
    solutionLabel: "Solución revelada",
    yesWord: "sí",
    noWord: "no",
    criticalErrorsLabel: "Errores críticos",
    noneWord: "ninguno",
    missionsLabel: "Misiones",
    milestonesLabel: "Hitos",
    sqlLabel: "SQL ejecutado",
  },
  en: {
    titleUpper: "LEARN DATABASES",
    subtitle: "PROGRESS AND SUBMISSION REPORT",
    labelStudent: "Student:",
    labelGroup: "Group / Class:",
    labelStart: "Session started:",
    labelSaved: "Saved at:",
    labelResumedCount: "Resumed sessions:",
    labelSelectedWorlds: "Selected worlds:",
    labelPrivacy: "Privacy:",
    privacyValue: "Generated 100% inside browser RAM (zero backend).",
    summaryHeading: "1. GLOBAL SUMMARY",
    starsLabel: "Stars:",
    levelsClearedLabel: "Levels cleared:",
    challengeMilestonesLabel: "Challenge milestones:",
    gradeLabel: "Indicative grade:",
    sqlCommandsLabel: "Total SQL statements:",
    externalPasteLabel: "External pastes:",
    resumedHeading: "2. RESUMED SESSIONS LOG",
    noResumed: "  (No resumed sessions yet)",
    worldsHeading: "3. PROGRESS BY WORLD",
    detailsHeading: "4. FULL PER-LEVEL BREAKDOWN (ATTEMPTS 1..N)",
    lockedLabel: "Locked",
    noAttemptsLabel: "  (No attempts recorded)",
    attemptLabel: "Attempt",
    modeLabels: {
      initial: "initial",
      improve: "improve",
      branch_reset: "branch reset",
    },
    hintsLabel: "Hints",
    solutionLabel: "Solution revealed",
    yesWord: "yes",
    noWord: "no",
    criticalErrorsLabel: "Critical errors",
    noneWord: "none",
    missionsLabel: "Missions",
    milestonesLabel: "Milestones",
    sqlLabel: "Executed SQL",
  },
  fr: {
    titleUpper: "APPRENDRE LES BASES DE DONNÉES",
    subtitle: "RAPPORT DE PROGRESSION ET RENDU",
    labelStudent: "Élève :",
    labelGroup: "Classe / Groupe :",
    labelStart: "Début de session :",
    labelSaved: "Sauvegardé le :",
    labelResumedCount: "Sessions reprises :",
    labelSelectedWorlds: "Mondes sélectionnés :",
    labelPrivacy: "Confidentialité :",
    privacyValue: "Généré 100 % en mémoire vive du navigateur (zéro backend).",
    summaryHeading: "1. RÉSUMÉ GLOBAL",
    starsLabel: "Étoiles :",
    levelsClearedLabel: "Niveaux réussis :",
    challengeMilestonesLabel: "Jalons des défis :",
    gradeLabel: "Note indicative :",
    sqlCommandsLabel: "Requêtes SQL totales :",
    externalPasteLabel: "Collages externes :",
    resumedHeading: "2. HISTORIQUE DES SESSIONS REPRISES",
    noResumed: "  (Aucune session reprise pour l'instant)",
    worldsHeading: "3. PROGRESSION PAR MONDE",
    detailsHeading: "4. DÉTAIL COMPLET PAR NIVEAU (TENTATIVES 1..N)",
    lockedLabel: "Verrouillé",
    noAttemptsLabel: "  (Aucune tentative enregistrée)",
    attemptLabel: "Tentative",
    modeLabels: {
      initial: "initiale",
      improve: "amélioration",
      branch_reset: "réinitialisation de branche",
    },
    hintsLabel: "Indices",
    solutionLabel: "Solution affichée",
    yesWord: "oui",
    noWord: "non",
    criticalErrorsLabel: "Erreurs critiques",
    noneWord: "aucune",
    missionsLabel: "Missions",
    milestonesLabel: "Jalons",
    sqlLabel: "SQL exécuté",
  },
};

function flattenSqlLine(sql: string): string {
  return sql.replace(/\s+/g, " ").trim();
}

function countBestChallengeMilestones(
  selectedLevels: readonly (typeof LEVELS)[number][],
  levels: Readonly<Record<LevelId, LevelProgressState>>,
): number {
  let total = 0;
  for (const level of selectedLevels) {
    if (level.kind !== "challenge") continue;
    const state = levels[level.id];
    let best = 0;
    for (const attempt of state.attempts) {
      const done = Object.values(attempt.milestonesState).filter(Boolean).length;
      if (done > best) best = done;
    }
    total += Math.min(best, level.milestoneCount);
  }
  return total;
}

/**
 * Formats all executed SQL entries across all levels and attempts into a
 * chronological, deterministic UTF-8 log (`partida/historial_sql.log`).
 */
export function formatSqlHistoryLog(
  levels: Readonly<Record<LevelId, LevelProgressState>>,
): string {
  const rows: Array<{
    readonly ts: string;
    readonly seq: number;
    readonly line: string;
  }> = [];
  let seq = 0;

  for (const level of LEVELS) {
    const state = levels[level.id];
    for (const attempt of state.attempts) {
      for (const entry of attempt.sqlEntries) {
        const pasteTag = entry.pasteMeta
          ? entry.pasteMeta.isExternal
            ? "ext"
            : "int"
          : "none";
        const status = entry.ok ? "OK" : "ERR";
        rows.push({
          ts: entry.ts,
          seq: seq++,
          line: `${entry.ts} | ${level.id} | intento=${attempt.attemptNumber} | ${status} | rows=${entry.rowsAffected} | paste=${pasteTag} | ${flattenSqlLine(entry.sql)}`,
        });
      }
    }
  }

  rows.sort((a, b) => (a.ts === b.ts ? a.seq - b.seq : a.ts.localeCompare(b.ts)));
  return rows.length === 0 ? "" : `${rows.map((r) => r.line).join("\n")}\n`;
}

export interface FormatDeliveryReportParams {
  readonly student: StudentProfile;
  readonly lang: SupportedLang;
  readonly sessionStartedAtIso: string;
  readonly savedAtIso: string;
  readonly resumedSessions: readonly ResumedSessionSpan[];
  readonly levels: Readonly<Record<LevelId, LevelProgressState>>;
  readonly telemetry: SessionTelemetry;
  readonly selectedWorlds?: readonly import("../../../shared/curriculumManifest").WorldId[];
}

/**
 * Formats the complete human-readable report written to the root of each `.zip` archive.
 */
export function formatDeliveryReport(params: FormatDeliveryReportParams): string {
  const loc = LOCALE[params.lang];
  const fullName = `${params.student.firstName.trim()} ${params.student.lastName.trim()}`.trim();
  const chosenWorlds = normalizeSelectedWorlds(params.selectedWorlds);
  const selectedLevels = getSelectedLevels(chosenWorlds);
  const totalBestStars = selectedLevels.reduce((sum, lvl) => sum + params.levels[lvl.id].bestStars, 0);
  const maxPossibleStars = getMaxStarsForWorlds(chosenWorlds);
  const clearedLevels = selectedLevels.filter((lvl) => params.levels[lvl.id].bestStars >= 1).length;
  const challengeMilestones = countBestChallengeMilestones(selectedLevels, params.levels);
  const maxChallengeMilestones = selectedLevels.reduce((sum, lvl) => sum + lvl.milestoneCount, 0);
  const grade = computeStarsRuleOfThreeGrade(totalBestStars, maxPossibleStars);

  const metaLine = (label: string, val: string) => `${label.padEnd(24, " ")}${val}`;

  const resumedLines =
    params.resumedSessions.length === 0
      ? [loc.noResumed]
      : params.resumedSessions.map(
          (span, idx) => `  ${idx + 1}. saved=${span.savedAtIso} -> resumed=${span.resumedAtIso}`,
        );

  const worldLines = chosenWorlds.map((worldId) => {
    const world = getWorldById(worldId);
    const worldLevels = getLevelsForWorld(world.id);
    const earned = worldLevels.reduce((sum, l) => sum + params.levels[l.id].bestStars, 0);
    return `  ${formatWorldLabel(world.id, params.lang)} · ${world.title[params.lang]}: ${earned}/${world.maxStars} ★`;
  });

  const selectedWorldsText = chosenWorlds
    .map((worldId) => formatWorldLabel(worldId, params.lang))
    .join(", ");

  const levelSections: string[] = [];
  for (const level of selectedLevels) {
    const state = params.levels[level.id];
    const lockTag = state.unlocked ? "" : ` [${loc.lockedLabel}]`;
    levelSections.push(
      `[${level.id}] ${level.title[params.lang]} — ${state.bestStars}/3 ★${lockTag}`,
    );

    if (state.attempts.length === 0) {
      levelSections.push(loc.noAttemptsLabel);
      levelSections.push("");
      continue;
    }

    for (const attempt of state.attempts) {
      const doneMilestones = Object.entries(attempt.milestonesState)
        .filter(([, passed]) => passed)
        .map(([id]) => id);
      levelSections.push(
        `  - ${loc.attemptLabel} ${attempt.attemptNumber} (${loc.modeLabels[attempt.mode]}) | ${attempt.stars}/3 ★ | ${attempt.durationSeconds}s | ${attempt.startedAtIso} -> ${attempt.finishedAtIso}`,
      );
      levelSections.push(
        `    ${loc.hintsLabel}: ${attempt.hintsUsed} | ${loc.solutionLabel}: ${attempt.revealedSolution ? loc.yesWord : loc.noWord} | ${loc.criticalErrorsLabel}: ${attempt.criticalErrors.length > 0 ? attempt.criticalErrors.join(", ") : loc.noneWord}`,
      );
      if (attempt.completedMissions.length > 0) {
        levelSections.push(`    ${loc.missionsLabel}: ${attempt.completedMissions.join(", ")}`);
      }
      if (doneMilestones.length > 0) {
        levelSections.push(
          `    ${loc.milestonesLabel} (${doneMilestones.length}/${level.milestoneCount || doneMilestones.length}): ${doneMilestones.join(", ")}`,
        );
      }
      if (attempt.sqlEntries.length > 0) {
        levelSections.push(`    ${loc.sqlLabel} (${attempt.sqlEntries.length}):`);
        for (const sqlEntry of attempt.sqlEntries) {
          const pasteInfo = sqlEntry.pasteMeta?.isExternal
            ? ` [ext:${sqlEntry.pasteMeta.pastedChars}c]`
            : "";
          levelSections.push(
            `      [${sqlEntry.ok ? "OK" : "ERR"} rows=${sqlEntry.rowsAffected}]${pasteInfo} ${flattenSqlLine(sqlEntry.sql)}`,
          );
        }
      }
    }
    levelSections.push("");
  }

  const pasteRatio =
    params.telemetry.totalTypedSqlChars + params.telemetry.externalPasteChars > 0
      ? Math.round(
          (params.telemetry.externalPasteChars /
            (params.telemetry.totalTypedSqlChars + params.telemetry.externalPasteChars)) *
            100,
        )
      : 0;

  return [
    "======================================================================",
    `  ${loc.titleUpper} — ${loc.subtitle}`,
    "======================================================================",
    metaLine(loc.labelStudent, fullName),
    ...(params.student.group.trim()
      ? [metaLine(loc.labelGroup, params.student.group.trim())]
      : []),
    metaLine(loc.labelStart, params.sessionStartedAtIso),
    metaLine(loc.labelSaved, params.savedAtIso),
    metaLine(loc.labelResumedCount, String(params.resumedSessions.length)),
    metaLine(loc.labelSelectedWorlds, selectedWorldsText),
    metaLine(loc.labelPrivacy, loc.privacyValue),
    "",
    "----------------------------------------------------------------------",
    loc.summaryHeading,
    "----------------------------------------------------------------------",
    metaLine(loc.starsLabel, `${totalBestStars}/${maxPossibleStars}`),
    metaLine(loc.levelsClearedLabel, `${clearedLevels}/${selectedLevels.length}`),
    metaLine(
      loc.challengeMilestonesLabel,
      `${challengeMilestones}/${maxChallengeMilestones}`,
    ),
    metaLine(loc.gradeLabel, `${grade.toFixed(2)}/10.00`),
    metaLine(loc.sqlCommandsLabel, String(params.telemetry.totalSqlCommands)),
    metaLine(
      loc.externalPasteLabel,
      `${params.telemetry.externalPasteEvents} (${params.telemetry.externalPasteChars} chars, ${pasteRatio}%)`,
    ),
    "",
    "----------------------------------------------------------------------",
    loc.resumedHeading,
    "----------------------------------------------------------------------",
    ...resumedLines,
    "",
    "----------------------------------------------------------------------",
    loc.worldsHeading,
    "----------------------------------------------------------------------",
    ...worldLines,
    "",
    "----------------------------------------------------------------------",
    loc.detailsHeading,
    "----------------------------------------------------------------------",
    ...levelSections,
  ].join("\n");
}
