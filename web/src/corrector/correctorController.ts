/**
 * In-memory state controller for the local teacher batch grader (`/corrector`).
 * Handles file ingestion, size preflight caps, cross-student forensics,
 * filtering, searching, sorting, inline labels/notes, and expanded rows.
 */

import {
  allWarnings,
  analyzeBatchForensics,
  createOversizedSubmissionError,
  gradeSubmissionZip,
  type GradedSubmission,
  type SqliteSnapshotInspector,
  type TeacherLabelMap,
} from "../domain/batchGrader";
import { MAX_SAVE_ZIP_BYTES } from "../domain/zipArchiveCodec";

export type BatchFilter = "all" | "completed100" | "warnings" | "errors";
export type BatchSort =
  | "order"
  | "label"
  | "score_desc"
  | "score_asc"
  | "stars_desc"
  | "warnings";

export interface IncomingArchiveFile {
  readonly name: string;
  readonly size: number;
  readonly readBytes: () => Promise<Uint8Array>;
}

export class CorrectorController {
  private submissions: GradedSubmission[] = [];
  private filter: BatchFilter = "all";
  private searchQuery = "";
  private sortBy: BatchSort = "order";
  private readonly expandedIds = new Set<string>();
  private nextOrder = 1;
  private readonly listeners = new Set<() => void>();
  private readonly inspectSnapshot?: SqliteSnapshotInspector;

  constructor(options?: { readonly inspectSnapshot?: SqliteSnapshotInspector }) {
    this.inspectSnapshot = options?.inspectSnapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  getAllSubmissions(): readonly GradedSubmission[] {
    return this.submissions;
  }

  getFilter(): BatchFilter {
    return this.filter;
  }

  getSort(): BatchSort {
    return this.sortBy;
  }

  getSearchQuery(): string {
    return this.searchQuery;
  }

  isExpanded(id: string): boolean {
    return this.expandedIds.has(id);
  }

  async ingestFiles(files: readonly IncomingArchiveFile[]): Promise<number> {
    if (files.length === 0) return 0;
    const newlyGraded: GradedSubmission[] = [];

    for (const file of files) {
      const order = this.nextOrder++;
      if (file.size > MAX_SAVE_ZIP_BYTES) {
        newlyGraded.push(createOversizedSubmissionError(file.name, file.size, MAX_SAVE_ZIP_BYTES, order));
        continue;
      }
      const bytes = await file.readBytes();
      newlyGraded.push(
        await gradeSubmissionZip(
          file.name,
          bytes,
          order,
          this.inspectSnapshot ? { inspectSnapshot: this.inspectSnapshot } : undefined,
        ),
      );
    }

    this.submissions = analyzeBatchForensics([...this.submissions, ...newlyGraded]);
    this.emit();
    return newlyGraded.length;
  }

  setFilter(filter: BatchFilter): void {
    this.filter = filter;
    this.emit();
  }

  setSearch(query: string): void {
    this.searchQuery = query;
    this.emit();
  }

  setSort(sortBy: BatchSort): void {
    this.sortBy = sortBy;
    this.emit();
  }

  toggleExpanded(id: string): void {
    if (this.expandedIds.has(id)) {
      this.expandedIds.delete(id);
    } else {
      this.expandedIds.add(id);
    }
    this.emit();
  }

  updateLabel(id: string, nextLabel: string): void {
    this.submissions = this.submissions.map((sub) =>
      sub.id === id ? { ...sub, teacherLabel: nextLabel } : sub,
    );
    this.submissions = analyzeBatchForensics(this.submissions);
    this.emit();
  }

  updateNotes(id: string, nextNotes: string): void {
    this.submissions = this.submissions.map((sub) =>
      sub.id === id ? { ...sub, teacherNotes: nextNotes } : sub,
    );
  }

  applyTeacherLabels(labels: TeacherLabelMap): number {
    let applied = 0;
    this.submissions = this.submissions.map((sub) => {
      const entry = labels[sub.zipSha256.toLowerCase()];
      if (!entry) return sub;
      applied++;
      return {
        ...sub,
        teacherLabel: entry.teacherLabel || sub.teacherLabel,
        teacherNotes: entry.teacherNotes,
      };
    });
    if (applied > 0) {
      this.submissions = analyzeBatchForensics(this.submissions);
      this.emit();
    }
    return applied;
  }

  removeSubmission(id: string): void {
    this.expandedIds.delete(id);
    this.submissions = analyzeBatchForensics(this.submissions.filter((sub) => sub.id !== id));
    this.emit();
  }

  clearBatch(): void {
    this.submissions = [];
    this.expandedIds.clear();
    this.filter = "all";
    this.emit();
  }

  getVisibleSubmissions(): readonly GradedSubmission[] {
    const query = this.searchQuery.trim().toLowerCase();
    const filtered = this.submissions.filter((sub) => {
      if (this.filter === "all" && sub.status !== "ok") return false;
      if (this.filter === "completed100") {
        if (sub.status !== "ok" || sub.totalStars !== sub.maxStars) return false;
      }
      if (this.filter === "warnings" && allWarnings(sub).length === 0) return false;
      if (this.filter === "errors" && sub.status !== "error") return false;

      if (!query) return true;
      const haystack =
        sub.status === "ok"
          ? `${sub.teacherLabel} ${sub.fileName} ${sub.student.firstName} ${sub.student.lastName} ${sub.student.group}`
          : `${sub.teacherLabel} ${sub.fileName} ${sub.errorMessage}`;
      return haystack.toLowerCase().includes(query);
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (this.sortBy) {
        case "label":
          return a.teacherLabel.localeCompare(b.teacherLabel);
        case "score_desc": {
          const sa = a.status === "ok" ? a.scoreOutOf10 : -1;
          const sb = b.status === "ok" ? b.scoreOutOf10 : -1;
          return sb - sa || a.loadedAtOrder - b.loadedAtOrder;
        }
        case "score_asc": {
          const sa = a.status === "ok" ? a.scoreOutOf10 : -1;
          const sb = b.status === "ok" ? b.scoreOutOf10 : -1;
          return sa - sb || a.loadedAtOrder - b.loadedAtOrder;
        }
        case "stars_desc": {
          const sa = a.status === "ok" ? a.totalStars : -1;
          const sb = b.status === "ok" ? b.totalStars : -1;
          return sb - sa || a.loadedAtOrder - b.loadedAtOrder;
        }
        case "warnings":
          return allWarnings(b).length - allWarnings(a).length || a.loadedAtOrder - b.loadedAtOrder;
        case "order":
        default:
          return a.loadedAtOrder - b.loadedAtOrder;
      }
    });
    return sorted;
  }
}
