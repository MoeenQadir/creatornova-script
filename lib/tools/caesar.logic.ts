/** Caesar, ROT13 and Atbash ciphers for the letters A to Z. Everything else is left as typed. */

export const ALPHABET_SIZE = 26;
export const TEXT_MAX = 100_000;

/** Any whole number folded into 0 to 25, so -3 means 23 and 29 means 3. */
export function normalizeShift(shift: number): number {
  return ((Math.trunc(shift) % ALPHABET_SIZE) + ALPHABET_SIZE) % ALPHABET_SIZE;
}

function mapLetters(text: string, fn: (index: number) => number): string {
  let out = "";
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    if (c >= 65 && c <= 90) out += String.fromCharCode(65 + fn(c - 65));
    else if (c >= 97 && c <= 122) out += String.fromCharCode(97 + fn(c - 97));
    else out += ch;
  }
  return out;
}

/** Moves each letter `shift` places forward. Use a negative shift, or `decode`, to go back. */
export function caesar(text: string, shift: number, decode = false): string {
  const k = normalizeShift(decode ? -shift : shift);
  return mapLetters(text, (i) => (i + k) % ALPHABET_SIZE);
}

export function rot13(text: string): string {
  return caesar(text, 13);
}

/** A becomes Z, B becomes Y and so on. Applying it twice gives the original text. */
export function atbash(text: string): string {
  return mapLetters(text, (i) => ALPHABET_SIZE - 1 - i);
}

export function countLetters(text: string): number {
  let n = 0;
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) n += 1;
  }
  return n;
}

/** How often each letter appears in English text, in percent. */
export const ENGLISH_FREQUENCY = [
  8.167, 1.492, 2.782, 4.253, 12.702, 2.228, 2.015, 6.094, 6.966, 0.153, 0.772, 4.025, 2.406, 6.749, 7.507, 1.929, 0.095, 5.987, 6.327, 9.056, 2.758, 0.978, 2.36, 0.15, 1.974, 0.074,
];

/** Chi-squared distance between the letter counts of the text and English. Lower reads more like English. */
export function englishScore(text: string): number {
  const counts = new Array<number>(ALPHABET_SIZE).fill(0);
  let total = 0;
  for (const ch of text) {
    const c = ch.toLowerCase().charCodeAt(0);
    if (c >= 97 && c <= 122) {
      counts[c - 97] += 1;
      total += 1;
    }
  }
  if (total === 0) return Infinity;
  let score = 0;
  for (let i = 0; i < ALPHABET_SIZE; i += 1) {
    const expected = (ENGLISH_FREQUENCY[i] / 100) * total;
    score += (counts[i] - expected) ** 2 / expected;
  }
  return score;
}

export interface Candidate {
  /** The shift that was undone, 1 to 25. */
  shift: number;
  text: string;
  score: number;
}

/** Every possible decoding of a Caesar-shifted text, from shift 1 to 25. */
export function bruteForce(text: string): Candidate[] {
  const out: Candidate[] = [];
  for (let shift = 1; shift < ALPHABET_SIZE; shift += 1) {
    const decoded = caesar(text, shift, true);
    out.push({ shift, text: decoded, score: englishScore(decoded) });
  }
  return out;
}

/** Enough letters for the frequency guess to be worth showing. */
export const MIN_LETTERS_TO_RANK = 25;

/** The shift whose decoding looks most like English, or null when the text is too short to judge. */
export function bestShift(text: string): number | null {
  if (countLetters(text) < MIN_LETTERS_TO_RANK) return null;
  const all = bruteForce(text);
  return all.reduce((best, c) => (c.score < best.score ? c : best)).shift;
}
