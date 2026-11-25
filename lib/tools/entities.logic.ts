/**
 * HTML entity encode/decode — named basics plus numeric references.
 * Pure functions, tested.
 */

const NAMED_ENCODE: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const NAMED_DECODE: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

export function encodeEntities(
  text: string,
  mode: "basic" | "all" = "basic",
): string {
  let out = text.replace(/[&<>"']/g, (c) => NAMED_ENCODE[c]);
  if (mode === "all") {
    // Non-ASCII → decimal numeric references.
    out = out.replace(/[^\x00-\x7F]/g, (c) => `&#${c.codePointAt(0)};`);
  }
  return out;
}

export function decodeEntities(text: string): string {
  return text
    .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (m) => NAMED_DECODE[m])
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)));
}
