/**
 * Character Counter — the four counts shown on the dedicated page.
 * Words follow the same rule as Word Counter (split on whitespace);
 * lines are the text split on newlines, so a trailing newline counts
 * as one more (empty) line.
 */

export interface CharCounts {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  lines: number;
}

export function countCharacters(text: string): CharCounts {
  const trimmed = text.trim();
  return {
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, "").length,
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    lines: text === "" ? 0 : text.split("\n").length,
  };
}
