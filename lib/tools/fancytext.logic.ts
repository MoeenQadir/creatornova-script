/**
 * Fancy text: re-maps letters and digits to Unicode look-alikes
 * (Mathematical Alphanumeric Symbols, enclosed letters, full-width and so on).
 * The result is ordinary text made of different characters, not a font.
 */

interface Range {
  upper?: number;
  lower?: number;
  digit?: number;
  /** Characters whose code point in the block is unassigned. */
  exceptions?: Record<string, string>;
}

const A = "A".codePointAt(0)!;
const a = "a".codePointAt(0)!;
const ZERO = "0".codePointAt(0)!;

function mapWith(text: string, range: Range): string {
  let out = "";
  for (const ch of Array.from(text)) {
    const cp = ch.codePointAt(0)!;
    const ex = range.exceptions?.[ch];
    if (ex !== undefined) out += ex;
    else if (range.upper !== undefined && cp >= A && cp <= A + 25) out += String.fromCodePoint(range.upper + cp - A);
    else if (range.lower !== undefined && cp >= a && cp <= a + 25) out += String.fromCodePoint(range.lower + cp - a);
    else if (range.digit !== undefined && cp >= ZERO && cp <= ZERO + 9) out += String.fromCodePoint(range.digit + cp - ZERO);
    else out += ch;
  }
  return out;
}

const SMALL_CAPS: Record<string, string> = Object.fromEntries(
  Array.from("abcdefghijklmnopqrstuvwxyz").map((c, i) => [c, Array.from("ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ")[i]]),
);

const UPSIDE_DOWN: Record<string, string> = {
  a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ᴉ", j: "ɾ", k: "ʞ", l: "l", m: "ɯ",
  n: "u", o: "o", p: "d", q: "b", r: "ɹ", s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z",
  A: "∀", B: "ᗺ", C: "Ɔ", D: "ᗡ", E: "Ǝ", F: "Ⅎ", G: "⅁", H: "H", I: "I", J: "ſ", K: "⋊", L: "⅂", M: "W",
  N: "N", O: "O", P: "Ԁ", Q: "Ό", R: "ᴚ", S: "S", T: "⊥", U: "∩", V: "Λ", W: "M", X: "X", Y: "⅄", Z: "Z",
  "0": "0", "1": "Ɩ", "2": "Ƨ", "3": "Ɛ", "4": "ㄣ", "5": "ϛ", "6": "9", "7": "ㄥ", "8": "8", "9": "6",
  ".": "˙", ",": "'", "'": ",", '"': "„", "!": "¡", "?": "¿", "(": ")", ")": "(", "[": "]", "]": "[",
  "{": "}", "}": "{", "<": ">", ">": "<", "&": "⅋", "_": "‾",
};

export interface FancyStyle {
  id: string;
  name: string;
  /** Letter styles change each character; decorations wrap the whole text. */
  kind?: "letters" | "decoration";
  /** What the style is generally used for, shown as a hint. */
  hint: string;
  apply: (text: string) => string;
}

const combining = (mark: string) => (text: string) =>
  Array.from(text)
    .map((c) => (c === "\n" || c === " " ? c : c + mark))
    .join("");

