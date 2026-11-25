/**
 * Colour maths — hex/rgb/hsl conversions and palette harmonies.
 * Pure functions, tested. Round-trip precision is kept via rounding.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Not a valid hex colour: ${hex}`);
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const part = (v: number) => clamp(v).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
        break;
      case gn:
        h = ((bn - rn) / d + 2) * 60;
        break;
      default:
        h = ((rn - gn) / d + 4) * 60;
    }
  }
  return { h, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let rgb: [number, number, number];
  const seg = Math.floor(h / 60) % 6;
  switch (seg) {
    case 0: rgb = [c, x, 0]; break;
    case 1: rgb = [x, c, 0]; break;
    case 2: rgb = [0, c, x]; break;
    case 3: rgb = [0, x, c]; break;
    case 4: rgb = [x, 0, c]; break;
    default: rgb = [c, 0, x];
  }
  return {
    r: Math.round((rgb[0] + m) * 255),
    g: Math.round((rgb[1] + m) * 255),
    b: Math.round((rgb[2] + m) * 255),
  };
}

export function hexToHsl(hex: string): Hsl {
  return rgbToHsl(hexToRgb(hex));
}

export function hslToHex(hsl: Hsl): string {
  return rgbToHex(hslToRgb(hsl));
}

export type HarmonyName = "complementary" | "analogous" | "triadic" | "tetradic" | "monochromatic";

const SHIFTS: Record<HarmonyName, (h: number) => number[]> = {
  complementary: (h) => [h, (h + 180) % 360],
  analogous: (h) => [(h + 300) % 360, h, (h + 60) % 360],
  triadic: (h) => [h, (h + 120) % 360, (h + 240) % 360],
  tetradic: (h) => [h, (h + 90) % 360, (h + 180) % 360, (h + 270) % 360],
  monochromatic: (h) => [h, h, h, h, h],
};

export interface PaletteSwatch {
  hex: string;
  label: string;
}

export function buildPalette(hex: string, harmony: HarmonyName): PaletteSwatch[] {
  const { h, s, l } = hexToHsl(hex);

  switch (harmony) {
    case "complementary":
      return [
        { hex: hex.startsWith("#") ? hex : `#${hex}`, label: "Base" },
        { hex: hslToHex({ h: (h + 180) % 360, s, l }), label: "Complement" },
      ];
    case "analogous":
      return [
        { hex: hslToHex({ h: (h + 330) % 360, s, l }), label: "−30°" },
        { hex: hex.startsWith("#") ? hex : `#${hex}`, label: "Base" },
        { hex: hslToHex({ h: (h + 30) % 360, s, l }), label: "+30°" },
      ];
    case "triadic":
      return [
        { hex: hex.startsWith("#") ? hex : `#${hex}`, label: "Base" },
        { hex: hslToHex({ h: (h + 120) % 360, s, l }), label: "+120°" },
        { hex: hslToHex({ h: (h + 240) % 360, s, l }), label: "+240°" },
      ];
    case "tetradic":
      return [
        { hex: hex.startsWith("#") ? hex : `#${hex}`, label: "Base" },
        { hex: hslToHex({ h: (h + 90) % 360, s, l }), label: "+90°" },
        { hex: hslToHex({ h: (h + 180) % 360, s, l }), label: "+180°" },
        { hex: hslToHex({ h: (h + 270) % 360, s, l }), label: "+270°" },
      ];
    case "monochromatic": {
      const light = Math.min(92, l + 25);
      const dark = Math.max(12, l - 25);
      return [
        { hex: hslToHex({ h, s, l: light }), label: "Lighter" },
        { hex: hex.startsWith("#") ? hex : `#${hex}`, label: "Base" },
        { hex: hslToHex({ h, s, l: dark }), label: "Darker" },
        { hex: hslToHex({ h, s: Math.max(8, s - 30), l }), label: "Muted" },
      ];
    }
  }
}

/* ------------------------------------------------------ extended helpers */

/** Always returns a 6-digit lowercase hex with a leading #. */
export function normalizeHex(hex: string): string {
  return rgbToHex(hexToRgb(hex));
}

export function toRgbString(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgb(${r}, ${g}, ${b})`;
}

export function toHslString(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  return `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;
}

export interface RampStep {
  hex: string;
  label: string;
  step: number;
}

/**
 * Tints and shades of one colour in 10% lightness steps. `steps` counts
 * each side, so steps=4 returns 4 lighter, the base, then 4 darker.
 */
