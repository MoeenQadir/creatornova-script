/**
 * Lorem ipsum placeholder text generation. Deterministic when an RNG is
 * injected, so output shape is covered by tests.
 */

const WORDS = [
  "lorem", "ipsum", "dolor", "sit", "amet", "consectetur", "adipiscing", "elit",
  "sed", "do", "eiusmod", "tempor", "incididunt", "ut", "labore", "et", "dolore",
  "magna", "aliqua", "enim", "ad", "minim", "veniam", "quis", "nostrud",
  "exercitation", "ullamco", "laboris", "nisi", "aliquip", "ex", "ea", "commodo",
  "consequat", "duis", "aute", "irure", "in", "reprehenderit", "voluptate",
  "velit", "esse", "cillum", "fugiat", "nulla", "pariatur", "excepteur", "sint",
  "occaecat", "cupidatat", "non", "proident", "sunt", "culpa", "qui", "officia",
  "deserunt", "mollit", "anim", "id", "est", "laborum",
];

const STANDARD_OPENING =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";

export interface LoremOptions {
  paragraphs: number;
  startWithLorem: boolean;
}

/** One sentence of `wordCount` words, capitalised and full-stop terminated. */
function sentence(wordCount: number, rng: () => number): string {
  const words: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    words.push(WORDS[Math.floor(rng() * WORDS.length)]);
  }
  const s = words.join(" ");
  return s.charAt(0).toUpperCase() + s.slice(1) + ".";
}

export function generateLorem(
  options: LoremOptions,
  rng: () => number = Math.random,
): string {
  const paragraphs = Math.max(1, Math.min(10, Math.floor(options.paragraphs)));
  const out: string[] = [];

  for (let p = 0; p < paragraphs; p++) {
    if (p === 0 && options.startWithLorem) {
      const extra = sentence(8 + Math.floor(rng() * 7), rng);
      out.push(`${STANDARD_OPENING} ${extra}`);
    } else {
      const sentenceCount = 3 + Math.floor(rng() * 3); // 3–5 sentences
      const parts: string[] = [];
      for (let s = 0; s < sentenceCount; s++) {
        parts.push(sentence(8 + Math.floor(rng() * 7), rng)); // 8–14 words
      }
      out.push(parts.join(" "));
    }
  }

  return out.join("\n\n");
}
