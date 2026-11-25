/**
 * Pixel filters for the image filter tools. Every filter follows the CSS filter
 * definitions (brightness, contrast, saturate, hue-rotate, grayscale, sepia,
 * invert) so a result matches what a browser would draw, but they run on raw
 * RGBA data so they work in every browser and on full size exports.
 */

export interface FilterSettings {
  /** Percent, 100 is unchanged. */
  brightness: number;
  contrast: number;
  saturation: number;
  /** Degrees, -180 to 180. */
  hue: number;
  /** -100 (cool) to 100 (warm). */
  warmth: number;
  /** Percent, 0 is unchanged. */
  grayscale: number;
  sepia: number;
  invert: number;
  /** When set (0 to 255) the picture becomes pure black and white at this brightness. */
  threshold: number | null;
}

export const DEFAULT_FILTERS: FilterSettings = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  warmth: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  threshold: null,
};

export const FILTER_LIMITS = {
  brightness: { min: 0, max: 200 },
  contrast: { min: 0, max: 200 },
  saturation: { min: 0, max: 300 },
  hue: { min: -180, max: 180 },
  warmth: { min: -100, max: 100 },
  grayscale: { min: 0, max: 100 },
  sepia: { min: 0, max: 100 },
  invert: { min: 0, max: 100 },
} as const;

export interface FilterPreset {
  id: string;
  label: string;
  settings: Partial<FilterSettings>;
}

export const FILTER_PRESETS: FilterPreset[] = [
  { id: "original", label: "Original", settings: {} },
  { id: "bw", label: "Black and white", settings: { grayscale: 100, contrast: 110 } },
  { id: "bw-hard", label: "Pure black and white", settings: { grayscale: 100, threshold: 128 } },
  { id: "sepia", label: "Sepia", settings: { sepia: 100 } },
  { id: "vintage", label: "Vintage", settings: { sepia: 40, contrast: 90, brightness: 105, saturation: 85, warmth: 20 } },
  { id: "warm", label: "Warm", settings: { warmth: 35, saturation: 110 } },
  { id: "cool", label: "Cool", settings: { warmth: -35, saturation: 105 } },
  { id: "fade", label: "Faded", settings: { contrast: 85, brightness: 110, saturation: 80 } },
  { id: "vivid", label: "Vivid", settings: { saturation: 140, contrast: 110 } },
  { id: "negative", label: "Negative", settings: { invert: 100 } },
];

export function presetSettings(id: string): FilterSettings {
  const p = FILTER_PRESETS.find((x) => x.id === id);
  return { ...DEFAULT_FILTERS, ...(p?.settings ?? {}) };
}