export function buildRamp(hex: string, steps = 4): RampStep[] {
  const base = normalizeHex(hex);
  const { h, s, l } = hexToHsl(base);
  const out: RampStep[] = [];
  for (let i = steps; i >= 1; i--) {
    const t = i / steps;
    const light = Math.min(97, l + (97 - l) * t * 0.92);
    out.push({ hex: hslToHex({ h, s: Math.max(0, s - t * 12), l: light }), label: `tint ${i * 100}`, step: 100 + i * 100 });
  }
  out.push({ hex: base, label: "base", step: 500 });
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const dark = Math.max(4, l - l * t * 0.92);
    out.push({ hex: hslToHex({ h, s: Math.min(100, s + t * 6), l: dark }), label: `shade ${i * 100}`, step: 500 + i * 100 });
  }
  return out;
}

/** White or near-black text, whichever is readable on the given background. */
export function bestTextColor(hex: string): "#ffffff" | "#14243a" {
  const white = contrastRatio(hex, "#ffffff");
  const dark = contrastRatio(hex, "#14243a");
  return white >= dark ? "#ffffff" : "#14243a";
}

export interface WcagResult {
  ratio: number;
  aaText: boolean;
  aaaText: boolean;
  aaLarge: boolean;
  aaaLarge: boolean;
  grade: "AAA" | "AA" | "AA Large" | "Fail";
}

export function wcag(foreground: string, background: string): WcagResult {
  const ratio = contrastRatio(foreground, background);
  const aaText = ratio >= 4.5;
  const aaaText = ratio >= 7;
  const aaLarge = ratio >= 3;
  const aaaLarge = ratio >= 4.5;
  const grade: WcagResult["grade"] = aaaText ? "AAA" : aaText ? "AA" : aaLarge ? "AA Large" : "Fail";
  return { ratio, aaText, aaaText, aaLarge, aaaLarge, grade };
}

export type Blindness = "protanopia" | "deuteranopia" | "tritanopia" | "achromatopsia";

const BLINDNESS_MATRIX: Record<Blindness, number[][]> = {
  protanopia: [
    [0.567, 0.433, 0],
    [0.558, 0.442, 0],
    [0, 0.242, 0.758],
  ],
  deuteranopia: [
    [0.625, 0.375, 0],
    [0.7, 0.3, 0],
    [0, 0.3, 0.7],
  ],
  tritanopia: [
    [0.95, 0.05, 0],
    [0, 0.433, 0.567],
    [0, 0.475, 0.525],
  ],
  achromatopsia: [
    [0.299, 0.587, 0.114],
    [0.299, 0.587, 0.114],
    [0.299, 0.587, 0.114],
  ],
};

/** Approximate how a colour looks with a given colour-vision deficiency. */
export function simulateBlindness(hex: string, kind: Blindness): string {
  const { r, g, b } = hexToRgb(hex);
  const m = BLINDNESS_MATRIX[kind];
  return rgbToHex({
    r: m[0][0] * r + m[0][1] * g + m[0][2] * b,
    g: m[1][0] * r + m[1][1] * g + m[1][2] * b,
    b: m[2][0] * r + m[2][1] * g + m[2][2] * b,
  });
}

export interface ExportColor {
  hex: string;
  label: string;
}

/** CSS custom properties, one block per colour, with rgb and hsl helpers. */
export function exportCssVars(colors: ExportColor[], prefix = "color"): string {
  return colors
    .map((c, i) => {
      const name = `${prefix}-${c.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `swatch-${i + 1}`}`;
      return `  --${name}: ${normalizeHex(c.hex)};\n  --${name}-rgb: ${toRgbString(c.hex)};`;
    })
    .join("\n")
    .replace(/^/, ":root {\n") + "\n}";
}

/** A drop-in Tailwind colour object for tailwind.config.js. */
export function exportTailwind(colors: ExportColor[]): string {
  const entries = colors.map((c, i) => `    "${c.label.toLowerCase().replace(/[^a-z0-9]+/g, "-") || `swatch${i + 1}`}": "${normalizeHex(c.hex)}",`);
  return `// tailwind.config.js\ncolors: {\n  brand: {\n${entries.join("\n")}\n  },\n},`;
}

export function exportJson(colors: ExportColor[]): string {
  return JSON.stringify(
    colors.map((c, i) => ({
      name: c.label || `Swatch ${i + 1}`,
      hex: normalizeHex(c.hex),
      rgb: toRgbString(c.hex),
      hsl: toHslString(c.hex),
    })),
    null,
    2,
  );
}

/** Relative luminance + WCAG contrast ratio — used by the contrast strip. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const { r, g, b } = hexToRgb(hex);
    const f = (v: number) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const l1 = lum(a);
  const l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
