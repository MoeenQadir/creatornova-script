/**
 * JSON validation, statistics and minification. Pure functions, tested.
 */

export interface JsonStats {
  objects: number;
  arrays: number;
  keys: number;
  strings: number;
  numbers: number;
  booleans: number;
  nulls: number;
  maxDepth: number;
}

export interface JsonParseOk {
  valid: true;
  value: unknown;
  stats: JsonStats;
}

export interface JsonParseErr {
  valid: false;
  error: string;
  /** Human hint pointing at the failure position when the parser reports one. */
  position: string | null;
}

export type JsonParseResult = JsonParseOk | JsonParseErr;

function walk(value: unknown, depth: number, stats: JsonStats): void {
  stats.maxDepth = Math.max(stats.maxDepth, depth);
  if (value === null) {
    stats.nulls += 1;
    return;
  }
  if (Array.isArray(value)) {
    stats.arrays += 1;
    for (const item of value) walk(item, depth + 1, stats);
    return;
  }
  if (typeof value === "object") {
    stats.objects += 1;
    for (const v of Object.values(value as Record<string, unknown>)) {
      stats.keys += 1;
      walk(v, depth + 1, stats);
    }
    return;
  }
  if (typeof value === "string") stats.strings += 1;
  else if (typeof value === "number") stats.numbers += 1;
  else if (typeof value === "boolean") stats.booleans += 1;
}

export function parseJson(text: string): JsonParseResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    const msg = (e as Error).message;
    const posMatch = /position (\d+)/.exec(msg);
    let position: string | null = null;
    if (posMatch) {
      const idx = Number(posMatch[1]);
      const line = text.slice(0, idx).split("\n").length;
      const col = idx - (text.lastIndexOf("\n", idx - 1) + 1) + 1;
      position = `near line ${line}, column ${col}`;
    }
    return { valid: false, error: msg, position };
  }

  const stats: JsonStats = {
    objects: 0,
    arrays: 0,
    keys: 0,
    strings: 0,
    numbers: 0,
    booleans: 0,
    nulls: 0,
    maxDepth: 0,
  };
  walk(value, 1, stats);
  return { valid: true, value, stats };
}

export function minifyJson(text: string): {
  minified: string;
  originalBytes: number;
  minifiedBytes: number;
} {
  const parsed = parseJson(text);
  if (!parsed.valid) throw new Error(parsed.error);
  const minified = JSON.stringify(parsed.value);
  return {
    minified,
    originalBytes: new TextEncoder().encode(text).length,
    minifiedBytes: new TextEncoder().encode(minified).length,
  };
}

export function formatJson(text: string, indent = 2): string {
  const parsed = parseJson(text);
  if (!parsed.valid) throw new Error(parsed.error);
  return JSON.stringify(parsed.value, null, indent);
}
