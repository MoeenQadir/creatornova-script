/**
 * Text layout for the meme generator. Pure functions that take a measuring
 * function, so wrapping and sizing can be tested without a canvas.
 */

export type Measure = (text: string, fontSize: number) => number;

/** Greedy word wrap. A word wider than the line is split by characters. */
export function wrapText(text: string, fontSize: number, maxWidth: number, measure: Measure): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const candidate = current === "" ? word : `${current} ${word}`;
      if (measure(candidate, fontSize) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current !== "") lines.push(current);
      if (measure(word, fontSize) <= maxWidth) {
        current = word;
        continue;
      }
      // Split a very long word into pieces that fit.
      let piece = "";
      for (const ch of Array.from(word)) {
        if (measure(piece + ch, fontSize) > maxWidth && piece !== "") {
          lines.push(piece);
          piece = ch;
        } else piece += ch;
      }
      current = piece;
    }
    lines.push(current);
  }
  return lines;
}

export interface FittedText {
  lines: string[];
  fontSize: number;
}

/** Shrinks the font until the text fits in `maxLines` lines, down to `minSize`. */
export function fitText(text: string, startSize: number, maxWidth: number, maxLines: number, minSize: number, measure: Measure): FittedText {
  let size = Math.max(minSize, Math.round(startSize));
  let lines = wrapText(text, size, maxWidth, measure);
  while (lines.length > maxLines && size > minSize) {
    size = Math.max(minSize, Math.floor(size * 0.92));
    lines = wrapText(text, size, maxWidth, measure);
  }
  return { lines, fontSize: size };
}

export const MEME_FONTS = [
  { id: "impact", label: "Impact style", stack: 'Impact, Haettenschweiler, "Arial Narrow Bold", "Arial Black", sans-serif', weight: "700" },
  { id: "bold", label: "Bold sans-serif", stack: '"Arial Black", Arial, Helvetica, sans-serif', weight: "900" },
  { id: "comic", label: "Comic style", stack: '"Comic Sans MS", "Comic Neue", cursive, sans-serif', weight: "700" },
  { id: "serif", label: "Bold serif", stack: 'Georgia, "Times New Roman", serif', weight: "700" },
] as const;

export type MemeFontId = (typeof MEME_FONTS)[number]["id"];

export function memeFont(id: MemeFontId) {
  return MEME_FONTS.find((f) => f.id === id) ?? MEME_FONTS[0];
}

/** The largest side we draw at. Bigger photos are scaled down to keep the tab responsive. */
export const MAX_MEME_SIDE = 2400;

export function memeSize(width: number, height: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= MAX_MEME_SIDE) return { width, height };
  const scale = MAX_MEME_SIDE / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export interface MemeLayout {
  lines: string[];
  fontSize: number;
  /** Y of the first line's baseline anchor (text uses a middle baseline). */
  y: number;
  lineHeight: number;
}

/** Positions top or bottom text for an image of the given size. */
export function layoutMemeText(text: string, position: "top" | "bottom", imageWidth: number, imageHeight: number, sizePercent: number, measure: Measure): MemeLayout | null {
  if (text.trim() === "") return null;
  const padding = Math.round(imageHeight * 0.03);
  const maxWidth = imageWidth - padding * 2;
  const start = (imageHeight * sizePercent) / 100;
  const fitted = fitText(text, start, maxWidth, 3, Math.max(10, Math.round(start * 0.35)), measure);
  const lineHeight = fitted.fontSize * 1.08;
  const blockHeight = lineHeight * fitted.lines.length;
  const y = position === "top" ? padding + lineHeight / 2 : imageHeight - padding - blockHeight + lineHeight / 2;
  return { lines: fitted.lines, fontSize: fitted.fontSize, y, lineHeight };
}
