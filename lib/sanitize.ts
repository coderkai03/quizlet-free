/**
 * Conservative HTML sanitizer for user-pasted content (term_html, definition_html).
 * Allowlist of tags; strip scripts, event handlers, and unknown attributes.
 * Safe to run in both Node and browser.
 */
const ALLOWED_TAGS = new Set([
  "b", "strong", "i", "em", "u", "br", "p", "span", "ul", "ol", "li", "sub", "sup",
]);

export function sanitizeHtml(html: string): string {
  if (!html || typeof html !== "string") return "";
  let out = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, "")
    .replace(/\s*javascript:\s*/gi, "");
  // Replace every tag: allowlist keeps tag name only (no attrs); others stripped
  out = out.replace(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi, (full, tagName) => {
    const tag = tagName.toLowerCase();
    if (ALLOWED_TAGS.has(tag)) return full.startsWith("</") ? `</${tag}>` : `<${tag}>`;
    return "";
  });
  return out.trim();
}

/** Plain text from HTML (strip all tags). */
export function htmlToText(html: string): string {
  if (!html || typeof html !== "string") return "";
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
