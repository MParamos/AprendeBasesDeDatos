/**
 * Policy A + B SQLite snapshot manager for incremental world chains,
 * isolated Improvement Mode replays, explicit branch resets, and undo stacks.
 */

import {
  getLevelById,
  getLevelsForWorld,
  type LevelId,
} from "../../../shared/curriculumManifest";
import { getSubsequentChainLevels } from "../domain/attemptHistory";
import type { AttemptMode, SupportedLang } from "../domain/types";
import { SqlDatabaseSession } from "./sqlJsRuntime";
import type { SqlExecutionResult } from "./sqlJsTypes";
import { TransactionTracker } from "./transactionTracker";

export interface LevelSnapshotSlot {
  readonly entrySnapshot: Uint8Array | null;
  readonly exitSnapshot: Uint8Array | null;
}

export type LevelSeedFn = (session: SqlDatabaseSession) => void;

const MAX_UNDO_STEPS = 40;

function findPreviousChainLevelId(levelId: LevelId): LevelId | null {
  const current = getLevelById(levelId);
  if (current.persistenceMode !== "world_chain") return null;

  const worldChainLevels = getLevelsForWorld(current.worldId).filter(
    (entry) => entry.persistenceMode === "world_chain" && entry.order < current.order,
  );
  return worldChainLevels.length > 0
    ? worldChainLevels[worldChainLevels.length - 1]!.id
    : null;
}

export class SnapshotManager {
  private readonly slots = new Map<LevelId, LevelSnapshotSlot>();
  private readonly tracker = new TransactionTracker();
  private activeLevelId: LevelId | null = null;
  private activeSession: SqlDatabaseSession | null = null;
  private undoStack: Uint8Array[] = [];

  getActiveSession(): SqlDatabaseSession | null {
    return this.activeSession;
  }

  getActiveLevelId(): LevelId | null {
    return this.activeLevelId;
  }

  getTransactionTracker(): TransactionTracker {
    return this.tracker;
  }

  getUndoDepth(): number {
    return this.undoStack.length;
  }

  getSlot(levelId: LevelId): LevelSnapshotSlot {
    return this.slots.get(levelId) ?? { entrySnapshot: null, exitSnapshot: null };
  }

  /**
   * Opens a SQLite session for `levelId` following Policy A + B:
   * - `none`: closes any active session and returns `null`.
   * - `clean_db`: starts from a fresh seeded DB (or clones its saved `entrySnapshot` on replay).
   * - `world_chain`: inherits the previous chain level's `exitSnapshot` inside the same World;
   *   in `improve` mode clones this level's `entrySnapshot` without altering later levels.
   */
  async openLevel(
    levelId: LevelId,
    mode: AttemptMode,
    seedFn?: LevelSeedFn,
  ): Promise<SqlDatabaseSession | null> {
    this.closeActiveSession();

    const meta = getLevelById(levelId);
    if (meta.persistenceMode === "none") {
      this.activeLevelId = levelId;
      return null;
    }

    const existing = this.slots.get(levelId);
    let session: SqlDatabaseSession;

    if (mode === "improve" && existing?.entrySnapshot) {
      session = await SqlDatabaseSession.fromBytes(existing.entrySnapshot);
    } else if (meta.persistenceMode === "world_chain") {
      const prevId = findPreviousChainLevelId(levelId);
      const prevExit = prevId ? this.slots.get(prevId)?.exitSnapshot : null;
      if (prevExit) {
        session = await SqlDatabaseSession.fromBytes(prevExit);
        if (seedFn) seedFn(session);
      } else if (existing?.entrySnapshot && mode === "branch_reset") {
        session = await SqlDatabaseSession.fromBytes(existing.entrySnapshot);
      } else {
        session = await SqlDatabaseSession.createEmpty();
        if (seedFn) seedFn(session);
      }
      if (!existing?.entrySnapshot || mode === "branch_reset") {
        this.slots.set(levelId, {
          entrySnapshot: session.exportBytes(),
          exitSnapshot: existing?.exitSnapshot ?? null,
        });
      }
    } else {
      // Independent clean_db challenge
      session = await SqlDatabaseSession.createEmpty();
      if (seedFn) seedFn(session);
      if (!existing?.entrySnapshot) {
        this.slots.set(levelId, {
          entrySnapshot: session.exportBytes(),
          exitSnapshot: null,
        });
      }
    }

    this.activeLevelId = levelId;
    this.activeSession = session;
    this.undoStack = [];
    this.tracker.reset();
    return session;
  }

