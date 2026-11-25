/**
 * ASCII reference data and text/code conversion. The table covers the 128
 * standard ASCII characters. Codes 128 to 255 are shown as ISO 8859-1
 * (Latin-1), which equals Unicode U+0080 to U+00FF. "Extended ASCII" is not
 * one standard: Windows-1252 and others differ in this range.
 */

export type AsciiGroup = "control" | "printable" | "latin1";

export interface AsciiEntry {
  code: number;
  /** The character itself, or an empty string for control codes. */
  char: string;
  /** Short label: NUL, LF, space or the character. */
  label: string;
  name: string;
  group: AsciiGroup;
}

const CONTROL: [string, string][] = [
  ["NUL", "Null"],
  ["SOH", "Start of Heading"],
  ["STX", "Start of Text"],
  ["ETX", "End of Text"],
  ["EOT", "End of Transmission"],
  ["ENQ", "Enquiry"],
  ["ACK", "Acknowledge"],
  ["BEL", "Bell (alert)"],
  ["BS", "Backspace"],
  ["HT", "Horizontal Tab"],
  ["LF", "Line Feed (new line)"],
  ["VT", "Vertical Tab"],
  ["FF", "Form Feed"],
  ["CR", "Carriage Return"],
  ["SO", "Shift Out"],
  ["SI", "Shift In"],
  ["DLE", "Data Link Escape"],
  ["DC1", "Device Control 1 (XON)"],
  ["DC2", "Device Control 2"],
  ["DC3", "Device Control 3 (XOFF)"],
  ["DC4", "Device Control 4"],
  ["NAK", "Negative Acknowledge"],
  ["SYN", "Synchronous Idle"],
  ["ETB", "End of Transmission Block"],
  ["CAN", "Cancel"],
  ["EM", "End of Medium"],
  ["SUB", "Substitute"],
  ["ESC", "Escape"],
  ["FS", "File Separator"],
  ["GS", "Group Separator"],
  ["RS", "Record Separator"],
  ["US", "Unit Separator"],
];

const PUNCTUATION: Record<string, string> = {
  " ": "Space",
  "!": "Exclamation mark",
  '"': "Double quote",
  "#": "Number sign (hash)",
  $: "Dollar sign",
  "%": "Percent sign",
  "&": "Ampersand",
  "'": "Apostrophe (single quote)",
  "(": "Left parenthesis",
  ")": "Right parenthesis",
  "*": "Asterisk",
  "+": "Plus sign",
  ",": "Comma",
  "-": "Hyphen-minus",
  ".": "Full stop (period)",
  "/": "Slash",
  ":": "Colon",
  ";": "Semicolon",
  "<": "Less-than sign",
  "=": "Equals sign",
  ">": "Greater-than sign",
  "?": "Question mark",
  "@": "At sign",
  "[": "Left square bracket",
  "\\": "Backslash",
  "]": "Right square bracket",
  "^": "Caret (circumflex)",
  _: "Underscore",
  "`": "Grave accent (backtick)",
  "{": "Left curly brace",
  "|": "Vertical bar",
  "}": "Right curly brace",
  "~": "Tilde",
};

const DIGIT_NAMES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

function entryFor(code: number): AsciiEntry {
  if (code < 32) return { code, char: "", label: CONTROL[code][0], name: CONTROL[code][1], group: "control" };
  if (code === 127) return { code, char: "", label: "DEL", name: "Delete", group: "control" };
  if (code <= 126) {
    const char = String.fromCharCode(code);
    let name = PUNCTUATION[char];
    if (!name) {
      if (code >= 48 && code <= 57) name = `Digit ${DIGIT_NAMES[code - 48]}`;
      else if (code >= 65 && code <= 90) name = `Uppercase ${char}`;
      else name = `Lowercase ${char}`;
    }
    return { code, char, label: code === 32 ? "space" : char, name, group: "printable" };
  }
  if (code <= 159) return { code, char: "", label: "C1", name: "C1 control code (no printable character)", group: "control" };
  const char = String.fromCharCode(code);
  return { code, char, label: code === 160 ? "nbsp" : char, name: code === 160 ? "No-break space" : "Latin-1 character", group: "latin1" };
}

export const ASCII_TABLE: AsciiEntry[] = Array.from({ length: 128 }, (_, i) => entryFor(i));
export const LATIN1_TABLE: AsciiEntry[] = Array.from({ length: 128 }, (_, i) => entryFor(i + 128));

export const dec = (n: number) => String(n);
export const hex = (n: number) => n.toString(16).toUpperCase().padStart(2, "0");
export const oct = (n: number) => n.toString(8).padStart(3, "0");
export const bin = (n: number) => n.toString(2).padStart(8, "0");

/** Matches a code (decimal, 0x hex, or hex/binary letters) and text to a table row. */
export function searchAscii(entries: AsciiEntry[], query: string): AsciiEntry[] {
  const q = query.trim().toLowerCase();
  if (q === "") return entries;
  return entries.filter((e) => {
    if (e.char !== "" && e.char.toLowerCase() === q) return true;
    if (/^\d+$/.test(q) && String(e.code) === q) return true;
    if (/^0x[0-9a-f]+$/.test(q) && e.code === parseInt(q.slice(2), 16)) return true;
    if (q.length > 1 && (e.name.toLowerCase().includes(q) || e.label.toLowerCase() === q)) return true;
    return false;
  });
}

export interface CodeRow {
  char: string;
  code: number;
  /** True when the character is outside the 7-bit ASCII range. */
  nonAscii: boolean;
}

/** One row per character (code point). */
export function textToCodes(text: string): CodeRow[] {
  return Array.from(text).map((char) => {
    const code = char.codePointAt(0) ?? 0;
    return { char, code, nonAscii: code > 127 };
  });
}

export type CodeBase = "dec" | "hex" | "bin";

export function formatCode(code: number, base: CodeBase): string {
  if (base === "dec") return String(code);
  if (base === "hex") return code.toString(16).toUpperCase().padStart(2, "0");
  return code.toString(2).padStart(code > 255 ? 16 : 8, "0");
}

/** Reads numbers like "72 101 0x6C" or "01001000" separated by spaces or commas and returns the text. */
export function codesToText(input: string, base: CodeBase): { text: string; invalid: string[] } {
  const invalid: string[] = [];
  let text = "";
  for (const token of input.split(/[\s,;]+/).filter(Boolean)) {
    let code = NaN;
    if (base === "dec" && /^\d+$/.test(token)) code = parseInt(token, 10);
    else if (base === "hex" && /^(0x)?[0-9a-f]+$/i.test(token)) code = parseInt(token.replace(/^0x/i, ""), 16);
    else if (base === "bin" && /^[01]+$/.test(token)) code = parseInt(token, 2);
    if (!Number.isFinite(code) || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) invalid.push(token);
    else text += String.fromCodePoint(code);
  }
  return { text, invalid };
}
