/**
 * WCAG colour contrast — relative luminance and contrast ratio per
 * WCAG 2.1 (https://www.w3.org/TR/WCAG21/#dfn-contrast-ratio).
 * Pure functions, covered by unit tests.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Parse #rgb or #rrggbb (with or without the leading #). */
export function parseHexColor(input: string): Rgb {
  const hex = input.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{3}$/.test(hex) && !/^[0-9a-fA-F]{6}$/.test(hex)) {
    throw new Error(`"${input}" is not a valid hex colour — use #RGB or #RRGGBB.`);
  }
  const full =
    hex.length === 3
      ? hex.split("").map((c) => c + c).join("")
      : hex;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function toHex({ r, g, b }: Rgb): string {
  const part = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** Relative luminance, 0 (black) to 1 (white). */
export function relativeLuminance({ r, g, b }: Rgb): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Contrast ratio between two colours, 1 (identical) to 21 (black on white). */
export function contrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(parseHexColor(foreground));
  const l2 = relativeLuminance(parseHexColor(background));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export interface WcagVerdict {
  /** Normal text: AA ≥ 4.5, AAA ≥ 7. */
  aaNormal: boolean;
  aaaNormal: boolean;
  /** Large text (≥18pt, or ≥14pt bold): AA ≥ 3, AAA ≥ 4.5. */
  aaLarge: boolean;
  aaaLarge: boolean;
}

export function wcagVerdict(ratio: number): WcagVerdict {
  return {
    aaNormal: ratio >= 4.5,
    aaaNormal: ratio >= 7,
    aaLarge: ratio >= 3,
    aaaLarge: ratio >= 4.5,
  };
}
