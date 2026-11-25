/**
 * Morse code translator — International Morse (ITU-R M.1677-1) letters,
 * digits and common punctuation, both directions.
 *
 * Format: letters are separated by a single space, words by " / ".
 */

export const MORSE_TABLE: Record<string, string> = {
  a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.", g: "--.", h: "....", i: "..",
  j: ".---", k: "-.-", l: ".-..", m: "--", n: "-.", o: "---", p: ".--.", q: "--.-", r: ".-.",
  s: "...", t: "-", u: "..-", v: "...-", w: ".--", x: "-..-", y: "-.--", z: "--..",
  "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-", "5": ".....",
  "6": "-....", "7": "--...", "8": "---..", "9": "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "'": ".----.", "!": "-.-.--", "/": "-..-.",
  "(": "-.--.", ")": "-.--.-", "&": ".-...", ":": "---...", ";": "-.-.-.", "=": "-...-",
  "+": ".-.-.", "-": "-....-", _: "..--.-", '"': ".-..-.", $: "...-..-", "@": ".--.-.",
};

const REVERSE: Record<string, string> = Object.fromEntries(Object.entries(MORSE_TABLE).map(([k, v]) => [v, k]));

export interface MorseEncodeResult {
  morse: string;
  skipped: string[];
}

export function textToMorse(text: string): MorseEncodeResult {
  const skipped = new Set<string>();
  const words = text
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const letters: string[] = [];
      for (const ch of word) {
        const code = MORSE_TABLE[ch];
        if (code) letters.push(code);
        else skipped.add(ch);
      }
      return letters.join(" ");
    })
    .filter((w) => w !== "");
  return { morse: words.join(" / "), skipped: [...skipped] };
}

export interface MorseDecodeResult {
  text: string;
  unknown: string[];
}

/** Accepts "." "-" and the common lookalikes (• · _ –) with " " and "/" separators. */
export function morseToText(morse: string): MorseDecodeResult {
  const normalised = morse
    .replace(/[•·∙]/g, ".")
    .replace(/[_–—−]/g, "-")
    .trim();
  const unknown = new Set<string>();
  const words = normalised
    .split(/\s*\/\s*|\s{3,}|\n+/)
    .map((w) => w.trim())
    .filter(Boolean)
    .map((word) =>
      word
        .split(/\s+/)
        .map((code) => {
          const ch = REVERSE[code];
          if (ch === undefined) {
            unknown.add(code);
            return "?";
          }
          return ch.toUpperCase();
        })
        .join(""),
    );
  return { text: words.join(" "), unknown: [...unknown] };
}

export function looksLikeMorse(input: string): boolean {
  const t = input.trim();
  return t !== "" && /^[.\-_•·–—/\s]+$/.test(t);
}

/**
 * Timing for audio playback in "units" (PARIS standard): dot 1, dash 3,
 * gap inside a letter 1, between letters 3, between words 7.
 * Returns alternating [onUnits, offUnits] pairs.
 */
export function morseTiming(morse: string): Array<{ on: boolean; units: number }> {
  const out: Array<{ on: boolean; units: number }> = [];
  const words = morse.split(/\s*\/\s*/).filter(Boolean);
  words.forEach((word, wi) => {
    const letters = word.trim().split(/\s+/);
    letters.forEach((letter, li) => {
      [...letter].forEach((sym, si) => {
        if (sym !== "." && sym !== "-") return;
        out.push({ on: true, units: sym === "." ? 1 : 3 });
        if (si < letter.length - 1) out.push({ on: false, units: 1 });
      });
      if (li < letters.length - 1) out.push({ on: false, units: 3 });
    });
    if (wi < words.length - 1) out.push({ on: false, units: 7 });
  });
  return out;
}

/** Duration of one dot in ms at the given words-per-minute (PARIS = 50 units). */
export function unitMs(wpm: number): number {
  return 1200 / Math.max(1, wpm);
}
