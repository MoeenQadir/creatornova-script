/**
 * Image pipeline maths — resize targets, crop bounds, format metadata and
 * pixel sampling helpers. Pure functions, tested; canvas code lives in the
 * shared component.
 */

export type ImageFormat = "png" | "jpeg" | "webp";

export const FORMAT_MIME: Record<ImageFormat, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export type ResizeMode = "exact" | "fitWidth" | "fitHeight" | "fitInside" | "cover" | "percent";

export interface ResizeInput {
  originalWidth: number;
  originalHeight: number;
  mode: ResizeMode;
  width: number;
  height: number;
  /** Scale for "percent" mode, e.g. 50 for half size. */
  percent?: number;
}

export interface ResizeResult {
  width: number;
  height: number;
  /** Human note shown under the preview. */
  note: string;
}

export function computeResize(i: ResizeInput): ResizeResult {
  const { originalWidth: ow, originalHeight: oh } = i;
  if (ow <= 0 || oh <= 0) throw new Error("Image dimensions are invalid.");
  const aspect = ow / oh;

  const cap = (n: number) => Math.max(1, Math.min(10000, Math.round(n)));

  switch (i.mode) {
    case "exact": {
      if (i.width <= 0 || i.height <= 0) {
        throw new Error("Enter positive width and height.");
      }
      return {
        width: cap(i.width),
        height: cap(i.height),
        note: "Exact mode stretches the image — the aspect ratio may change.",
      };
    }
    case "fitWidth": {
      if (i.width <= 0) throw new Error("Enter a positive width.");
      return {
        width: cap(i.width),
        height: cap(i.width / aspect),
        note: "Height follows the original aspect ratio.",
      };
    }
    case "fitHeight": {
      if (i.height <= 0) throw new Error("Enter a positive height.");
      return {
        width: cap(i.height * aspect),
        height: cap(i.height),
        note: "Width follows the original aspect ratio.",
      };
    }
    case "cover": {
      if (i.width <= 0 || i.height <= 0) {
        throw new Error("Enter positive width and height.");
      }
      return {
        width: cap(i.width),
        height: cap(i.height),
        note: "The image fills the whole size; the edges that do not fit are trimmed evenly.",
      };
    }
    case "percent": {
      const pct = i.percent ?? 100;
      if (!(pct > 0) || pct > 1000) throw new Error("Enter a percentage between 1 and 1000.");
      return {
        width: cap((ow * pct) / 100),
        height: cap((oh * pct) / 100),
        note: `${pct}% of the original size, same shape.`,
      };
    }
    case "fitInside": {
      if (i.width <= 0 || i.height <= 0) {
        throw new Error("Enter positive width and height.");
      }
      const scale = Math.min(i.width / ow, i.height / oh);
      return {
        width: cap(ow * scale),
        height: cap(oh * scale),
        note: "The image fits fully inside the box without cropping.",
      };
    }
  }
}

/**
 * Part of the source to draw for "cover": the largest centred area with the
 * target's shape, so nothing is stretched.
 */
export function coverSource(ow: number, oh: number, w: number, h: number): { sx: number; sy: number; sw: number; sh: number } {
  const target = w / h;
  if (ow / oh > target) {
    const sw = Math.round(oh * target);
    return { sx: Math.round((ow - sw) / 2), sy: 0, sw, sh: oh };
  }
  const sh = Math.round(ow / target);
  return { sx: 0, sy: Math.round((oh - sh) / 2), sw: ow, sh };
}

/**
 * Finds the highest quality (0.05–0.95) whose encoded size fits `target`
 * bytes, by bisection. `encode` returns the byte size at a quality.
 * Returns null when even the lowest quality is too big.
 */
export function searchQualityForTarget(
  encode: (quality: number) => number,
  target: number,
  steps = 7,
): { quality: number; bytes: number } | null {
  let lo = 0.05;
  let hi = 0.95;
  const top = encode(hi);
  if (top <= target) return { quality: hi, bytes: top };
  const bottom = encode(lo);
  if (bottom > target) return null;
  let best = { quality: lo, bytes: bottom };
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    const bytes = encode(mid);
    if (bytes <= target) {
      best = { quality: mid, bytes };
      lo = mid;
    } else hi = mid;
  }
  return best;
}

