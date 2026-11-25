/**
 * Line-oriented text operations: dedupe, reverse, sort, find & replace.
 * All pure functions over arrays/strings, tested.
 */

/** Normalise CRLF/CR to LF once, up front. */
export function normalizeLines(input: string): string[] {
  return input.replace(/\r\n?/g, "\n").split("\n");
}

export type DuplicateMode = "exact" | "caseInsensitive" | "trimThenCompare";

export interface DedupeResult {
  lines: string[];
  removed: number;
}

export function removeDuplicateLines(
  input: string,
  mode: DuplicateMode = "exact",
): DedupeResult {
  const lines = normalizeLines(input);
  const seen = new Set<string>();
  const out: string[] = [];

  const keyFor = (line: string): string => {
    switch (mode) {
      case "exact":
        return line;
      case "caseInsensitive":
        return line.toLowerCase();
      case "trimThenCompare":
        return line.trim().toLowerCase();
    }
  };

  for (const line of lines) {
    const key = keyFor(line);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(line);
    }
  }

  return { lines: out, removed: lines.length - out.length };
}

export function reverseText(input: string): string {
  // Extended grapheme-safe where Intl.Segmenter exists (all modern browsers);
  // falls back to code units so behaviour is documented, never hidden.
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
    return [...seg.segment(input)].map((s) => s.segment).reverse().join("");
  }
  return [...input].reverse().join("");
}

/** Reverse word order, not the characters inside words. */
export function reverseWordOrder(input: string): string {
  return normalizeLines(input)
    .map((line) => line.split(/\s+/).filter(Boolean).reverse().join(" "))
    .join("\n");
}

export type SortMode = "alphaAsc" | "alphaDesc" | "lengthAsc" | "lengthDesc" | "numericAsc" | "numericDesc" | "shuffle" | "reverseOrder";

export interface SortOptions {
  caseSensitive: boolean;
}

function collator(caseSensitive: boolean): Intl.Collator {
  return new Intl.Collator("en", {
    sensitivity: caseSensitive ? "variant" : "accent",
  });
}

export function sortLines(
  input: string,
  mode: SortMode,
  options: SortOptions = { caseSensitive: false },
): string[] {
  const lines = normalizeLines(input);
  const cmp = collator(options.caseSensitive);

  const sorted = [...lines];
  switch (mode) {
    case "alphaAsc":
      sorted.sort((a, b) => cmp.compare(a, b));
      break;
    case "alphaDesc":
      sorted.sort((a, b) => cmp.compare(b, a));
      break;
    case "lengthAsc":
      sorted.sort((a, b) => a.length - b.length || cmp.compare(a, b));
      break;
    case "lengthDesc":
      sorted.sort((a, b) => b.length - a.length || cmp.compare(a, b));
      break;
    case "numericAsc":
      sorted.sort((a, b) => Number(a) - Number(b));
      break;
    case "numericDesc":
      sorted.sort((a, b) => Number(b) - Number(a));
      break;
    case "reverseOrder":
      sorted.reverse();
      break;
    case "shuffle":
      for (let i = sorted.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
      }
      break;
  }
  return sorted;
}

export interface ReplaceResult {
  text: string;
  occurrences: number;
}

/** Literal find & replace (not regex — literal is the safer default). */
export function findReplace(
  input: string,
  find: string,
  replaceWith: string,
  caseSensitive: boolean,
): ReplaceResult {
  if (find.length === 0) {
    return { text: input, occurrences: 0 };
  }

  const flags = caseSensitive ? "g" : "gi";
  const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(escaped, flags);
  const matches = input.match(re);

  return {
    text: input.replace(re, replaceWith),
    occurrences: matches ? matches.length : 0,
  };
}
