/**
 * @file Static production web bundler with content-hashed cache busting.
 *
 * Pipeline stages:
 * 1. Fingerprint static assets (logo SVG, main CSS, and vendored sql.js runtime)
 *    using 10-char SHA-256 hashes.
 * 2. Bundle `web/src/main.ts` with Bun, injecting `__BUILD_ASSETS__`.
 * 3. Rewrite asset references in `web/index.html` and copy license files to `dist/`.
 */

import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const PROJECT_ROOT = resolve(import.meta.dir, "..");
const WEB_DIR = join(PROJECT_ROOT, "web");
const DIST_DIR = join(PROJECT_ROOT, "dist");

const HASH_LENGTH = 10;
const SQLJS_RUNTIME_FILES = ["sql-wasm.js", "sql-wasm.wasm"] as const;

/** Computes a truncated lowercase hex SHA-256 digest over one or more chunks. */
export function computeShortHash(chunks: ReadonlyArray<Uint8Array | string>): string {
  const hash = createHash("sha256");
  for (const chunk of chunks) {
    hash.update(chunk);
  }
  return hash.digest("hex").slice(0, HASH_LENGTH);
}

/** Inserts a content hash before the file extension (or before `forcedExt`). */
export function versionedFilename(filename: string, hash: string, forcedExt?: string): string {
  if (forcedExt) {
    if (!filename.endsWith(forcedExt)) {
      throw new Error(`File "${filename}" does not end with expected extension "${forcedExt}".`);
    }
    return `${filename.slice(0, -forcedExt.length)}.${hash}${forcedExt}`;
  }
  const dotIdx = filename.lastIndexOf(".");
  if (dotIdx <= 0) {
    return `${filename}.${hash}`;
  }
  return `${filename.slice(0, dotIdx)}.${hash}${filename.slice(dotIdx)}`;
}

/** Applies exact string replacements to an HTML template, throwing if any target is missing. */
export function rewriteIndexHtml(
  html: string,
  replacements: ReadonlyArray<readonly [from: string, to: string]>,
): string {
  let out = html;
  for (const [from, to] of replacements) {
    if (!out.includes(from)) {
      throw new Error(`Missing expected reference "${from}" in HTML template.`);
    }
    out = out.replaceAll(from, to);
  }
  return out;
}

function writeHashedFile(
  srcPath: string,
  destDir: string,
  filename: string,
  forcedExt?: string,
): string {
  const bytes = readFileSync(srcPath);
  const hash = computeShortHash([bytes]);
  const outName = versionedFilename(filename, hash, forcedExt);
  writeFileSync(join(destDir, outName), bytes);
  return outName;
}