/** Common upload limits people need to hit, in KB. */
export const TARGET_SIZES_KB = [20, 50, 100, 200, 500, 1000];

export interface CropInput {
  originalWidth: number;
  originalHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Clamps and normalises a crop rectangle; throws when it would be empty. */
export function computeCrop(i: CropInput): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const x = Math.max(0, Math.min(i.originalWidth - 1, Math.round(i.x)));
  const y = Math.max(0, Math.min(i.originalHeight - 1, Math.round(i.y)));
  const width = Math.max(1, Math.min(i.originalWidth - x, Math.round(i.width)));
  const height = Math.max(1, Math.min(i.originalHeight - y, Math.round(i.height)));
  return { x, y, width, height };
}

export function clampQuality(q: number): number {
  if (!Number.isFinite(q) || q < 0 || q > 100) {
    throw new Error("Quality must be between 0 and 100.");
  }
  return q / 100;
}

export interface PixelSample {
  x: number;
  y: number;
  hex: string;
  rgb: string;
}

/** Samples an RGBA pixel from canvas ImageData (pure, tested). */
export function samplePixel(
  data: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
): PixelSample {
  const idx = (y * width + x) * 4;
  if (idx < 0 || idx + 3 >= data.length) {
    throw new Error("Pixel is outside the image.");
  }
  const r = data[idx];
  const g = data[idx + 1];
  const b = data[idx + 2];
  const hex =
    "#" +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
  return { x, y, hex, rgb: `rgb(${r}, ${g}, ${b})` };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/* ---------- Colour maths for the picker (pure, tested) ---------- */

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = Number.isFinite(Number.parseInt(full, 16)) ? Number.parseInt(full, 16) : 0;
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = ln - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) [r, g, b] = [c, x, 0];
  else if (hp < 2) [r, g, b] = [x, c, 0];
  else if (hp < 3) [r, g, b] = [0, c, x];
  else if (hp < 4) [r, g, b] = [0, x, c];
  else if (hp < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

/** Relative luminance (WCAG). */
function luminanceOf(r: number, g: number, b: number): number {
  const lin = (v: number) => {
    const n = v / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export interface ColorInfo {
  hex: string;
  r: number;
  g: number;
  b: number;
  rgb: string;
  hsl: string;
  cmyk: string;
  h: number;
  s: number;
  l: number;
  luminance: number;
  textOn: string;
  tints: string[];
  shades: string[];
  complementary: string;
  analogous: [string, string];
  triadic: [string, string];
}

/** Full colour breakdown for the picker: formats, WCAG text colour,
 *  tints/shades and the standard harmony neighbours. */
export function colorInfo(hexInput: string): ColorInfo {
  const { r, g, b } = hexToRgb(hexInput);
  const hex = rgbToHex(r, g, b);
  const { h, s, l } = rgbToHsl(r, g, b);
  const k = 1 - Math.max(r, g, b) / 255;
  const cmyk =
    k === 1
      ? "cmyk(0%, 0%, 0%, 100%)"
      : `cmyk(${Math.round(((1 - r / 255 - k) / (1 - k)) * 100)}%, ${Math.round(
          ((1 - g / 255 - k) / (1 - k)) * 100,
        )}%, ${Math.round(((1 - b / 255 - k) / (1 - k)) * 100)}%, ${Math.round(k * 100)}%)`;
  const lum = luminanceOf(r, g, b);
  const mix = (t: number, target: "white" | "black") =>
    target === "white"
      ? rgbToHex(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t)
      : rgbToHex(r * (1 - t), g * (1 - t), b * (1 - t));
  return {
    hex,
    r,
    g,
    b,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${h}, ${s}%, ${l}%)`,
    cmyk,
    h,
    s,
    l,
    luminance: Math.round(lum * 1000) / 1000,
    textOn: lum > 0.4 ? "#111827" : "#ffffff",
    tints: [0.2, 0.4, 0.6, 0.8].map((t) => mix(t, "white")),
    shades: [0.2, 0.4, 0.6, 0.8].map((t) => mix(t, "black")),
    complementary: hslToHex(h + 180, s, l),
    analogous: [hslToHex(h + 30, s, l), hslToHex(h - 30, s, l)],
    triadic: [hslToHex(h + 120, s, l), hslToHex(h + 240, s, l)],
  };
}