export const FANCY_STYLES: FancyStyle[] = [
  { id: "bold", name: "Bold", hint: "Mathematical bold", apply: (t) => mapWith(t, { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce }) },
  {
    id: "italic",
    name: "Italic",
    hint: "Mathematical italic",
    apply: (t) => mapWith(t, { upper: 0x1d434, lower: 0x1d44e, exceptions: { h: "ℎ" } }),
  },
  { id: "bold-italic", name: "Bold italic", hint: "Mathematical bold italic", apply: (t) => mapWith(t, { upper: 0x1d468, lower: 0x1d482 }) },
  {
    id: "script",
    name: "Script",
    hint: "Handwriting-style capitals and lowercase",
    apply: (t) =>
      mapWith(t, {
        upper: 0x1d49c,
        lower: 0x1d4b6,
        exceptions: { B: "ℬ", E: "ℰ", F: "ℱ", H: "ℋ", I: "ℐ", L: "ℒ", M: "ℳ", R: "ℛ", e: "ℯ", g: "ℊ", o: "ℴ" },
      }),
  },
  { id: "bold-fraktur", name: "Bold gothic", hint: "Heavy blackletter, popular for gamer names", apply: (t) => mapWith(t, { upper: 0x1d56c, lower: 0x1d586 }) },
  { id: "bold-script", name: "Bold script", hint: "Heavier handwriting style", apply: (t) => mapWith(t, { upper: 0x1d4d0, lower: 0x1d4ea }) },
  {
    id: "fraktur",
    name: "Fraktur",
    hint: "Gothic blackletter",
    apply: (t) => mapWith(t, { upper: 0x1d504, lower: 0x1d51e, exceptions: { C: "ℭ", H: "ℌ", I: "ℑ", R: "ℜ", Z: "ℨ" } }),
  },
  {
    id: "double-struck",
    name: "Double-struck",
    hint: "Outlined, as in maths blackboard bold",
    apply: (t) => mapWith(t, { upper: 0x1d538, lower: 0x1d552, digit: 0x1d7d8, exceptions: { C: "ℂ", H: "ℍ", N: "ℕ", P: "ℙ", Q: "ℚ", R: "ℝ", Z: "ℤ" } }),
  },
  { id: "sans", name: "Sans-serif", hint: "Clean sans-serif", apply: (t) => mapWith(t, { upper: 0x1d5a0, lower: 0x1d5ba, digit: 0x1d7e2 }) },
  { id: "sans-bold", name: "Sans-serif bold", hint: "Bold sans-serif", apply: (t) => mapWith(t, { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec }) },
  { id: "sans-italic", name: "Sans-serif italic", hint: "Slanted sans-serif", apply: (t) => mapWith(t, { upper: 0x1d608, lower: 0x1d622 }) },
  { id: "sans-bold-italic", name: "Sans-serif bold italic", hint: "Bold and slanted", apply: (t) => mapWith(t, { upper: 0x1d63c, lower: 0x1d656 }) },
  { id: "monospace", name: "Monospace", hint: "Typewriter style", apply: (t) => mapWith(t, { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 }) },
  {
    id: "wide",
    name: "Wide",
    hint: "Full-width letters",
    apply: (t) => mapWith(t, { upper: 0xff21, lower: 0xff41, digit: 0xff10 }).replace(/ /g, "　"),
  },
  {
    id: "circled",
    name: "Circled",
    hint: "Letters in circles",
    apply: (t) => mapWith(t, { upper: 0x24b6, lower: 0x24d0, exceptions: { "0": "⓪", "1": "①", "2": "②", "3": "③", "4": "④", "5": "⑤", "6": "⑥", "7": "⑦", "8": "⑧", "9": "⑨" } }),
  },
  {
    id: "bubble-black",
    name: "Black bubbles",
    hint: "White capitals in black circles",
    apply: (t) =>
      mapWith(t.toUpperCase(), {
        upper: 0x1f150,
        exceptions: { "0": "⓿", "1": "❶", "2": "❷", "3": "❸", "4": "❹", "5": "❺", "6": "❻", "7": "❼", "8": "❽", "9": "❾" },
      }),
  },
  { id: "squared", name: "Squared", hint: "Capitals in squares", apply: (t) => mapWith(t.toUpperCase(), { upper: 0x1f130 }) },
  { id: "squared-black", name: "Black squares", hint: "White capitals in black squares", apply: (t) => mapWith(t.toUpperCase(), { upper: 0x1f170 }) },
  {
    id: "parenthesized",
    name: "Parentheses",
    hint: "Each letter in brackets",
    apply: (t) =>
      mapWith(t.toLowerCase(), {
        lower: 0x249c,
        exceptions: { "1": "⑴", "2": "⑵", "3": "⑶", "4": "⑷", "5": "⑸", "6": "⑹", "7": "⑺", "8": "⑻", "9": "⑼" },
      }),
  },
  {
    id: "small-caps",
    name: "Small caps",
    hint: "Lowercase letters as small capitals",
    apply: (t) => Array.from(t).map((c) => SMALL_CAPS[c] ?? c).join(""),
  },
  {
    id: "upside-down",
    name: "Upside down",
    hint: "Rotated and reversed",
    apply: (t) => Array.from(t).reverse().map((c) => UPSIDE_DOWN[c] ?? c).join(""),
  },
  { id: "strikethrough", name: "Strikethrough", hint: "Line through the text", apply: combining("̶") },
  { id: "underline", name: "Underline", hint: "Line under the text", apply: combining("̲") },
  { id: "double-underline", name: "Double underline", hint: "Two lines under the text", apply: combining("̳") },
  { id: "slash", name: "Slashed", hint: "A slash through each letter", apply: combining("̸") },
  ...decorations([
    ["wings", "Wings", "Popular for gamer names", "꧁༺ ", " ༻꧂"],
    ["stars", "Shooting stars", "For bios and captions", "★彡 ", " 彡★"],
    ["brackets", "Lenticular brackets", "Neat frame for titles", "【", "】"],
    ["hearts", "Hearts", "Soft and friendly", "♡ ", " ♡"],
    ["sparkles", "Sparkles", "Cute kaomoji sparkle", "✧･ﾟ: ", " :ﾟ･✧"],
    ["flowers", "Flowers", "For gentle, pretty names", "✿ ", " ✿"],
    ["arrows", "Arrows", "Cupid's arrows", "➳ ", " ➳"],
    ["waves", "Waves", "Retro border", "•´¯`•. ", " .•´¯`•"],
  ]),
];

function decorations(list: [string, string, string, string, string][]): FancyStyle[] {
  return list.map(([id, name, hint, left, right]) => ({
    id: `deco-${id}`,
    name,
    kind: "decoration" as const,
    hint,
    apply: (t: string) => (t.trim() === "" ? t : `${left}${t.trim()}${right}`),
  }));
}

export function applyStyle(id: string, text: string): string {
  const style = FANCY_STYLES.find((s) => s.id === id);
  if (!style) throw new Error(`Unknown style: ${id}`);
  return style.apply(text);
}

export const MAX_FANCY_CHARS = 2000;
