/**
 * Unit tests for `web/src/ui/footer.ts`.
 */

import { describe, expect, test } from "bun:test";
import { APP_CONFIG } from "../../web/src/config";
import { I18nStore } from "../../web/src/i18n/i18nStore";
import { buildGameFooterHtml } from "../../web/src/ui/footer";

describe("shared footer renderer", () => {
  test("includes authorship, GPLv3, repo link, third-party credits, flags, Umami, and contact across ES/EN/FR", () => {
    const htmlEs = buildGameFooterHtml(new I18nStore("?lang=es"));
    expect(htmlEs).toContain('class="footer-inner"');
    expect(htmlEs).toContain(APP_CONFIG.authorName);
    expect(htmlEs).toContain(APP_CONFIG.logoUrl);
    expect(htmlEs).toContain(APP_CONFIG.licenseUrl);
    expect(htmlEs).toContain(APP_CONFIG.repoUrl);
    expect(htmlEs).toContain("SQLite");
    expect(htmlEs).toContain("sql.js");
    expect(htmlEs).toContain("fflate");
    expect(htmlEs).toContain("Umami");
    expect(htmlEs).toContain('class="lang-selector"');
    expect(htmlEs).toContain(`mailto:${APP_CONFIG.contactEmail}`);
    expect(htmlEs).toContain("Código fuente (Git)");

    const htmlEn = buildGameFooterHtml(new I18nStore("?lang=en"));
    expect(htmlEn).toContain("Source code (Git)");
    expect(htmlEn).toContain("Found a bug or have questions?");

    const htmlFr = buildGameFooterHtml(new I18nStore("?lang=fr"));
    expect(htmlFr).toContain("Code source (Git)");
    expect(htmlFr).toContain("Un bug ou une question ?");
  });
});
