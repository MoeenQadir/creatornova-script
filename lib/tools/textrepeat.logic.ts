/** Repeats a piece of text a chosen number of times. */

export type RepeatSeparator = "none" | "space" | "newline" | "blank-line" | "comma" | "custom";

export const REPEAT_MAX_COUNT = 100_000;
export const REPEAT_MAX_OUTPUT = 5_000_000;

export interface RepeatOptions {
  count: number;
  separator: RepeatSeparator;
  /** Used when separator is "custom". Supports \n, \t and \\ escapes. */
  custom: string;
  /** Put "1. ", "2. " and so on in front of each copy. */
  numbered: boolean;
}

export function unescapeSeparator(s: string): string {
  return s.replace(/\\(n|t|\\)/g, (_, c: string) => (c === "n" ? "\n" : c === "t" ? "\t" : "\\"));
}

export function separatorText(o: Pick<RepeatOptions, "separator" | "custom">): string {
  switch (o.separator) {
    case "none": return "";
    case "space": return " ";
    case "newline": return "\n";
    case "blank-line": return "\n\n";
    case "comma": return ", ";
    case "custom": return unescapeSeparator(o.custom);
  }
}

export function repeatProblem(text: string, o: RepeatOptions): string | null {
  if (text === "") return null;
  if (!Number.isInteger(o.count) || o.count < 1) return "Enter a whole number of repeats, 1 or more.";
  if (o.count > REPEAT_MAX_COUNT) return `Repeat up to ${REPEAT_MAX_COUNT.toLocaleString("en-US")} times.`;
  if (outputLength(text, o) > REPEAT_MAX_OUTPUT) return `The result would be longer than ${REPEAT_MAX_OUTPUT.toLocaleString("en-US")} characters. Use fewer repeats or shorter text.`;
  return null;
}

/** The exact length of the output, computed without building it. */
export function outputLength(text: string, o: RepeatOptions): number {
  const sep = separatorText(o).length;
  let total = text.length * o.count + sep * Math.max(0, o.count - 1);
  if (o.numbered) {
    // "N. " in front of every copy: digits of N plus two characters.
    for (let d = 1, from = 1; from <= o.count; d++, from *= 10) {
      const to = Math.min(o.count, from * 10 - 1);
      total += (to - from + 1) * (d + 2);
    }
  }
  return total;
}

export function repeatText(text: string, o: RepeatOptions): string {
  if (text === "") return "";
  const problem = repeatProblem(text, o);
  if (problem) throw new Error(problem);
  const sep = separatorText(o);
  if (!o.numbered) return Array.from({ length: o.count }, () => text).join(sep);
  return Array.from({ length: o.count }, (_, i) => `${i + 1}. ${text}`).join(sep);
}
