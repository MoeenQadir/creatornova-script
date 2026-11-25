/**
 * Word and phrase frequency. Splits text into words (letters and digits,
 * keeping inner apostrophes), counts them, and ranks the result.
 */

export const MAX_FREQ_CHARS = 2_000_000;

/** Common English function words, hidden when "skip common words" is on. */
export const STOP_WORDS: ReadonlySet<string> = new Set(
  (
    "a about above after again against all am an and any are aren't as at be because been before being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's will with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves"
  ).split(" "),
);

export interface FreqOptions {
  ignoreCase: boolean;
  /** Words shorter than this are skipped (single words only). */
  minLength: number;
  skipStopWords: boolean;
  skipNumbers: boolean;
  /** 1 for single words, 2 for two-word phrases, 3 for three-word phrases. */
  phraseLength: 1 | 2 | 3;
  /** Rows with fewer uses than this are hidden. */
  minCount: number;
  /** Largest number of rows to return. */
  limit: number;
}

export interface FreqRow {
  rank: number;
  term: string;
  count: number;
  /** Share of all counted terms, in percent. */
  percent: number;
}

export interface FreqResult {
  rows: FreqRow[];
  /** Words in the text before any filter. */
  totalWords: number;
  /** Different words in the text before any filter. */
  uniqueWords: number;
  /** Average word length in letters and digits. */
  averageLength: number;
  /** Terms left after the filters, before the row limit. */
  matchingTerms: number;
  /** Terms counted after the filters (the base for the percentages). */
  countedTerms: number;
}

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

export function tokenize(text: string): string[] {
  return (text.match(WORD) ?? []).map((w) => w.replace(/’/g, "'"));
}

const isNumber = (w: string) => /^\p{N}+$/u.test(w);
const wordLength = (w: string) => w.replace(/'/g, "").length;

export function wordFrequency(text: string, o: FreqOptions): FreqResult {
  const raw = tokenize(text);
  const words = o.ignoreCase ? raw.map((w) => w.toLowerCase()) : raw;
  const unique = new Set(words);
  const lettersTotal = words.reduce((n, w) => n + wordLength(w), 0);
  const stop = (w: string) => STOP_WORDS.has(w.toLowerCase());

  const counts = new Map<string, number>();
  let counted = 0;
  const add = (term: string) => {
    counts.set(term, (counts.get(term) ?? 0) + 1);
    counted++;
  };

  if (o.phraseLength === 1) {
    for (const w of words) {
      if (wordLength(w) < o.minLength) continue;
      if (o.skipNumbers && isNumber(w)) continue;
      if (o.skipStopWords && stop(w)) continue;
      add(w);
    }
  } else {
    const n = o.phraseLength;
    for (let i = 0; i + n <= words.length; i++) {
      const gram = words.slice(i, i + n);
      if (o.skipNumbers && gram.some(isNumber)) continue;
      // A phrase that starts or ends on a common word ("of the", "and then") is rarely worth showing.
      if (o.skipStopWords && (stop(gram[0]) || stop(gram[n - 1]))) continue;
      add(gram.join(" "));
    }
  }

  const all = [...counts.entries()].filter(([, c]) => c >= Math.max(1, o.minCount));
  all.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const limit = Math.max(1, Math.min(1000, Math.floor(o.limit)));
  const rows: FreqRow[] = all.slice(0, limit).map(([term, count], i) => ({
    rank: i + 1,
    term,
    count,
    percent: counted === 0 ? 0 : (count / counted) * 100,
  }));
  return {
    rows,
    totalWords: words.length,
    uniqueWords: unique.size,
    averageLength: words.length === 0 ? 0 : lettersTotal / words.length,
    matchingTerms: all.length,
    countedTerms: counted,
  };
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function frequencyToCsv(rows: FreqRow[]): string {
  return ["Rank,Term,Count,Percent", ...rows.map((r) => `${r.rank},${csvCell(r.term)},${r.count},${r.percent.toFixed(2)}`)].join("\n");
}
