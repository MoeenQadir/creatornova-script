/**
 * Keyword density — counts single words and 2-3 word phrases, with optional
 * English stop-word filtering. Density = occurrences ÷ total words × 100.
 */

export const STOP_WORDS = new Set(
  (
    "a about above after again against all am an and any are as at be because been before being below between both but by " +
    "can could did do does doing down during each few for from further had has have having he her here hers herself him " +
    "himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other " +
    "our ours ourselves out over own same she should so some such than that the their theirs them themselves then there " +
    "these they this those through to too under until up very was we were what when where which while who whom why will " +
    "with would you your yours yourself yourselves also may might must shall us"
  ).split(" "),
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) ?? []).map((w) => w.replace(/['’]/g, "'"));
}

export interface KeywordRow {
  phrase: string;
  count: number;
  density: number; // percent of total words, 2 decimals
}

export interface DensityResult {
  totalWords: number;
  uniqueWords: number;
  rows: KeywordRow[];
}

export interface DensityOptions {
  size: 1 | 2 | 3;
  ignoreStopWords: boolean;
  minCount: number;
  limit: number;
}

export function analyzeDensity(text: string, options: DensityOptions): DensityResult {
  const words = tokenize(text);
  const total = words.length;
  const counts = new Map<string, number>();
  const unique = new Set(words);

  for (let i = 0; i + options.size <= total; i++) {
    const slice = words.slice(i, i + options.size);
    if (options.ignoreStopWords) {
      // A phrase may contain stop words in the middle, but must not start or end with one.
      if (STOP_WORDS.has(slice[0]) || STOP_WORDS.has(slice[slice.length - 1])) continue;
    }
    const key = slice.join(" ");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const rows = [...counts.entries()]
    .filter(([, count]) => count >= options.minCount)
    .map(([phrase, count]) => ({
      phrase,
      count,
      density: total === 0 ? 0 : Math.round((count / total) * 10000) / 100,
    }))
    .sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase))
    .slice(0, options.limit);

  return { totalWords: total, uniqueWords: unique.size, rows };
}

/** Density band guidance — a rule of thumb, not a ranking factor. */
export function densityNote(density: number): string {
  if (density >= 4) return "Very high — reads as repetitive; consider varying the wording.";
  if (density >= 2.5) return "High — check the text still reads naturally.";
  return "Normal range.";
}
