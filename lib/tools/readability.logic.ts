/**
 * Readability analysis — Flesch Reading Ease and Flesch–Kincaid grade level.
 * Syllables are counted with the standard vowel-group heuristic, which is
 * approximate for unusual words; the tool says so on the page.
 */

export interface ReadabilityResult {
  words: number;
  sentences: number;
  syllables: number;
  /** Share of words with 3 or more syllables, 0–100. */
  longWordPct: number;
  avgWordsPerSentence: number;
  avgSyllablesPerWord: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  level: string;
  suggestions: string[];
}

const VOWEL_GROUP = /[aeiouy]+/g;

/** Approximate syllable count for one word (vowel groups, silent-e rule). */
export function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (clean === "") return 0;
  if (clean.length <= 3) return 1;
  const groups = clean.match(VOWEL_GROUP)?.length ?? 0;
  let count = groups;
  // Silent trailing "e" (but not "-le" after a consonant, e.g. "table").
  if (clean.endsWith("e") && !clean.endsWith("le")) count -= 1;
  return Math.max(1, count);
}

function readingLevel(ease: number): string {
  if (ease >= 90) return "Very easy — 5th grade";
  if (ease >= 80) return "Easy — 6th grade";
  if (ease >= 70) return "Fairly easy — 7th grade";
  if (ease >= 60) return "Standard — 8th–9th grade";
  if (ease >= 50) return "Fairly difficult — 10th–12th grade";
  if (ease >= 30) return "Difficult — college level";
  return "Very difficult — graduate level";
}

export function analyzeReadability(text: string): ReadabilityResult {
  const words = text.split(/\s+/).filter((w) => w !== "");
  if (words.length < 10) {
    throw new Error("Enter at least 10 words — readability scores are meaningless on shorter text.");
  }
  const sentences = text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s !== "").length;
  const sentenceCount = Math.max(1, sentences);
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const longWords = words.filter((w) => countSyllables(w) >= 3).length;
  const longWordPct = (longWords / words.length) * 100;
  const avgWordsPerSentence = words.length / sentenceCount;
  const avgSyllablesPerWord = syllables / words.length;
  const fleschReadingEase =
    206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord;
  const fleschKincaidGrade =
    0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;
  const suggestions: string[] = [];
  if (avgWordsPerSentence > 20) {
    suggestions.push(
      `Sentences average ${avgWordsPerSentence.toFixed(1)} words — splitting long sentences is the fastest way to raise readability.`,
    );
  }
  if (avgSyllablesPerWord > 1.7) {
    suggestions.push(
      "Words average more than 1.7 syllables — shorter, everyday words will lower the grade level.",
    );
  }
  if (fleschKincaidGrade > 12) {
    suggestions.push(
      "The grade level is above 12 — for a general audience, aim for grade 8 or below.",
    );
  }
  if (suggestions.length === 0) {
    suggestions.push("No major issues: sentence length and word length are both in a readable range.");
  }
  return {
    words: words.length,
    sentences: sentenceCount,
    syllables,
    longWordPct,
    avgWordsPerSentence,
    avgSyllablesPerWord,
    fleschReadingEase,
    fleschKincaidGrade,
    level: readingLevel(fleschReadingEase),
    suggestions,
  };
}
