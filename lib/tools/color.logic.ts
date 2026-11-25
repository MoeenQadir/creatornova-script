/**
 * Colour converter — HEX, RGB, HSL, HSV and CMYK in both directions.
 *
 * Pure and dependency-free. All conversions are the standard sRGB formulas
 * (no ICC profiles): CMYK here is the naive device-independent form used by
 * CSS tooling, not a press-ready separation.
 */

export interface Rgba {
  r: number; // 0-255
  g: number; // 0-255
  b: number; // 0-255
  a: number; // 0-1
}

export interface Hsl {
  h: number; // 0-360
  s: number; // 0-100
  l: number; // 0-100
}

export interface Hsv {
  h: number; // 0-360
  s: number; // 0-100
  v: number; // 0-100
}

export interface Cmyk {
  c: number; // 0-100
  m: number; // 0-100
  y: number; // 0-100
  k: number; // 0-100
}

/** A small, honest set of CSS colour names (not the full 148). */
export const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  lime: "#00ff00",
  blue: "#0000ff",
  yellow: "#ffff00",
  cyan: "#00ffff",
  aqua: "#00ffff",
  magenta: "#ff00ff",
  fuchsia: "#ff00ff",
  silver: "#c0c0c0",
  gray: "#808080",
  grey: "#808080",
  maroon: "#800000",
  olive: "#808000",
  green: "#008000",
  purple: "#800080",
  teal: "#008080",
  navy: "#000080",
  orange: "#ffa500",
  pink: "#ffc0cb",
  brown: "#a52a2a",
  gold: "#ffd700",
  indigo: "#4b0082",
  violet: "#ee82ee",
  coral: "#ff7f50",
  salmon: "#fa8072",
  tomato: "#ff6347",
  crimson: "#dc143c",
  turquoise: "#40e0d0",
  khaki: "#f0e68c",
  beige: "#f5f5dc",
  ivory: "#fffff0",
  lavender: "#e6e6fa",
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number, places = 0) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

function parseNumberToken(token: string, scale: number): number {
  const t = token.trim();
  if (t === "") throw new Error("Empty colour component.");
  if (t.endsWith("%")) {
    const v = Number(t.slice(0, -1));
    if (!Number.isFinite(v)) throw new Error(`"${token}" is not a number.`);
    return (v / 100) * scale;
  }
  const v = Number(t);
  if (!Number.isFinite(v)) throw new Error(`"${token}" is not a number.`);
  return v;
}

function parseAlpha(token: string | undefined): number {
  if (token === undefined) return 1;
  const a = parseNumberToken(token, 1);
  return clamp(a, 0, 1);
}

/** Splits "255, 0 0 / 0.5" style argument lists into tokens. */
function splitArgs(inner: string): string[] {
  return inner
    .replace(/\//g, " ")
    .split(/[\s,]+/)
    .filter(Boolean);
}

export function hslToRgb({ h, s, l }: Hsl): { r: number; g: number; b: number } {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp(s, 0, 100) / 100;
  const ll = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hh < 60) [rp, gp, bp] = [c, x, 0];
  else if (hh < 120) [rp, gp, bp] = [x, c, 0];
  else if (hh < 180) [rp, gp, bp] = [0, c, x];
  else if (hh < 240) [rp, gp, bp] = [0, x, c];
  else if (hh < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

export function rgbToHsl({ r, g, b }: Pick<Rgba, "r" | "g" | "b">): Hsl {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rr) h = ((gg - bb) / d) % 6;
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: round(h, 1), s: round(s * 100, 1), l: round(l * 100, 1) };
}

export function rgbToHsv({ r, g, b }: Pick<Rgba, "r" | "g" | "b">): Hsv {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rr) h = ((gg - bb) / d) % 6;
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h: round(h, 1), s: round(s * 100, 1), v: round(max * 100, 1) };
}

