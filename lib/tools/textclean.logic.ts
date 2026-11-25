/**
 * Text cleaning — whitespace normalisation options. Pure functions, tested.
 */

export interface CleanOptions {
  /** Collapse runs of spaces/tabs into a single space. */
  collapseSpaces: boolean;
  /** Trim spaces/tabs from the start and end of each line. */
  trimLines: boolean;
  /** Remove lines that are empty (or whitespace-only). */
  removeEmptyLines: boolean;
  /** Replace all line breaks with a single space. */
  removeLineBreaks: boolean;
}

export interface CleanResult {
  text: string;
  /** Characters removed compared with the input. */
  removedChars: number;
}

export function cleanText(input: string, options: CleanOptions): CleanResult {
  let text = input;

  if (options.removeLineBreaks) {
    text = text.replace(/\r?\n+/g, " ");
  } else {
    if (options.trimLines) {
      text = text
        .split(/\r?\n/)
        .map((line) => line.replace(/^[ \t]+|[ \t]+$/g, ""))
        .join("\n");
    }
    if (options.removeEmptyLines) {
      text = text
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0)
        .join("\n");
    }
  }

  if (options.collapseSpaces) {
    // Runs of spaces/tabs → one space; also tidy spaces around the join point.
    text = text.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+(\r?\n)/g, "$1");
    if (options.removeLineBreaks) {
      text = text.replace(/[ \t]+/g, " ");
    }
  }

  return {
    text,
    removedChars: input.length - text.length,
  };
}

export const DEFAULT_CLEAN_OPTIONS: CleanOptions = {
  collapseSpaces: true,
  trimLines: true,
  removeEmptyLines: true,
  removeLineBreaks: false,
};
