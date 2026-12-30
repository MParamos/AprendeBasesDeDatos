/**
 * Architectural boundary tests enforcing that `web/src/domain/` remains strictly pure.
 *
 * Guarantees zero imports from UI, i18n, engine, levels, session, or corrector modules,
 * and forbids references to browser globals (`window`, `document`, `localStorage`, `sessionStorage`).
 */

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const DOMAIN_DIR = resolve(import.meta.dir, "../../web/src/domain");

const FORBIDDEN_IMPORT_PATTERNS = [
  /from\s+["'](?:\.\.?\/)+i18n(?:\/|["'])/,
  /from\s+["'](?:\.\.?\/)+ui(?:\/|["'])/,
  /from\s+["'](?:\.\.?\/)+engine(?:\/|["'])/,
  /from\s+["'](?:\.\.?\/)+levels(?:\/|["'])/,
  /from\s+["'](?:\.\.?\/)+session(?:\/|["'])/,
  /from\s+["'](?:\.\.?\/)+corrector(?:\/|["'])/,
];

const FORBIDDEN_BROWSER_GLOBALS = [
  /\bwindow\b/,
  /\bdocument\b/,
  /\blocalStorage\b/,
  /\bsessionStorage\b/,
];

function collectTsFiles(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      files.push(...collectTsFiles(full));
    } else if (entry.endsWith(".ts")) {
      files.push(full);
    }
  }
  return files;
}

describe("domain layer purity boundary", () => {
  test("domain modules contain zero impure layer imports or browser globals", () => {
    const files = collectTsFiles(DOMAIN_DIR);
    expect(files.length).toBeGreaterThanOrEqual(2);

    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const pattern of FORBIDDEN_IMPORT_PATTERNS) {
        expect(pattern.test(source), `Forbidden import ${pattern} found in ${file}`).toBe(false);
      }

      // Strip block and line comments before checking runtime identifier references.
      const withoutComments = source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      for (const globalPattern of FORBIDDEN_BROWSER_GLOBALS) {
        expect(
          globalPattern.test(withoutComments),
          `Forbidden browser global ${globalPattern} found in ${file}`,
        ).toBe(false);
      }
    }
  });
});
