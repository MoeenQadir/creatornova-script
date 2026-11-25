/**
 * Local password generation using the browser's crypto engine
 * (crypto.getRandomValues) with rejection sampling, so every character is
 * uniformly random (no modulo bias). A custom randomInt hook keeps the
 * generator testable.
 */

import { EFF_LARGE_WORDLIST } from "./effWordlist";

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** Leave out characters that are easy to misread: 0 O o 1 l I | and quotes. */
  excludeSimilar?: boolean;
  /** Make sure every selected set appears at least once (most sign-up forms ask for this). */
  requireEach?: boolean;
}

/** Characters people confuse when reading a password aloud or from paper. */
export const SIMILAR_CHARS = "0Oo1lI|";

const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/",
} as const;

function selectedSets(options: PasswordOptions): string[] {
  const keys = (["lower", "upper", "digits", "symbols"] as const).filter((k) => options[k]);
  return keys.map((k) =>
    options.excludeSimilar ? Array.from(SETS[k]).filter((c) => !SIMILAR_CHARS.includes(c)).join("") : SETS[k],
  );
}

export function buildCharset(options: PasswordOptions): string {
  return selectedSets(options).join("");
}

export function validatePasswordOptions(options: PasswordOptions): void {
  if (!Number.isInteger(options.length) || options.length < 4 || options.length > 128) {
    throw new Error("Length must be between 4 and 128 characters.");
  }
  if (buildCharset(options).length === 0) {
    throw new Error("Select at least one character set.");
  }
}

/** Default randomness source: crypto-quality, rejection-sampled. */
export function defaultRandomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let x = 0;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % maxExclusive;
}

/**
 * Generate a password where every character is drawn uniformly from the
 * combined pool of the selected sets.
 */
export function generatePassword(
  options: PasswordOptions,
  randomInt: (maxExclusive: number) => number = defaultRandomInt,
): string {
  validatePasswordOptions(options);
  const charset = buildCharset(options);
  const draw = () => {
    let password = "";
    for (let i = 0; i < options.length; i++) password += charset[randomInt(charset.length)];
    return password;
  };
  const sets = selectedSets(options);
  if (!options.requireEach || sets.length > options.length) return draw();
  const complete = (pw: string) => sets.every((set) => Array.from(pw).some((c) => set.includes(c)));
  // Redraw until every set is present: the result stays uniform over all valid passwords.
  for (let attempt = 0; attempt < 200; attempt++) {
    const pw = draw();
    if (complete(pw)) return pw;
  }
  // Only reached with a broken random source: place one character from each set.
  const chars = Array.from(draw());
  sets.forEach((set, i) => {
    chars[i] = set[randomInt(set.length)];
  });
  return chars.join("");
}

/** Rough time to guess a password with this much entropy at `guessesPerSecond` (half the space on average). */
export function crackTimeLabel(bits: number, guessesPerSecond = 1e10): string {
  const seconds = 2 ** Math.max(0, bits - 1) / guessesPerSecond;
  if (seconds < 1) return "less than a second";
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`;
  if (seconds < 86400 * 365) return `${Math.round(seconds / 86400)} days`;
  const years = seconds / (86400 * 365);
  if (years < 1000) return `${Math.round(years)} years`;
  if (years < 1e6) return `${Math.round(years / 1000)} thousand years`;
  if (years < 1e9) return `${Math.round(years / 1e6)} million years`;
  if (years < 13.8e9) return `${Math.round(years / 1e9)} billion years`;
  return "longer than the age of the universe";
}

/** Entropy in bits assuming uniform random draws over the pool size. */
export function estimateEntropyBits(options: PasswordOptions): number {
  const charset = buildCharset(options);
  if (charset.length === 0) return 0;
  return options.length * Math.log2(charset.length);
}

export function strengthLabel(bits: number): string {
  if (bits < 40) return "Weak";
  if (bits < 60) return "Fair";
  if (bits < 80) return "Strong";
  return "Very strong";
}

/** Passphrase words: the EFF large word list (7,772 plain lowercase words, about 12.9 bits each). */
export const PASSPHRASE_WORDS: readonly string[] = EFF_LARGE_WORDLIST;

export interface PassphraseOptions {
  words: number;
  separator: string;
  capitalize: boolean;
  includeNumber: boolean;
}

const PASSPHRASE_SEPARATORS = ["-", "_", " ", "."] as const;

/** Generate a memorable passphrase from the built-in word list. */
export function generatePassphrase(
  options: PassphraseOptions,
  randomInt: (maxExclusive: number) => number = defaultRandomInt,
): string {
  if (!Number.isInteger(options.words) || options.words < 3 || options.words > 10) {
    throw new Error("Passphrase must be 3 to 10 words.");
  }
  if (!(PASSPHRASE_SEPARATORS as readonly string[]).includes(options.separator)) {
    throw new Error("Separator must be -, _, a space or a dot.");
  }
  const picked: string[] = [];
  for (let i = 0; i < options.words; i++) {
    let word = PASSPHRASE_WORDS[randomInt(PASSPHRASE_WORDS.length)];
    if (options.capitalize) word = word.charAt(0).toUpperCase() + word.slice(1);
    picked.push(word);
  }
  let phrase = picked.join(options.separator);
  if (options.includeNumber) phrase += randomInt(10).toString();
  return phrase;
}

/** Entropy of a passphrase: words × log2(word-list size), plus 3.3 bits for a digit. */
export function passphraseEntropyBits(options: PassphraseOptions): number {
  const bits = options.words * Math.log2(PASSPHRASE_WORDS.length);
  return bits + (options.includeNumber ? Math.log2(10) : 0);
}
