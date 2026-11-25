/**
 * File-batch helpers — ZIP path sanitising, the bulk rename engine,
 * collision-safe name uniquing and text-file merging. Pure functions.
 * zip/unzip bytes are handled with fflate in the browser components.
 */

/** Makes an entry path safe for a zip: no drives, no traversal, no leading slashes. */
export function sanitizeEntryPath(path: string): string {
  const parts = path
    .replace(/\\/g, "/")
    .replace(/^[A-Za-z]:/, "")
    .split("/")
    .filter((p) => p !== "" && p !== "." && p !== "..");
  const clean = parts.join("/");
  return clean || "file";
}

export interface RenameRules {
  find: string;
  replace: string;
  prefix: string;
  suffix: string;
  caseMode: "keep" | "lower" | "upper";
  useIndex: boolean;
  startIndex: number;
  pad: number;
  newExt: string; // "" keeps the original extension (case-preserved)
}

/** Splits "a.b.c.txt" into { base: "a.b.c", ext: "txt" }; hidden files keep their dot. */
export function splitName(name: string): { base: string; ext: string } {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return { base: name, ext: "" };
  return { base: name.slice(0, dot), ext: name.slice(dot + 1) };
}

/** Applies the rename rules to one file name. `index` is 0-based file order. */
export function buildRename(name: string, rules: RenameRules, index: number): string {
  const { base, ext } = splitName(name);

  let b = base;
  if (rules.caseMode === "lower") b = b.toLowerCase();
  if (rules.caseMode === "upper") b = b.toUpperCase();
  if (rules.find) b = b.split(rules.find).join(rules.replace);
  b = (rules.prefix + b) as string;

  let numbered = b;
  if (rules.useIndex) {
    const pad = Math.max(1, Math.min(8, rules.pad));
    numbered = `${b}-${String(rules.startIndex + index).padStart(pad, "0")}`;
  }
  const final = numbered + rules.suffix;

  const outExt = rules.newExt.trim() !== "" ? rules.newExt.replace(/^\.+/, "") : ext;
  return outExt ? `${final}.${outExt}` : final;
}

/** Resolves name collisions with -2, -3 … suffixes (case-insensitive). */
export function uniquify(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of names) {
    if (!seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      out.push(name);
      continue;
    }
    const { base, ext } = splitName(name);
    let n = 2;
    let candidate = ext ? `${base}-2.${ext}` : `${base}-2`;
    while (seen.has(candidate.toLowerCase())) {
      n++;
      candidate = ext ? `${base}-${n}.${ext}` : `${base}-${n}`;
    }
    seen.add(candidate.toLowerCase());
    out.push(candidate);
  }
  return out;
}

export type MergeSeparator = "newline" | "blank" | "custom";

/** Joins file texts; every file's trailing whitespace is trimmed first. */
export function mergeTexts(texts: string[], separator: MergeSeparator, custom: string): string {
  if (texts.length === 0) throw new Error("Add at least one text file.");
  const trimmed = texts.map((t) => t.replace(/\s+$/, "").replace(/^\s+/, ""));
  switch (separator) {
    case "newline":
      return trimmed.join("\n");
    case "blank":
      return trimmed.join("\n\n");
    case "custom":
      return trimmed.join(custom);
  }
}

/** Detects whether a name looks like an ordered fragment (used in the UI hint). */
export function looksNumbered(name: string): boolean {
  return /\d{2,}/.test(splitName(name).base);
}
