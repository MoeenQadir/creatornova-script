/**
 * Text statistics — pure functions, unit-tested in tests/tools.test.ts.
 */

export interface WordStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  /** Whole minutes, assuming 200 words per minute; 0 for empty text. */
  readingMinutes: number;
}

export function wordStats(text: string): WordStats {
  const trimmed = text.trim();

  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, "").length;

  const sentences = trimmed
    ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length
    : 0;

  const paragraphs = trimmed
    ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length
    : 0;

  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));

  return { words, characters, charactersNoSpaces, sentences, paragraphs, readingMinutes };
}

/* ---------- keyword density + sentence-length analysis ---------- */

/** Compact stopword list for density analysis (English). */
export const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "been", "but", "by", "can", "did",
  "do", "for", "from", "had", "has", "have", "he", "her", "his", "how", "i",
  "if", "in", "into", "is", "it", "its", "my", "no", "not", "of", "on", "or",
  "our", "she", "so", "than", "that", "the", "their", "them", "then", "there",
  "these", "they", "this", "to", "up", "was", "we", "were", "what", "when",
  "which", "who", "why", "will", "with", "you", "your",
]);

export interface DensityRow {
  phrase: string;
  count: number;
  density: number;
}

function wordsOf(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9']+/g) ?? []).filter(Boolean);
}

/** Top keyword and 2-word phrase densities. Density is the share of all
 *  single words, so a 2-word phrase can pass 100%. */
export function keywordDensity(
  text: string,
  opts?: { excludeStopwords?: boolean; topN?: number },
): DensityRow[] {
  const topN = opts?.topN ?? 12;
  const exclude = opts?.excludeStopwords ?? true;
  const words = wordsOf(text);
  const total = words.length;
  if (total === 0) return [];
  const single = exclude ? words.filter((w) => !STOPWORDS.has(w)) : words;

  const unigrams = new Map<string, number>();
  for (const w of single) unigrams.set(w, (unigrams.get(w) ?? 0) + 1);

  const bigrams = new Map<string, number>();
  const filteredPairs = exclude
    ? words.map((w) => (STOPWORDS.has(w) ? null : w))
    : words;
  for (let i = 0; i < filteredPairs.length - 1; i++) {
    const a = filteredPairs[i];
    const b = filteredPairs[i + 1];
    if (a === null || b === null) continue;
    const phrase = `${a} ${b}`;
    bigrams.set(phrase, (bigrams.get(phrase) ?? 0) + 1);
  }

  const rows: DensityRow[] = [...unigrams.entries()]
    .filter(([, c]) => c > 1)
    .map(([phrase, count]) => ({ phrase, count, density: (count / total) * 100 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, topN);

  const phraseRows: DensityRow[] = [...bigrams.entries()]
    .filter(([, c]) => c > 1)
    .map(([phrase, count]) => ({ phrase, count, density: ((count * 2) / total) * 100 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, Math.max(4, Math.round(topN / 2)));

  return [...rows, ...phraseRows].sort((a, b) => b.count - a.count).slice(0, topN + 4);
}

export interface SentenceStats {
  lengths: number[];
  buckets: { label: string; count: number }[];
  average: number;
  longest: string;
}

const BUCKET_EDGES = [1, 5, 10, 15, 20, 30, Number.POSITIVE_INFINITY];

/** Sentence count per length bucket + the longest sentence, for the
 *  writing-rhythm view. */
export function sentenceStats(text: string): SentenceStats {
  const sentences = text
    .split(/(?<=[.!?])["')\]]*\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const lengths = sentences.map((s) => (s.match(/\S+/g) ?? []).length).filter((n) => n > 0);
  const buckets: { label: string; count: number }[] = [];
  for (let i = 0; i < BUCKET_EDGES.length - 1; i++) {
    const lo = BUCKET_EDGES[i];
    const hi = BUCKET_EDGES[i + 1];
    const label = i === 0 ? `1–${hi}` : hi === Number.POSITIVE_INFINITY ? `${lo}+` : `${lo}–${hi}`;
    buckets.push({ label, count: lengths.filter((n) => n >= lo && n <= hi).length });
  }
  let longest = "";
  let max = 0;
  for (const s of sentences) {
    const n = (s.match(/\S+/g) ?? []).length;
    if (n > max) {
      max = n;
      longest = s;
    }
  }
  const average = lengths.length ? Math.round((lengths.reduce((a, b) => a + b, 0) / lengths.length) * 10) / 10 : 0;
  return { lengths, buckets, average, longest };
}

/** Speaking time at ~150 words per minute. */
export function speakingMinutes(words: number): number {
  return words === 0 ? 0 : Math.max(1, Math.ceil(words / 150));
}

// GSM 03.38: the characters a plain SMS can carry at 7 bits each. Anything
// else (Urdu, Arabic, emoji, curly quotes) switches the whole message to
// UCS-2, which fits far fewer characters per text.
const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXTENDED = "^{}\\[~]|€\f";

export interface SmsInfo {
  encoding: "GSM-7" | "Unicode";
  /** Length as the network counts it (extended GSM characters count twice). */
  units: number;
  parts: number;
  perPart: number;
  /** Units left before the next part starts. */
  remaining: number;
}

/** How many SMS messages a text needs, as phone networks count them. */
export function smsInfo(text: string): SmsInfo {
  let gsm = true;
  let units = 0;
  for (const ch of text) {
    if (GSM_BASIC.includes(ch)) units += 1;
    else if (GSM_EXTENDED.includes(ch)) units += 2;
    else {
      gsm = false;
      break;
    }
  }
  if (!gsm) {
    // UCS-2 counts UTF-16 code units, so an emoji takes two.
    units = text.length;
  }
  const single = gsm ? 160 : 70;
  const multi = gsm ? 153 : 67;
  if (units === 0) return { encoding: gsm ? "GSM-7" : "Unicode", units: 0, parts: 0, perPart: single, remaining: single };
  const parts = units <= single ? 1 : Math.ceil(units / multi);
  const perPart = parts === 1 ? single : multi;
  return { encoding: gsm ? "GSM-7" : "Unicode", units, parts, perPart, remaining: parts * perPart - units };
}

export interface PlatformLimit {
  label: string;
  max: number;
  unit: "characters" | "words";
  note?: string;
}

/** Common length limits people write against. */
export const PLATFORM_LIMITS: PlatformLimit[] = [
  { label: "X (Twitter) post", max: 280, unit: "characters", note: "X counts every link as 23 characters." },
  { label: "Google search title", max: 60, unit: "characters", note: "Longer titles are usually cut off with …" },
  { label: "Meta description", max: 160, unit: "characters" },
  { label: "Instagram caption", max: 2200, unit: "characters" },
  { label: "LinkedIn post", max: 3000, unit: "characters" },
  { label: "YouTube title", max: 100, unit: "characters" },
  { label: "Facebook ad primary text", max: 125, unit: "characters", note: "Longer text is hidden behind See more." },
  { label: "Short essay", max: 500, unit: "words" },
];
