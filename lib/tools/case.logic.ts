/**
 * Text case transformations. Pure functions, tested.
 */

export type CaseMode =
  | "sentence"
  | "lower"
  | "upper"
  | "title"
  | "capitalized"
  | "alternating"
  | "inverse"
  | "camel"
  | "pascal"
  | "snake"
  | "constant"
  | "kebab"
  | "train"
  | "dot"
  | "path";

export interface CaseStyle {
  key: CaseMode;
  label: string;
  group: "writing" | "code";
  /** One line on when to use it, for the style picker. */
  hint: string;
}

export const CASE_STYLES: CaseStyle[] = [
  { key: "sentence", label: "Sentence case", group: "writing", hint: "Capital at the start of each sentence" },
  { key: "lower", label: "lowercase", group: "writing", hint: "Every letter small" },
  { key: "upper", label: "UPPERCASE", group: "writing", hint: "Every letter capital" },
  { key: "title", label: "Title Case", group: "writing", hint: "Headline style: small words like 'of' stay lowercase" },
  { key: "capitalized", label: "Capitalized Case", group: "writing", hint: "Every word starts with a capital" },
  { key: "alternating", label: "aLtErNaTiNg cAsE", group: "writing", hint: "Mocking-meme style" },
  { key: "inverse", label: "InVeRsE CaSe", group: "writing", hint: "Swaps capitals and small letters" },
  { key: "camel", label: "camelCase", group: "code", hint: "JavaScript and Java variables" },
  { key: "pascal", label: "PascalCase", group: "code", hint: "Class and component names" },
  { key: "snake", label: "snake_case", group: "code", hint: "Python and database columns" },
  { key: "constant", label: "CONSTANT_CASE", group: "code", hint: "Constants and environment variables" },
  { key: "kebab", label: "kebab-case", group: "code", hint: "URLs, CSS classes and file names" },
  { key: "train", label: "Train-Case", group: "code", hint: "HTTP headers such as Content-Type" },
  { key: "dot", label: "dot.case", group: "code", hint: "Config keys and translation keys" },
  { key: "path", label: "path/case", group: "code", hint: "Folder paths and routes" },
];

const CASE_KEYS = new Set<string>(CASE_STYLES.map((s) => s.key));
export function isCaseMode(value: unknown): value is CaseMode {
  return typeof value === "string" && CASE_KEYS.has(value);
}

// Short words that headline style keeps lowercase unless they open or close the title.
const MINOR_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "for", "in", "nor", "of", "on", "or", "per", "the", "to", "up", "via", "vs", "with", "yet", "so",
]);

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

function capitalise(w: string): string {
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

/** Every word starts with a capital; separators (spaces, - _ /) preserved. */
export function toCapitalizedCase(text: string): string {
  return text.replace(WORD, capitalise);
}

/**
 * Headline-style title case: every word capitalised except short articles,
 * conjunctions and prepositions, which stay lowercase unless they open or
 * close the title or follow a colon. Words already in capitals (NASA, UK)
 * are kept as they are, unless the whole text is in capitals.
 */
export function toTitleCase(text: string): string {
  const matches = [...text.matchAll(WORD)];
  // In text typed all in capitals, capital words are not acronyms.
  const keepCaps = /\p{Ll}/u.test(text);
  let out = "";
  let last = 0;
  matches.forEach((m, i) => {
    const start = m.index ?? 0;
    const w = m[0];
    const before = text.slice(last, start);
    const afterBreak = i === 0 || /[:.!?\n—–]\s*$/.test(before);
    const nextIdx = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    const beforeBreak = i === matches.length - 1 || /^[^\p{L}\p{N}]*[:.!?\n—–]/u.test(text.slice(start + w.length, nextIdx));
    let word: string;
    if (keepCaps && w.length > 1 && w === w.toUpperCase() && /\p{L}/u.test(w)) word = w;
    else if (!afterBreak && !beforeBreak && MINOR_WORDS.has(w.toLowerCase())) word = w.toLowerCase();
    else word = capitalise(w);
    out += before + word;
    last = start + w.length;
  });
  return out + text.slice(last);
}

/** First letter of every sentence capitalised and the rest lowercased; a lone "i" becomes "I". */
export function toSentenceCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^\s*|[.!?]\s+|\n\s*)(\p{Ll})/gu, (_m, lead: string, ch: string) => lead + ch.toUpperCase())
    .replace(/(^|[^\p{L}\p{N}'’])i(?=$|[^\p{L}\p{N}])/gu, "$1I");
}

/** Every other letter capital, starting small; spaces and symbols do not count. */
export function toAlternatingCase(text: string): string {
  let n = 0;
  return text.replace(/\p{L}/gu, (ch) => (n++ % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase()));
}

export function toInverseCase(text: string): string {
  return text.replace(/\p{L}/gu, (ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()));
}

/**
 * Splits text into words for programming cases. Breaks on spaces and symbols
 * and also inside camelCase and PascalCase ("userID" → user, ID;
 * "XMLHttpRequest" → XML, Http, Request), so code names convert cleanly.
 * Apostrophes inside a word are dropped ("don't" → dont).
 */
export function splitWords(text: string): string[] {
  return text
    .replace(/['’]/g, "")
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, "$1 $2")
    .replace(/(\p{N})(\p{Lu})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 0);
}

function joinWords(text: string, sep: string, shape: (w: string, i: number) => string): string {
  return splitWords(text).map(shape).join(sep);
}

/** Converts one line or block; programming cases are applied line by line so lists stay lists. */
function perLine(text: string, fn: (line: string) => string): string {
  return text
    .split("\n")
    .map((line) => fn(line))
    .join("\n");
}

export function toCamelCase(text: string): string {
  return perLine(text, (l) => joinWords(l, "", (w, i) => (i === 0 ? w.toLowerCase() : capitalise(w))));
}

export function toPascalCase(text: string): string {
  return perLine(text, (l) => joinWords(l, "", capitalise));
}

export function toSnakeCase(text: string): string {
  return perLine(text, (l) => joinWords(l, "_", (w) => w.toLowerCase()));
}

export function toConstantCase(text: string): string {
  return perLine(text, (l) => joinWords(l, "_", (w) => w.toUpperCase()));
}

export function toKebabCase(text: string): string {
  return perLine(text, (l) => joinWords(l, "-", (w) => w.toLowerCase()));
}

export function toTrainCase(text: string): string {
  return perLine(text, (l) => joinWords(l, "-", capitalise));
}

export function toDotCase(text: string): string {
  return perLine(text, (l) => joinWords(l, ".", (w) => w.toLowerCase()));
}

export function toPathCase(text: string): string {
  return perLine(text, (l) => joinWords(l, "/", (w) => w.toLowerCase()));
}

export function convertCase(text: string, mode: CaseMode): string {
  switch (mode) {
    case "upper":
      return text.toUpperCase();
    case "lower":
      return text.toLowerCase();
    case "title":
      return toTitleCase(text);
    case "capitalized":
      return toCapitalizedCase(text);
    case "sentence":
      return toSentenceCase(text);
    case "alternating":
      return toAlternatingCase(text);
    case "inverse":
      return toInverseCase(text);
    case "camel":
      return toCamelCase(text);
    case "pascal":
      return toPascalCase(text);
    case "snake":
      return toSnakeCase(text);
    case "constant":
      return toConstantCase(text);
    case "kebab":
      return toKebabCase(text);
    case "train":
      return toTrainCase(text);
    case "dot":
      return toDotCase(text);
    case "path":
      return toPathCase(text);
  }
}