export function hsvToRgb({ h, s, v }: Hsv): { r: number; g: number; b: number } {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp(s, 0, 100) / 100;
  const vv = clamp(v, 0, 100) / 100;
  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hh < 60) [rp, gp, bp] = [c, x, 0];
  else if (hh < 120) [rp, gp, bp] = [x, c, 0];
  else if (hh < 180) [rp, gp, bp] = [0, c, x];
  else if (hh < 240) [rp, gp, bp] = [0, x, c];
  else if (hh < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

export function rgbToCmyk({ r, g, b }: Pick<Rgba, "r" | "g" | "b">): Cmyk {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const k = 1 - Math.max(rr, gg, bb);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const c = (1 - rr - k) / (1 - k);
  const m = (1 - gg - k) / (1 - k);
  const y = (1 - bb - k) / (1 - k);
  return { c: round(c * 100, 1), m: round(m * 100, 1), y: round(y * 100, 1), k: round(k * 100, 1) };
}

export function cmykToRgb({ c, m, y, k }: Cmyk): { r: number; g: number; b: number } {
  const cc = clamp(c, 0, 100) / 100;
  const mm = clamp(m, 0, 100) / 100;
  const yy = clamp(y, 0, 100) / 100;
  const kk = clamp(k, 0, 100) / 100;
  return {
    r: Math.round(255 * (1 - cc) * (1 - kk)),
    g: Math.round(255 * (1 - mm) * (1 - kk)),
    b: Math.round(255 * (1 - yy) * (1 - kk)),
  };
}

const hex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");

/** "#rrggbb", or "#rrggbbaa" when the colour is not fully opaque. */
export function toHex({ r, g, b, a }: Rgba): string {
  const base = `#${hex2(r)}${hex2(g)}${hex2(b)}`;
  return a < 1 ? `${base}${hex2(a * 255)}` : base;
}

/**
 * Parses #rgb, #rgba, #rrggbb, #rrggbbaa, rgb()/rgba(), hsl()/hsla(),
 * hsv() and cmyk() strings, plus a few named colours. Throws a readable
 * Error for anything it cannot understand.
 */
export function parseColor(input: string): Rgba {
  const raw = input.trim().toLowerCase();
  if (raw === "") throw new Error("Enter a colour such as #3b82f6, rgb(59, 130, 246) or hsl(217, 91%, 60%).");

  if (raw in NAMED_COLORS) return parseColor(NAMED_COLORS[raw]);

  const hexMatch = raw.match(/^#?([0-9a-f]{3,8})$/);
  if (hexMatch && [3, 4, 6, 8].includes(hexMatch[1].length) && (raw.startsWith("#") || /^[0-9a-f]+$/.test(raw))) {
    let h = hexMatch[1];
    if (h.length <= 4) h = h.split("").map((c) => c + c).join("");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? round(parseInt(h.slice(6, 8), 16) / 255, 3) : 1;
    return { r, g, b, a };
  }

  const fn = raw.match(/^(rgba?|hsla?|hsv|cmyk)\(\s*([^)]*)\)$/);
  if (fn) {
    const name = fn[1];
    const parts = splitArgs(fn[2]);
    if (name === "rgb" || name === "rgba") {
      if (parts.length < 3 || parts.length > 4) throw new Error("rgb() needs three numbers, optionally followed by alpha.");
      const [r, g, b] = parts.slice(0, 3).map((p) => clamp(Math.round(parseNumberToken(p, 255)), 0, 255));
      return { r, g, b, a: parseAlpha(parts[3]) };
    }
    if (name === "hsl" || name === "hsla") {
      if (parts.length < 3 || parts.length > 4) throw new Error("hsl() needs hue, saturation and lightness, optionally followed by alpha.");
      const h = parseNumberToken(parts[0].replace(/deg$/, ""), 360);
      const s = parseNumberToken(parts[1], 100);
      const l = parseNumberToken(parts[2], 100);
      return { ...hslToRgb({ h, s, l }), a: parseAlpha(parts[3]) };
    }
    if (name === "hsv") {
      if (parts.length !== 3) throw new Error("hsv() needs hue, saturation and value.");
      const h = parseNumberToken(parts[0].replace(/deg$/, ""), 360);
      const s = parseNumberToken(parts[1], 100);
      const v = parseNumberToken(parts[2], 100);
      return { ...hsvToRgb({ h, s, v }), a: 1 };
    }
    if (parts.length !== 4) throw new Error("cmyk() needs cyan, magenta, yellow and black.");
    const [c, m, y, k] = parts.map((p) => parseNumberToken(p, 100));
    return { ...cmykToRgb({ c, m, y, k }), a: 1 };
  }

  throw new Error(`Could not read "${input.trim()}" as a colour. Try #3b82f6, rgb(59, 130, 246) or hsl(217, 91%, 60%).`);
}

export interface ColorFormats {
  hex: string;
  rgb: string;
  hsl: string;
  hsv: string;
  cmyk: string;
  rgbObject: Rgba;
  hslObject: Hsl;
  hsvObject: Hsv;
  cmykObject: Cmyk;
}

/** Every common textual representation of one colour. */
export function formatColor(color: Rgba): ColorFormats {
  const hsl = rgbToHsl(color);
  const hsv = rgbToHsv(color);
  const cmyk = rgbToCmyk(color);
  const alpha = round(color.a, 3);
  const rgb =
    alpha < 1 ? `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha})` : `rgb(${color.r}, ${color.g}, ${color.b})`;
  const hslText =
    alpha < 1 ? `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${alpha})` : `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
  return {
    hex: toHex(color),
    rgb,
    hsl: hslText,
    hsv: `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`,
    cmyk: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
    rgbObject: color,
    hslObject: hsl,
    hsvObject: hsv,
    cmykObject: cmyk,
  };
}

/** Relative luminance per WCAG 2.x, used to pick readable label colours. */
export function relativeLuminance({ r, g, b }: Pick<Rgba, "r" | "g" | "b">): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Black or white, whichever reads better on the given background. */
export function readableTextColor(rgb: Pick<Rgba, "r" | "g" | "b">): "#000000" | "#ffffff" {
  return relativeLuminance(rgb) > 0.179 ? "#000000" : "#ffffff";
}
