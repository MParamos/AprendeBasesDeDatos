/**
 * Unit tests for `web/src/ui/html.ts`.
 */

import { describe, expect, test } from "bun:test";
import { escapeHtml } from "../../web/src/ui/html";

describe("escapeHtml", () => {
  test("escapes &, <, >, double quotes, and single quotes while preserving Unicode", () => {
    expect(escapeHtml(`& < > " '`)).toBe("&amp; &lt; &gt; &quot; &#39;");
    expect(escapeHtml(`<img src='x' onerror="alert('XSS')">&`)).toBe(
      "&lt;img src=&#39;x&#39; onerror=&quot;alert(&#39;XSS&#39;)&quot;&gt;&amp;",
    );
    expect(escapeHtml("Susana Torio — 4º ESO")).toBe("Susana Torio — 4º ESO");
    expect(escapeHtml("")).toBe("");
  });
});
