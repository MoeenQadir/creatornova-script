/**
 * URL slug generation — lowercase, diacritics stripped, separators
 * normalised. Pure functions, tested.
 */

export type SlugSeparator = "-" | "_";

/** Remove diacritics via Unicode NFD decomposition. */
export function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function slugify(text: string, separator: SlugSeparator = "-"): string {
  return (
    stripAccents(text)
      .toLowerCase()
      // Keep latin letters, digits and spaces; everything else → separator.
      .replace(/[^a-z0-9]+/g, separator)
      // Collapse repeated separators ("—" produced by punctuation runs).
      .replace(new RegExp(`\\${separator}{2,}`, "g"), separator)
      .replace(new RegExp(`^\\${separator}+|\\${separator}+$`, "g"), "")
  );
}
