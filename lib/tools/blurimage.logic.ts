/**
 * Pixel operations for the blur image tool: a box blur run three times (which
 * closely approximates a Gaussian blur), pixelation and a solid fill. All of
 * them can work on a rectangle, and only read pixels inside that rectangle, so
 * nothing from the area around it bleeds in. Pure functions on RGBA data.
 */

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** A rectangle in whole pixels. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A rectangle as fractions of the picture (0 to 1), so it fits any resolution. */
export type NormRect = Rect;

export type BlurMode = "blur" | "pixelate" | "box";

export const MAX_MEGAPIXELS = 40;

export function imageSizeProblem(width: number, height: number): string | null {
  if (width < 1 || height < 1) return "This picture has no pixels.";
  if (width * height > MAX_MEGAPIXELS * 1_000_000) return `This picture is larger than ${MAX_MEGAPIXELS} megapixels. Make it smaller first.`;
  return null;
}

/** Builds a normalised rectangle from two drag points (fractions). Returns null for a tiny drag. */
export function normFromPoints(x0: number, y0: number, x1: number, y1: number, minSize = 0.01): NormRect | null {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const ax = clamp(Math.min(x0, x1));
  const ay = clamp(Math.min(y0, y1));
  const bx = clamp(Math.max(x0, x1));
  const by = clamp(Math.max(y0, y1));
  const w = bx - ax;
  const h = by - ay;
  if (w < minSize || h < minSize) return null;
  return { x: ax, y: ay, w, h };
}

/** Converts a normalised rectangle to whole pixels, growing outwards so the edges are always covered. */
export function toPixelRect(n: NormRect, width: number, height: number): Rect | null {
  const x0 = Math.max(0, Math.floor(n.x * width));
  const y0 = Math.max(0, Math.floor(n.y * height));
  const x1 = Math.min(width, Math.ceil((n.x + n.w) * width));
  const y1 = Math.min(height, Math.ceil((n.y + n.h) * height));
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Blur radius in pixels for a strength of 1 to 50. It scales with the picture so a preview matches the export. */
export function blurRadius(strength: number, width: number, height: number): number {
  return Math.max(1, Math.round((strength * Math.max(width, height)) / 1000));
}

/** Pixelation block size in pixels for a strength of 1 to 50. */
export function pixelBlock(strength: number, width: number, height: number): number {
  return Math.max(2, Math.round((strength * Math.max(width, height)) / 500));
}

function extract(p: Pixels, r: Rect): Uint8ClampedArray {
  const out = new Uint8ClampedArray(r.w * r.h * 4);
  for (let y = 0; y < r.h; y++) {
    const from = ((r.y + y) * p.width + r.x) * 4;
    out.set(p.data.subarray(from, from + r.w * 4), y * r.w * 4);
  }
  return out;
}

function store(p: Pixels, r: Rect, buf: Uint8ClampedArray): void {
  for (let y = 0; y < r.h; y++) {
    p.data.set(buf.subarray(y * r.w * 4, (y + 1) * r.w * 4), ((r.y + y) * p.width + r.x) * 4);
  }
}

/** One box blur pass along a line of `n` pixels. `step` is the distance between neighbours in the buffer. */
function blurLine(src: Uint8ClampedArray, dst: Uint8ClampedArray, start: number, n: number, step: number, radius: number): void {
  const div = 2 * radius + 1;
  for (let c = 0; c < 4; c++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += src[start + Math.min(n - 1, Math.max(0, k)) * step + c];
    for (let i = 0; i < n; i++) {
      dst[start + i * step + c] = sum / div;
      sum += src[start + Math.min(n - 1, i + radius + 1) * step + c] - src[start + Math.max(0, i - radius) * step + c];
    }
  }
}

/** Blurs a rectangle in place. Three box passes in each direction give a smooth, Gaussian-like result. */
export function blurRegion(p: Pixels, rect: Rect, radius: number): void {
  const r = Math.min(Math.max(1, Math.round(radius)), Math.max(rect.w, rect.h));
  const a = extract(p, rect);
  const b = new Uint8ClampedArray(a.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < rect.h; y++) blurLine(a, b, y * rect.w * 4, rect.w, 4, r);
    for (let x = 0; x < rect.w; x++) blurLine(b, a, x * 4, rect.h, rect.w * 4, r);
  }
  store(p, rect, a);
}

/** Replaces each block of a rectangle with its average colour. Blocks start at the rectangle's top left corner. */
export function pixelateRegion(p: Pixels, rect: Rect, block: number): void {
  const size = Math.max(2, Math.round(block));
  for (let by = rect.y; by < rect.y + rect.h; by += size) {
    for (let bx = rect.x; bx < rect.x + rect.w; bx += size) {
      const x1 = Math.min(rect.x + rect.w, bx + size);
      const y1 = Math.min(rect.y + rect.h, by + size);
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let y = by; y < y1; y++) {
        for (let x = bx; x < x1; x++) {
          const i = (y * p.width + x) * 4;
          r += p.data[i];
          g += p.data[i + 1];
          b += p.data[i + 2];
          a += p.data[i + 3];
        }
      }
      const count = (x1 - bx) * (y1 - by);
      for (let y = by; y < y1; y++) {
        for (let x = bx; x < x1; x++) {
          const i = (y * p.width + x) * 4;
          p.data[i] = r / count;
          p.data[i + 1] = g / count;
          p.data[i + 2] = b / count;
          p.data[i + 3] = a / count;
        }
      }
    }
  }
}

/** Covers a rectangle with one solid colour. */
export function fillRegion(p: Pixels, rect: Rect, rgb: [number, number, number]): void {
  for (let y = rect.y; y < rect.y + rect.h; y++) {
    for (let x = rect.x; x < rect.x + rect.w; x++) {
      const i = (y * p.width + x) * 4;
      p.data[i] = rgb[0];
      p.data[i + 1] = rgb[1];
      p.data[i + 2] = rgb[2];
      p.data[i + 3] = 255;
    }
  }
}

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export interface EffectOptions {
  mode: BlurMode;
  /** 1 to 50. */
  strength: number;
  /** Fill colour for the solid box. */
  color: [number, number, number];
}

/** Applies the effect to each normalised rectangle, or to the whole picture when `regions` is null. */
export function applyEffect(p: Pixels, o: EffectOptions, regions: NormRect[] | null): void {
  const rects: Rect[] =
    regions === null
      ? [{ x: 0, y: 0, w: p.width, h: p.height }]
      : regions.map((n) => toPixelRect(n, p.width, p.height)).filter((r): r is Rect => r !== null);
  for (const rect of rects) {
    if (o.mode === "blur") blurRegion(p, rect, blurRadius(o.strength, p.width, p.height));
    else if (o.mode === "pixelate") pixelateRegion(p, rect, pixelBlock(o.strength, p.width, p.height));
    else fillRegion(p, rect, o.color);
  }
}
