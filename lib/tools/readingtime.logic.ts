/** Word counts and reading, speaking and listening times. */

export interface ReadingSpeed {
  id: string;
  label: string;
  wpm: number;
  hint: string;
}

export const READING_SPEEDS: ReadingSpeed[] = [
  { id: "slow", label: "Slow reader", wpm: 150, hint: "Careful reading, or reading in a second language" },
  { id: "average", label: "Average adult", wpm: 238, hint: "Silent reading of non-fiction, from a 2019 review of 190 studies" },
  { id: "fast", label: "Fast reader", wpm: 300, hint: "Confident readers skimming familiar material" },
  { id: "aloud", label: "Reading aloud", wpm: 183, hint: "Average oral reading rate for adults" },
  { id: "speech", label: "Speaking or presenting", wpm: 130, hint: "A relaxed talk, usually 125 to 150 words per minute" },
];

export const WORDS_PER_PAGE = 250;

export interface TextCounts {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
}

/** A word is any run of non-space characters that contains a letter or a digit. */
export function countText(text: string): TextCounts {
  const tokens = text.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t));
  const sentences = (text.match(/[^.!?…]+[.!?…]+(?=\s|$)|[^.!?…\s][^.!?…]*$/gu) ?? []).filter((s) => /[\p{L}\p{N}]/u.test(s)).length;
  const paragraphs = text.split(/\n\s*\n/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length;
  return {
    words: tokens.length,
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, "").length,
    sentences,
    paragraphs,
  };
}

export function readingSeconds(words: number, wpm: number): number {
  if (!(words > 0) || !(wpm > 0)) return 0;
  return Math.round((words / wpm) * 60);
}

/** "45 sec", "4 min 12 sec" or "1 h 5 min". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s} sec`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
  return r > 0 ? `${m} min ${r} sec` : `${m} min`;
}

/** The "5 min read" label used on blog posts: rounded up, never below 1. */
export function readTimeBadge(totalSeconds: number): string {
  return `${Math.max(1, Math.ceil(totalSeconds / 60))} min read`;
}

export function pagesToWords(pages: number, wordsPerPage = WORDS_PER_PAGE): number {
  return Math.round(Math.max(0, pages) * Math.max(0, wordsPerPage));
}

export function readingProblem(words: number, wpm: number): string | null {
  if (!Number.isFinite(words) || words < 0) return "Enter a word count of zero or more.";
  if (words > 100_000_000) return "That is more words than this tool handles.";
  if (!Number.isFinite(wpm) || wpm < 20 || wpm > 2000) return "Enter a reading speed between 20 and 2,000 words per minute.";
  return null;
}
