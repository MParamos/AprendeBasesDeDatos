/**
 * Unit tests for `scripts/build-web.ts` and container deployment invariants.
 */

import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { computeShortHash, rewriteIndexHtml, versionedFilename } from "../../scripts/build-web";
import { APP_CONFIG } from "../../web/src/config";

const PROJECT_ROOT = resolve(import.meta.dir, "../..");

describe("build-web and container invariants", () => {
  test("computeShortHash emits deterministic 10-char lowercase hex", () => {
    const h1 = computeShortHash(["relational model"]);
    const h2 = computeShortHash(["relational model"]);
    const h3 = computeShortHash(["relational model!"]);
    expect(h1).toMatch(/^[a-f0-9]{10}$/);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  test("versionedFilename handles simple and compound extensions", () => {
    expect(versionedFilename("app.js", "1234567890")).toBe("app.1234567890.js");
    expect(versionedFilename("main.css", "abcdef0123")).toBe("main.abcdef0123.css");
    expect(versionedFilename("save.sqlite.gz", "deadbeef00", ".sqlite.gz")).toBe(
      "save.deadbeef00.sqlite.gz",
    );
    expect(() => versionedFilename("file.txt", "1234567890", ".sqlite.gz")).toThrow();
  });

  test("rewriteIndexHtml replaces all web/index.html placeholders and throws when missing", () => {
    const rawHtml = readFileSync(join(PROJECT_ROOT, "web/index.html"), "utf8");
    const rewritten = rewriteIndexHtml(rawHtml, [
      ["./assets/main.css", "./assets/main.1111111111.css"],
      ["./assets/sqljs/sql-wasm.js", "./assets/sqljs-3333333333/sql-wasm.js"],
      ["./assets/app.js", "./assets/app.2222222222.js"],
    ]);

    expect(rewritten).toContain("./assets/main.1111111111.css");
    expect(rewritten).toContain("./assets/sqljs-3333333333/sql-wasm.js");
    expect(rewritten).toContain("./assets/app.2222222222.js");
    expect(rewritten).not.toContain('"./assets/app.js"');
    expect(() => rewriteIndexHtml(rawHtml, [["./assets/missing.js", "./assets/x.js"]])).toThrow();
  });

  test("vendored sql.js manifest matches exact SHA-256 digests on disk", () => {
    const vendorDir = join(PROJECT_ROOT, "web/vendor/sqljs");
    const manifestPath = join(vendorDir, "manifest.json");
    expect(existsSync(manifestPath)).toBe(true);
    expect(existsSync(join(vendorDir, "LICENSE"))).toBe(true);

    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      version: string;
      files: Record<string, string>;
    };
    expect(manifest.version).toBe("1.17.0");
    for (const [file, expectedHex] of Object.entries(manifest.files)) {
      const bytes = readFileSync(join(vendorDir, file));
      const actualHex = createHash("sha256").update(bytes).digest("hex");
      expect(actualHex).toBe(expectedHex);
    }
  });

  test("APP_CONFIG fallback asset path references the custom database logo", () => {
    expect(APP_CONFIG.assets.headerLogo).toContain("logo-aprende-bases-de-datos");
    expect(APP_CONFIG.repoUrl).toBe("https://github.com/MParamos/AprendeBasesDeDatos");
  });

  test("Dockerfile and docker-compose.yml forbid npm and host port exposure", () => {
    const dockerfile = readFileSync(join(PROJECT_ROOT, "Dockerfile"), "utf8");
    const dockerfileCode = dockerfile.replace(/^\s*#.*$/gm, "");
    const compose = readFileSync(join(PROJECT_ROOT, "docker-compose.yml"), "utf8");

    expect(dockerfileCode).not.toMatch(/\bnpm\b|\bnpx\b/);
    expect(dockerfileCode).toContain("bun install --frozen-lockfile");
    expect(dockerfileCode).toContain("nginx:1.27-alpine");

    expect(compose).not.toMatch(/^\s*ports:/m);
    expect(compose).toContain('expose:');
    expect(compose).toContain('"80"');
    expect(compose).toContain("proxy_network");
  });
});
