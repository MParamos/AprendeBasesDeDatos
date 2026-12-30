/**
 * Shared HTML escaping utility for safe template rendering across all UI components.
 */

/**
 * Escapes HTML special characters (including single quotes) to prevent XSS
 * when interpolating dynamic text into DOM strings or attributes.
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
