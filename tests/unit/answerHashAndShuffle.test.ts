/**
 * Unit tests for pure synchronous SHA-256 hashing (`answerHash.ts`) and
 * non-mutating Fisher-Yates shuffling (`shuffle.ts`).
 */

import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  hashAnomalyCellSelection,
  hashConceptChoice,
  sha256HexSync,
  verifyAnomalyCellSelection,
  verifyConceptChoice,
} from "../../web/src/domain/answerHash";
import { shuffleArray } from "../../web/src/domain/shuffle";

describe("answerHash (pure sync SHA-256)", () => {
  test("matches node:crypto SHA-256 across empty, ASCII, Unicode, and multi-block inputs", () => {
    const samples = [
      "",
      "abc",
      "abd-v1:choice:N01:n01-p1:file",
      "Bases de Datos — Reglas de Codd · Réseaux",
      "x".repeat(256),
      "SQLite 🚀 0123456789 ".repeat(20),
    ];
    for (const s of samples) {
      const expected = createHash("sha256").update(s, "utf8").digest("hex");
      expect(sha256HexSync(s)).toBe(expected);
    }
  });

  test("verifies concept choices and order-invariant anomaly cell sets", () => {
    const choiceHash = hashConceptChoice("N01", "n01-p1", "file");
    expect(choiceHash).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyConceptChoice("N01", "n01-p1", "file", choiceHash)).toBe(true);
    expect(verifyConceptChoice("N01", "n01-p1", "db", choiceHash)).toBe(false);
    expect(verifyConceptChoice("N01", "n01-p1", null, choiceHash)).toBe(false);

    const anomalyHash = hashAnomalyCellSelection("N05", ["r2-c4", "r1-c4", "r1-c4"]);
    expect(verifyAnomalyCellSelection("N05", ["r1-c4", "r2-c4"], anomalyHash)).toBe(true);
    expect(verifyAnomalyCellSelection("N05", ["r2-c4", "r1-c4"], anomalyHash)).toBe(true);
    expect(verifyAnomalyCellSelection("N05", ["r1-c4"], anomalyHash)).toBe(false);
  });
});

describe("shuffleArray", () => {
  test("preserves elements without mutating input and supports deterministic RNG", () => {
    const original = ["a", "b", "c", "d", "e"] as const;
    const seq = [0.1, 0.9, 0.4, 0.2];
    let idx = 0;
    const seededRng = () => seq[idx++ % seq.length]!;

    const out = shuffleArray(original, seededRng);
    expect(original).toEqual(["a", "b", "c", "d", "e"]);
    expect([...out].sort()).toEqual([...original].sort());
    expect(out.length).toBe(original.length);
  });
});
