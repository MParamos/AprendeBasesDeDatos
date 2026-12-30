/**
 * Real SQLite WASM + SnapshotManager + signed `.zip` save/resume integration test.
 */

import { describe, expect, test } from "bun:test";
import { LEVELS, WORLDS } from "../../shared/curriculumManifest";
import { buildSaveZip, parseSaveZip } from "../../web/src/domain/zipArchiveCodec";
import type { LevelId, LevelProgressState, WorldChainRef, WorldId } from "../../web/src/domain/types";
import { verifyRowCount } from "../../web/src/engine/semanticValidator";
import { SnapshotManager } from "../../web/src/engine/snapshotManager";

describe("zip + SQLite WASM roundtrip integration", () => {
  test("persists real SQLite world-chain tables across save -> parse -> fresh restore", async () => {
    const mgr = new SnapshotManager();
    try {
      await mgr.openLevel("N08", "initial");
      mgr.executeWithUndo("CREATE TABLE videojuegos (id INTEGER PRIMARY KEY, titulo TEXT, precio REAL);");
      mgr.completeLevel("N08", "initial");

      await mgr.openLevel("N09", "initial");
      mgr.executeWithUndo(
        "INSERT INTO videojuegos (titulo, precio) VALUES ('Celeste', 19.99), ('Hades', 24.99), ('Hollow Knight', 14.99);",
      );
      mgr.completeLevel("N09", "initial");

      // Replay N09 in Improvement Mode — must NOT alter saved N09 exit snapshot.
      await mgr.openLevel("N09", "improve");
      mgr.executeWithUndo("INSERT INTO videojuegos (titulo, precio) VALUES ('TempOnly', 1.00);");
      mgr.completeLevel("N09", "improve");

      const snapshotsByName = mgr.exportAllSnapshots();
      const levels = {} as Record<LevelId, LevelProgressState>;
      for (const lvl of LEVELS) {
        levels[lvl.id] = { levelId: lvl.id, unlocked: lvl.order <= 10, bestStars: lvl.id === "N09" ? 3 : 0, attempts: [] };
      }
      const worldChains = {} as Record<WorldId, WorldChainRef>;
      for (const world of WORLDS) {
        const set = new Set<string>(world.levelIds);
        worldChains[world.id] = {
          activeLevelId: world.id === "M2" ? "N10" : null,
          snapshotRefs: Object.keys(snapshotsByName).filter((n) => set.has(n.slice(0, 3))).sort(),
        };
      }

      const built = await buildSaveZip({
        student: { firstName: "Susana", lastName: "Torio", group: "1º DAW" },
        lang: "es",
        sessionStartedAtIso: "2026-12-30T10:00:00.000Z",
        savedAtIso: "2026-12-30T10:20:00.000Z",
        resumedSessions: [],
        currentWorldId: "M2",
        currentLevelId: "N10",
        worldChains,
        levels,
        telemetry: {
          totalSqlCommands: 3,
          externalPasteEvents: 0,
          externalPasteChars: 0,
          internalPasteEvents: 0,
          totalTypedSqlChars: 140,
        },
        snapshotsByName,
      });

      const parsed = await parseSaveZip(built.zipBytes);
      expect(parsed.integrityValid).toBe(true);

      // Restore into a completely fresh SnapshotManager and advance into N10.
      const restored = new SnapshotManager();
      try {
        restored.importAllSnapshots(parsed.snapshotsByName);
        const s10 = (await restored.openLevel("N10", "initial"))!;
        expect(s10.isForeignKeysEnabled()).toBe(true);
        expect(verifyRowCount(s10, "videojuegos", 3, 3)).toBe(true);
        const check = s10.execute("SELECT titulo FROM videojuegos ORDER BY id ASC;");
        expect(check.results[0]?.values.map((r) => r[0])).toEqual([
          "Celeste",
          "Hades",
          "Hollow Knight",
        ]);
      } finally {
        restored.closeActiveSession();
      }
    } finally {
      mgr.closeActiveSession();
    }
  });
});