export function isUnchanged(s: FilterSettings): boolean {
  return (Object.keys(DEFAULT_FILTERS) as (keyof FilterSettings)[]).every((k) => s[k] === DEFAULT_FILTERS[k]);
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/**
 * Applies the filters in place to RGBA data. The order is brightness,
 * contrast, saturation, hue, warmth, grayscale, sepia, invert and finally the
 * optional black and white threshold. Alpha is never changed.
 */
export function applyFilters(data: Uint8ClampedArray | number[], s: FilterSettings): void {
  const brightness = s.brightness / 100;
  const contrast = s.contrast / 100;
  const sat = s.saturation / 100;
  const rad = (s.hue * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const warm = s.warmth / 100;
  const gray = Math.min(1, Math.max(0, s.grayscale / 100));
  const sepia = Math.min(1, Math.max(0, s.sepia / 100));
  const invert = Math.min(1, Math.max(0, s.invert / 100));

  // Saturate and hue-rotate matrices from the CSS filter effects specification.
  const sm = [
    0.213 + 0.787 * sat, 0.715 - 0.715 * sat, 0.072 - 0.072 * sat,
    0.213 - 0.213 * sat, 0.715 + 0.285 * sat, 0.072 - 0.072 * sat,
    0.213 - 0.213 * sat, 0.715 - 0.715 * sat, 0.072 + 0.928 * sat,
  ];
  const hm = [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ];
  const gm = [
    0.2126 + 0.7874 * (1 - gray), 0.7152 - 0.7152 * (1 - gray), 0.0722 - 0.0722 * (1 - gray),
    0.2126 - 0.2126 * (1 - gray), 0.7152 + 0.2848 * (1 - gray), 0.0722 - 0.0722 * (1 - gray),
    0.2126 - 0.2126 * (1 - gray), 0.7152 - 0.7152 * (1 - gray), 0.0722 + 0.9278 * (1 - gray),
  ];
  const pm = [
    0.393 + 0.607 * (1 - sepia), 0.769 - 0.769 * (1 - sepia), 0.189 - 0.189 * (1 - sepia),
    0.349 - 0.349 * (1 - sepia), 0.686 + 0.314 * (1 - sepia), 0.168 - 0.168 * (1 - sepia),
    0.272 - 0.272 * (1 - sepia), 0.534 - 0.534 * (1 - sepia), 0.131 + 0.869 * (1 - sepia),
  ];
  const doSat = sat !== 1;
  const doHue = s.hue !== 0;
  const doGray = gray > 0;
  const doSepia = sepia > 0;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (brightness !== 1) {
      r = clamp(r * brightness);
      g = clamp(g * brightness);
      b = clamp(b * brightness);
    }
    if (contrast !== 1) {
      const off = 127.5 - 127.5 * contrast;
      r = clamp(r * contrast + off);
      g = clamp(g * contrast + off);
      b = clamp(b * contrast + off);
    }
    if (doSat) {
      const nr = sm[0] * r + sm[1] * g + sm[2] * b;
      const ng = sm[3] * r + sm[4] * g + sm[5] * b;
      const nb = sm[6] * r + sm[7] * g + sm[8] * b;
      r = clamp(nr);
      g = clamp(ng);
      b = clamp(nb);
    }
    if (doHue) {
      const nr = hm[0] * r + hm[1] * g + hm[2] * b;
      const ng = hm[3] * r + hm[4] * g + hm[5] * b;
      const nb = hm[6] * r + hm[7] * g + hm[8] * b;
      r = clamp(nr);
      g = clamp(ng);
      b = clamp(nb);
    }
    if (warm !== 0) {
      r = clamp(r * (1 + warm * 0.25));
      b = clamp(b * (1 - warm * 0.25));
    }
    if (doGray) {
      const nr = gm[0] * r + gm[1] * g + gm[2] * b;
      const ng = gm[3] * r + gm[4] * g + gm[5] * b;
      const nb = gm[6] * r + gm[7] * g + gm[8] * b;
      r = clamp(nr);
      g = clamp(ng);
      b = clamp(nb);
    }
    if (doSepia) {
      const nr = pm[0] * r + pm[1] * g + pm[2] * b;
      const ng = pm[3] * r + pm[4] * g + pm[5] * b;
      const nb = pm[6] * r + pm[7] * g + pm[8] * b;
      r = clamp(nr);
      g = clamp(ng);
      b = clamp(nb);
    }
    if (invert > 0) {
      r = r * (1 - 2 * invert) + 255 * invert;
      g = g * (1 - 2 * invert) + 255 * invert;
      b = b * (1 - 2 * invert) + 255 * invert;
    }
    if (s.threshold !== null) {
      const v = 0.2126 * r + 0.7152 * g + 0.0722 * b >= s.threshold ? 255 : 0;
      r = v;
      g = v;
      b = v;
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

/** Largest picture the editor will process, in pixels. */
export const MAX_FILTER_PIXELS = 60_000_000;

export function filterSizeProblem(width: number, height: number): string | null {
  if (width * height > MAX_FILTER_PIXELS) return "This picture is larger than 60 megapixels. Resize it first, then add the filter.";
  return null;
}
