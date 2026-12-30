/**
 * Application-wide configuration, branding metadata, and static asset URL resolution.
 *
 * Asset paths default to local relative paths for development and are overridden
 * at build time via the injected `__BUILD_ASSETS__` global with content hashes.
 */

/** Paths to static runtime assets required by the web shell and SQLite WASM engine. */
export interface BuiltAssetPaths {
  readonly headerLogo: string;
  readonly sqlJsScript: string;
  readonly sqlJsWasm: string;
  readonly thirdPartyLicenses: string;
}

/** Optional build-time asset map injected by `scripts/build-web.ts`. */
declare const __BUILD_ASSETS__: Partial<BuiltAssetPaths> | undefined;

const DEFAULT_ASSETS: BuiltAssetPaths = {
  headerLogo: "./assets/logo-aprende-bases-de-datos.svg",
  sqlJsScript: "./assets/sqljs/sql-wasm.js",
  sqlJsWasm: "./assets/sqljs/sql-wasm.wasm",
  thirdPartyLicenses: "./THIRD_PARTY_LICENSES.md",
};

const RESOLVED_ASSETS: BuiltAssetPaths =
  typeof __BUILD_ASSETS__ !== "undefined" && __BUILD_ASSETS__
    ? { ...DEFAULT_ASSETS, ...__BUILD_ASSETS__ }
    : DEFAULT_ASSETS;

/** Static branding, authorship, licensing, and resolved runtime asset configuration. */
export const APP_CONFIG = {
  title: "Aprende Bases de Datos",
  authorName: "Miguel Páramos",
  authorUrl: "https://www.miguelparamos.com",
  copyrightYear: 2026,
  licenseName: "GNU GPLv3",
  licenseUrl: "https://www.gnu.org/licenses/gpl-3.0.html",
  licenses: {
    gplv3: "https://www.gnu.org/licenses/gpl-3.0.html",
    mit: "https://opensource.org/license/mit",
    publicDomain: "https://www.sqlite.org/copyright.html",
  },
  repoUrl: "https://github.com/MParamos/AprendeBasesDeDatos",
  contactEmail: "hola@miguelparamos.com",
  bgVideoUrl: "/video/fondowebcomprimido.mp4",
  logoUrl: "/img/mparamos%20logo%20vectorial.svg",
  maxSaveZipBytes: 16 * 1024 * 1024,
  assets: RESOLVED_ASSETS,
} as const;

/**
 * Resolves a relative asset path against `document.baseURI` so resources load
 * identically whether hosted at the domain root or under a nested subpath.
 */
export function resolveRelativeAsset(relativePath: string): string {
  return new URL(relativePath, document.baseURI).toString();
}