/** Executes the full static build into `dist/`. */
export async function buildWeb(): Promise<void> {
  rmSync(DIST_DIR, { recursive: true, force: true });
  const distAssetsDir = join(DIST_DIR, "assets");
  mkdirSync(distAssetsDir, { recursive: true });

  console.log("[1/3] Fingerprinting static logo, stylesheets, and vendored sql.js...");
  const headerLogoFile = writeHashedFile(
    join(WEB_DIR, "assets/logo-aprende-bases-de-datos.svg"),
    distAssetsDir,
    "logo-aprende-bases-de-datos.svg",
  );
  const mainCssFile = writeHashedFile(
    join(WEB_DIR, "styles/main.css"),
    distAssetsDir,
    "main.css",
  );
  const correctorCssFile = writeHashedFile(
    join(WEB_DIR, "styles/corrector.css"),
    distAssetsDir,
    "corrector.css",
  );

  const sqlJsBuffers = SQLJS_RUNTIME_FILES.map((file) => {
    const src = join(WEB_DIR, "vendor/sqljs", file);
    if (!existsSync(src)) {
      throw new Error(`Missing vendored sql.js runtime artifact: ${src}`);
    }
    return { file, bytes: readFileSync(src) };
  });
  const sqlJsDirName = `sqljs-${computeShortHash(sqlJsBuffers.map((entry) => entry.bytes))}`;
  const distSqlJsDir = join(distAssetsDir, sqlJsDirName);
  mkdirSync(distSqlJsDir, { recursive: true });
  for (const entry of sqlJsBuffers) {
    writeFileSync(join(distSqlJsDir, entry.file), entry.bytes);
  }

  const assetManifest = {
    headerLogo: `./assets/${headerLogoFile}`,
    sqlJsScript: `./assets/${sqlJsDirName}/sql-wasm.js`,
    sqlJsWasm: `./assets/${sqlJsDirName}/sql-wasm.wasm`,
  };

  console.log("[2/3] Bundling TypeScript application with Bun...");
  const result = await Bun.build({
    entrypoints: [join(WEB_DIR, "src/main.ts")],
    target: "browser",
    format: "esm",
    minify: true,
    sourcemap: "none",
    define: {
      __BUILD_ASSETS__: JSON.stringify(assetManifest),
    },
  });

  if (!result.success || result.outputs.length === 0) {
    for (const log of result.logs) {
      console.error(log);
    }
    throw new Error("Failed to bundle the web application with Bun.");
  }

  const appJsBytes = new Uint8Array(await result.outputs[0]!.arrayBuffer());
  const appJsFile = versionedFilename("app.js", computeShortHash([appJsBytes]));
  writeFileSync(join(distAssetsDir, appJsFile), appJsBytes);

  const correctorResult = await Bun.build({
    entrypoints: [join(WEB_DIR, "src/corrector/correctorApp.ts")],
    target: "browser",
    format: "esm",
    minify: true,
    sourcemap: "none",
    define: {
      __BUILD_ASSETS__: JSON.stringify(assetManifest),
    },
  });

  if (!correctorResult.success || correctorResult.outputs.length === 0) {
    for (const log of correctorResult.logs) {
      console.error(log);
    }
    throw new Error("Failed to bundle the /corrector app with Bun.");
  }

  const correctorJsBytes = new Uint8Array(await correctorResult.outputs[0]!.arrayBuffer());
  const correctorJsFile = versionedFilename("corrector.js", computeShortHash([correctorJsBytes]));
  writeFileSync(join(distAssetsDir, correctorJsFile), correctorJsBytes);

  console.log("[3/3] Rewriting index.html, corrector routes, and copying license manifests...");
  const rawHtml = readFileSync(join(WEB_DIR, "index.html"), "utf8");
  const versionedHtml = rewriteIndexHtml(rawHtml, [
    ["./assets/main.css", `./assets/${mainCssFile}`],
    ["./assets/sqljs/sql-wasm.js", `./assets/${sqlJsDirName}/sql-wasm.js`],
    ["./assets/app.js", `./assets/${appJsFile}`],
  ]);
  writeFileSync(join(DIST_DIR, "index.html"), versionedHtml);

  const rawCorrectorHtml = readFileSync(join(WEB_DIR, "corrector.html"), "utf8");
  const correctorRootHtml = rewriteIndexHtml(rawCorrectorHtml, [
    ["./assets/main.css", `./assets/${mainCssFile}`],
    ["./assets/corrector.css", `./assets/${correctorCssFile}`],
    ["./assets/sqljs/sql-wasm.js", `./assets/${sqlJsDirName}/sql-wasm.js`],
    ["./assets/corrector.js", `./assets/${correctorJsFile}`],
    ["./assets/logo-aprende-bases-de-datos.svg", `./assets/${headerLogoFile}`],
  ]);
  writeFileSync(join(DIST_DIR, "corrector.html"), correctorRootHtml);

  const distCorrectorDir = join(DIST_DIR, "corrector");
  mkdirSync(distCorrectorDir, { recursive: true });
  const correctorSubdirHtml = rewriteIndexHtml(rawCorrectorHtml, [
    ["./assets/main.css", `../assets/${mainCssFile}`],
    ["./assets/corrector.css", `../assets/${correctorCssFile}`],
    ["./assets/sqljs/sql-wasm.js", `../assets/${sqlJsDirName}/sql-wasm.js`],
    ["./assets/corrector.js", `../assets/${correctorJsFile}`],
    ["./assets/logo-aprende-bases-de-datos.svg", `../assets/${headerLogoFile}`],
    ['href="./"', 'href="../"'],
  ]);
  writeFileSync(join(distCorrectorDir, "index.html"), correctorSubdirHtml);

  cpSync(join(PROJECT_ROOT, "LICENSE"), join(DIST_DIR, "LICENSE"));
  cpSync(join(PROJECT_ROOT, "THIRD_PARTY_LICENSES.md"), join(DIST_DIR, "THIRD_PARTY_LICENSES.md"));

  console.log(
    `Static build complete in ${DIST_DIR} (app=${appJsFile}, corrector=${correctorJsFile}, css=${mainCssFile}, logo=${headerLogoFile}, sqljs=${sqlJsDirName}).`,
  );
}

if (import.meta.main) {
  buildWeb().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
