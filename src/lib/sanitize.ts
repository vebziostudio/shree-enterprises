import sanitizeHtml from "sanitize-html";

/**
 * Strips all HTML tags, scripts, event handlers, and unsafe protocols server-side.
 */
export function sanitizePlainText(input: string): string {
  return sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();
}

/**
 * Allows only strictly safe inline formatting tags for rich admin descriptions.
 */
export function sanitizeSafeHtml(input: string): string {
  return sanitizeHtml(input, {
    allowedTags: ["b", "strong", "em", "i", "br", "ul", "li", "p"],
    allowedAttributes: {},
    disallowedTagsMode: "discard",
  }).trim();
}

/**
 * Creates a clean word-boundary excerpt without cutting words mid-sentence.
 */
export function cleanWordExcerpt(text: string, maxChars = 140): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  const slice = clean.slice(0, maxChars);
  const lastSpace = slice.lastIndexOf(" ");
  const boundary = lastSpace > Math.floor(maxChars * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${boundary.replace(/[,.;:–-]+$/, "")}…`;
}

/**
 * Converts heading copy into a stable lowercase anchor ID.
 */
export function toHeadingId(text: string, prefix?: string): string {
  const slug = text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  const base = slug || "section";
  return prefix ? `${prefix}-${base}` : base;
}
