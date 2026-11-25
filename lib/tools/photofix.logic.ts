/**
 * Photo enhancer maths — brightness/contrast LUTs, saturation mixing,
 * white-balance temperature shift and unsharp-mask sharpening. Operates on
 * RGBA pixel buffers so it is fully testable without a canvas.
 *
 * Honest scope: classical filters only (no AI enhancement).
 */

export const MIN_ADJ = -100;
export const MAX_ADJ = 100;

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/** Brightness: uniform offset scaled to the ±255 range. */
export function brightnessLUT(brightness: number): Uint8ClampedArray {
  if (brightness < MIN_ADJ || brightness > MAX_ADJ) throw new Error("Brightness must be between -100 and 100.");
  const off = Math.round(brightness * 2.55);
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) lut[i] = clamp255(i + off);
  return lut;
}

/** Contrast: the classic GIMP-style factor around a mid pivot. */
export function contrastLUT(contrast: number): Uint8ClampedArray {
  if (contrast < MIN_ADJ || contrast > MAX_ADJ) throw new Error("Contrast must be between -100 and 100.");
  const c = contrast * 2.55;
  const factor = (259 * (c + 255)) / (255 * (259 - c));
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) lut[i] = clamp255(Math.round(factor * (i - 128) + 128));
  return lut;
}

export interface Adjustments {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  temperature: number; // -100 (cool) .. 100 (warm)
}

/** Applies per-pixel adjustments in place on an RGBA buffer. */
export function applyAdjustments(data: Uint8ClampedArray, adj: Adjustments): void {
  const bright = brightnessLUT(adj.brightness);
  const contrast = contrastLUT(adj.contrast);
  const satFactor = 1 + adj.saturation / 100;
  const warm = adj.temperature / 100; // positive warms, negative cools

  const rShift = Math.round(warm * 20);
  const bShift = Math.round(-warm * 20);

  for (let i = 0; i < data.length; i += 4) {
    let r = contrast[bright[data[i]]];
    let g = contrast[bright[data[i + 1]]];
    let b = contrast[bright[data[i + 2]]];

    // Saturation: mix each channel toward its luma.
    if (satFactor !== 1) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      r = clamp255(luma + (r - luma) * satFactor);
      g = clamp255(luma + (g - luma) * satFactor);
      b = clamp255(luma + (b - luma) * satFactor);
    }

    if (warm !== 0) {
      r = clamp255(r + rShift);
      b = clamp255(b + bShift);
    }

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

/** Amount 0..100; 0 leaves the pixels untouched. */
export function sharpen(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number,
): void {
  if (amount < 0 || amount > 100) throw new Error("Sharpen amount must be between 0 and 100.");
  if (amount === 0) return;
  if (width < 3 || height < 3) return; // kernel doesn't fit

  const mix = amount / 100;
  const src = new Uint8ClampedArray(data); // snapshot for neighbourhood reads

  const at = (x: number, y: number, c: number) => src[(y * width + x) * 4 + c];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      for (let c = 0; c < 3; c++) {
        const centre = at(x, y, c);
        const kernelValue =
          5 * centre -
          at(x - 1, y, c) -
          at(x + 1, y, c) -
          at(x, y - 1, c) -
          at(x, y + 1, c);
        const idx = (y * width + x) * 4 + c;
        data[idx] = clamp255(centre + (kernelValue - centre) * mix);
      }
    }
  }
}

export interface EnhanceStats {
  pixels: number;
}

export function enhanceStats(width: number, height: number): EnhanceStats {
  return { pixels: width * height };
}
