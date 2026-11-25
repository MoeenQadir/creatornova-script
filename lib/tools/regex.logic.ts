/**
 * Regex testing — build, validate and enumerate matches safely.
 * Pure functions, tested.
 */

export const REGEX_FLAGS = ["g", "i", "m", "s", "u", "y"] as const;

export type RegexFlag = (typeof REGEX_FLAGS)[number];

export function validFlags(flags: string): flags is string {
  return /^[gimsuy]*$/.test(flags) && new Set(flags).size === flags.length;
}

export interface RegexMatch {
  value: string;
  index: number;
  groups: (string | null)[];
}

export interface RegexTestResult {
  matches: RegexMatch[];
  total: number;
  truncated: boolean;
  error: string | null;
}

/** Runs the pattern and collects up to `limit` matches. Never throws. */
export function testRegex(
  pattern: string,
  flags: string,
  text: string,
  limit = 200,
): RegexTestResult {
  const base: RegexTestResult = { matches: [], total: 0, truncated: false, error: null };
  if (pattern === "") return base;

  let re: RegExp;
  try {
    if (!validFlags(flags)) throw new Error("invalid flags");
    re = new RegExp(pattern, flags);
  } catch (e) {
    return { ...base, error: (e as Error).message };
  }

  const matches: RegexMatch[] = [];
  let total = 0;
  let truncated = false;

  if (!re.global) {
    const m = re.exec(text);
    if (m) {
      total = 1;
      matches.push({
        value: m[0],
        index: m.index,
        groups: m.slice(1) as (string | null)[],
      });
    }
  } else {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      total += 1;
      if (matches.length < limit) {
        matches.push({
          value: m[0],
          index: m.index,
          groups: m.slice(1) as (string | null)[],
        });
      } else {
        truncated = true;
      }
      if (m.index === re.lastIndex) re.lastIndex += 1; // zero-length match guard
    }
  }

  return { matches, total, truncated, error: null };
}

/** Number of capture groups declared in the pattern (top-level, naive). */
export function countGroups(pattern: string): number {
  const stripped = pattern
    .replace(/\\./g, "0")
    // Named groups first — a bare (?< … ) rule would otherwise eat their "(".
    .replace(/\(\?<[a-zA-Z]+>/g, "(")
    .replace(/\(\?[:=!]/g, "0");
  let depth = 0;
  let count = 0;
  for (const c of stripped) {
    if (c === "(") {
      depth += 1;
      if (depth === 1) count += 1;
    } else if (c === ")") depth = Math.max(0, depth - 1);
  }
  return count;
}
