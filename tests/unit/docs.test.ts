/**
 * Unit tests for the static GitHub Pages documentation under `docs/`.
 *
 * Verifies English default redirect in `docs/index.html`, 1-to-1 file parity
 * across `docs/en/`, `docs/es/`, and `docs/fr/`, ES/EN/FR flag-button switcher
 * links, zero broken local links/assets, absence of generic placeholder names,
 * and presence of `.nojekyll` and GPLv3 `LICENSE`.
 */

import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const PROJECT_ROOT = join(import.meta.dir, "../..");
const DOCS_ROOT = join(PROJECT_ROOT, "docs");
const DOC_LANGS = ["en", "es", "fr"] as const;
const FORBIDDEN_GENERIC_NAMES = [
  "Juan Pérez",
  "María García",
  "John Doe",
  "Jane Smith",
  "Jean Dupont",
] as const;

describe("GitHub Pages documentation (docs/)", () => {
  test("docs/index.html redirects by default to English and .nojekyll + LICENSE exist", () => {
    expect(existsSync(join(DOCS_ROOT, ".nojekyll"))).toBe(true);
    expect(existsSync(join(PROJECT_ROOT, "LICENSE"))).toBe(true);
    expect(readFileSync(join(PROJECT_ROOT, "LICENSE"), "utf8")).toContain("GNU GENERAL PUBLIC LICENSE");

    const rootIndex = readFileSync(join(DOCS_ROOT, "index.html"), "utf8");
    expect(rootIndex).toContain("url=en/index.html");
    expect(rootIndex).toContain('href="en/index.html"');
    expect(rootIndex).toContain('href="es/index.html"');
    expect(rootIndex).toContain('href="fr/index.html"');
  });

  test("en/, es/, and fr/ have exact 1-to-1 page parity matching all 9 required pages", () => {
    const pagesByLang = DOC_LANGS.map((lang) =>
      readdirSync(join(DOCS_ROOT, lang))
        .filter((file) => file.endsWith(".html"))
        .sort(),
    );

    expect(pagesByLang[0]).toEqual(pagesByLang[1]);
    expect(pagesByLang[1]).toEqual(pagesByLang[2]);

    const expectedPages = [
      "about.html",
      "architecture.html",
      "contact.html",
      "corrector-guide.html",
      "deployment.html",
      "index.html",
      "legal.html",
      "student-guide.html",
      "troubleshooting.html",
    ];
    expect(pagesByLang[0]).toEqual(expectedPages);
  });

  test("every documentation page has zero broken links/assets, valid flag switchers, and humorous examples only", () => {
    const entries: Array<{ path: string; page: string | null }> = [
      { path: join(DOCS_ROOT, "index.html"), page: null },
      ...DOC_LANGS.flatMap((lang) =>
        readdirSync(join(DOCS_ROOT, lang))
          .filter((file) => file.endsWith(".html"))
          .map((file) => ({ path: join(DOCS_ROOT, lang, file), page: file })),
      ),
    ];

    for (const entry of entries) {
      const html = readFileSync(entry.path, "utf8");
      for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
        const target = match[1]!;
        if (
          target.startsWith("http://") ||
          target.startsWith("https://") ||
          target.startsWith("mailto:") ||
          target.startsWith("#")
        ) {
          continue;
        }
        const resolved = resolve(dirname(entry.path), target);
        expect(existsSync(resolved), `Broken link "${target}" in ${entry.path}`).toBe(true);
      }

      for (const forbidden of FORBIDDEN_GENERIC_NAMES) {
        expect(html.includes(forbidden), `Forbidden generic name "${forbidden}" in ${entry.path}`).toBe(false);
      }

      if (entry.page) {
        expect(html).toContain(`href="../es/${entry.page}"`);
        expect(html).toContain(`href="../en/${entry.page}"`);
        expect(html).toContain(`href="../fr/${entry.page}"`);
        expect(html).toContain("flag-es");
        expect(html).toContain("flag-en");
        expect(html).toContain("flag-fr");
        expect(html).toContain('href="../css/style.css"');
        expect(html).toContain('src="../js/docs.js"');
      }
    }
  });

  test("docs/js/docs.js injects trilingual no-AI integrity banner styled by docs/css/style.css", () => {
    const docsJs = readFileSync(join(DOCS_ROOT, "js/docs.js"), "utf8");
    const docsCss = readFileSync(join(DOCS_ROOT, "css/style.css"), "utf8");

    expect(docsJs).toContain("docsIntegrityBanner");
    expect(docsJs).toContain("sin usar IA");
    expect(docsJs).toContain("without using AI");
    expect(docsJs).toContain("sans IA");
    expect(docsJs).toContain("Miguel");
    expect(docsCss).toContain(".docs-integrity-banner");
  });
});