  /**
   * Executes SQL on the active session while capturing a pre-statement snapshot
   * onto the in-memory undo stack for instant recovery from mistakes.
   */
  executeWithUndo(
    sql: string,
    options: { readonly lang?: SupportedLang; readonly allowWriteWithoutWhere?: boolean } = {},
  ): SqlExecutionResult {
    if (!this.activeSession) {
      throw new Error("No active SQLite session is open.");
    }

    const beforeBytes = this.tracker.getStatus().inTransaction
      ? null
      : this.activeSession.exportBytes();

    const result = this.tracker.executeTracked(this.activeSession, sql, options);
    if (result.ok && beforeBytes) {
      this.undoStack.push(beforeBytes);
      if (this.undoStack.length > MAX_UNDO_STEPS) {
        this.undoStack.shift();
      }
    }
    return result;
  }

  /** Restores the active session to the snapshot captured immediately before the last statement. */
  async undoLastStatement(): Promise<boolean> {
    if (this.undoStack.length === 0) return false;
    const prevBytes = this.undoStack.pop()!;
    this.activeSession?.close();
    this.activeSession = await SqlDatabaseSession.fromBytes(prevBytes);
    this.tracker.reset();
    return true;
  }

  /** Restores the active level back to its immutable `entrySnapshot` and clears the undo stack. */
  async resetCurrentLevel(): Promise<boolean> {
    if (!this.activeLevelId) return false;
    const entry = this.slots.get(this.activeLevelId)?.entrySnapshot;
    if (!entry) return false;
    this.activeSession?.close();
    this.activeSession = await SqlDatabaseSession.fromBytes(entry);
    this.undoStack = [];
    this.tracker.reset();
    return true;
  }

  /**
   * Finalizes the active level according to Policy A + B:
   * - `initial`: persists `exitSnapshot` so the next chain level inherits it.
   * - `improve`: leaves `exitSnapshot` and subsequent levels completely untouched.
   * - `branch_reset`: updates `exitSnapshot` and clears active snapshots ONLY for
   *   subsequent `world_chain` levels within the same World.
   */
  completeLevel(levelId: LevelId, mode: AttemptMode): void {
    if (!this.activeSession || this.activeLevelId !== levelId) return;
    const existing = this.slots.get(levelId) ?? { entrySnapshot: null, exitSnapshot: null };

    if (mode === "improve") {
      return;
    }

    const exitBytes = this.activeSession.exportBytes();
    this.slots.set(levelId, {
      entrySnapshot: existing.entrySnapshot,
      exitSnapshot: exitBytes,
    });

    if (mode === "branch_reset") {
      for (const downstreamId of getSubsequentChainLevels(levelId)) {
        this.slots.delete(downstreamId);
      }
    }
  }

  /** Exports all active entry/exit snapshots for signed `.zip` persistence (Phase 2). */
  exportAllSnapshots(): Readonly<Record<string, Uint8Array>> {
    const out: Record<string, Uint8Array> = {};
    for (const [levelId, slot] of this.slots.entries()) {
      if (slot.entrySnapshot) out[`${levelId}_entry.sqlite`] = slot.entrySnapshot.slice();
      if (slot.exitSnapshot) out[`${levelId}_exit.sqlite`] = slot.exitSnapshot.slice();
    }
    return out;
  }

  /** Restores previously exported snapshots from a verified `.zip` archive (Phase 2). */
  importAllSnapshots(raw: Readonly<Record<string, Uint8Array>>): void {
    this.closeActiveSession();
    this.slots.clear();
    const merged = new Map<LevelId, { entrySnapshot: Uint8Array | null; exitSnapshot: Uint8Array | null }>();

    for (const [filename, bytes] of Object.entries(raw)) {
      const m = filename.match(/^(N\d{2})_(entry|exit)\.sqlite$/);
      if (!m) continue;
      const levelId = m[1] as LevelId;
      const kind = m[2] as "entry" | "exit";
      const cur = merged.get(levelId) ?? { entrySnapshot: null, exitSnapshot: null };
      if (kind === "entry") cur.entrySnapshot = bytes.slice();
      else cur.exitSnapshot = bytes.slice();
      merged.set(levelId, cur);
    }

    for (const [levelId, slot] of merged.entries()) {
      this.slots.set(levelId, slot);
    }
  }

  closeActiveSession(): void {
    this.activeSession?.close();
    this.activeSession = null;
    this.activeLevelId = null;
    this.undoStack = [];
    this.tracker.reset();
  }
}
