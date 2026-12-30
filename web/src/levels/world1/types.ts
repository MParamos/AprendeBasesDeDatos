/**
 * Declarative data model for World 1 ("Data Academy" / N01–N07).
 *
 * Every guide step uses a discrete TTS-v2-ready shape (`stepId`, `title`,
 * `highlightTargets`, `captionText`, `focusSelector`) with zero audio coupling in v1.
 */

import type { LocalizedText } from "../../../../shared/curriculumManifest";

export type World1LevelId = "N01" | "N02" | "N03" | "N04" | "N05" | "N06" | "N07";

export type VisualKind =
  | "chaos_vs_db"
  | "dbms_layers"
  | "multi_model_sync"
  | "engine_cards"
  | "flat_table_anomalies"
  | "codd_rules_grid"
  | "anatomy_btree_crud";

export interface InfographicStep {
  readonly stepId: string;
  readonly title: LocalizedText;
  readonly highlightTargets: readonly string[];
  readonly captionText: LocalizedText;
  readonly focusSelector?: string;
}

export interface InteractiveChoiceOption {
  readonly id: string;
  readonly label: LocalizedText;
}

export interface World1PracticeTask {
  readonly id: string;
  readonly badge?: LocalizedText;
  readonly prompt: LocalizedText;
  readonly detail?: LocalizedText;
  readonly options: readonly InteractiveChoiceOption[];
  readonly correctOptionId: string;
  readonly hint: LocalizedText;
  readonly explanation: LocalizedText;
}

export interface World1AnomalyCell {
  readonly cellId: string;
  readonly text: LocalizedText;
  readonly isAnomaly: boolean;
}

export interface World1CellClickChallenge {
  readonly prompt: LocalizedText;
  readonly headers: readonly LocalizedText[];
  readonly rows: ReadonlyArray<{
    readonly rowId: string;
    readonly cells: readonly World1AnomalyCell[];
  }>;
  readonly hint: LocalizedText;
  readonly explanation: LocalizedText;
}

export interface World1LevelDefinition {
  readonly id: World1LevelId;
  readonly visualKind: VisualKind;
  readonly steps: readonly InfographicStep[];
  readonly cellAnomalyChallenge?: World1CellClickChallenge;
  readonly practiceTitle: LocalizedText;
  readonly practiceIntro: LocalizedText;
  readonly practiceTasks: readonly World1PracticeTask[];
  readonly bonusTitle: LocalizedText;
  readonly bonusIntro: LocalizedText;
  readonly bonusTasks: readonly World1PracticeTask[];
}
