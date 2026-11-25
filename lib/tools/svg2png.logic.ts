/**
 * SVG to PNG — sizing and validation for the in-browser rasteriser.
 * The drawing itself happens on a canvas in the component; this module
 * holds the pure parts so they can be tested.
 */

export const MAX_SIDE = 16384;
export const MAX_PIXELS = 100_000_000;
export const MAX_SVG_BYTES = 10 * 1024 * 1024;

const UNIT_TO_PX: Record<string, number> = {
  px: 1,
  "": 1,
  pt: 96 / 72,
  pc: 16,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
};

function lengthToPx(value: string | null | undefined): number | null {
  if (!value) return null;
  const m = value.trim().match(/^([0-9]*\.?[0-9]+)\s*(px|pt|pc|in|cm|mm|%|em|rem)?$/i);
  if (!m) return null;
  const unit = (m[2] ?? "").toLowerCase();
  if (unit === "%" || unit === "em" || unit === "rem") return null; // relative: fall back to viewBox
  const n = Number(m[1]);
  return n > 0 ? n * UNIT_TO_PX[unit] : null;
}

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return m ? (m[2] ?? m[3] ?? null) : null;
}

export function isSvgText(text: string): boolean {
  return /<svg[\s>]/i.test(text);
}

/** Natural size of the SVG in CSS pixels (width/height, else viewBox, else 300x150). */
export function parseSvgSize(svg: string): { width: number; height: number; source: "attributes" | "viewBox" | "default" } {
  const tagMatch = svg.match(/<svg\b[^>]*>/i);
  if (!tagMatch) throw new Error("This does not look like an SVG file (no <svg> element found).");
  const tag = tagMatch[0];
  const w = lengthToPx(attr(tag, "width"));
  const h = lengthToPx(attr(tag, "height"));
  const vb = attr(tag, "viewBox");
  let vbW: number | null = null;
  let vbH: number | null = null;
  if (vb) {
    const parts = vb.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
      vbW = parts[2];
      vbH = parts[3];
    }
  }
  if (w && h) return { width: w, height: h, source: "attributes" };
  if (vbW && vbH) {
    if (w) return { width: w, height: (w * vbH) / vbW, source: "attributes" };
    if (h) return { width: (h * vbW) / vbH, height: h, source: "attributes" };
    return { width: vbW, height: vbH, source: "viewBox" };
  }
  return { width: 300, height: 150, source: "default" };
}

/** Adds the SVG namespace when missing — browsers refuse to load such SVGs as images. */
export function ensureNamespace(svg: string): string {
  return /<svg\b[^>]*\sxmlns\s*=/i.test(svg) ? svg : svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
}

export type OutputFormat = "png" | "jpeg" | "webp";

export const FORMATS: Array<{ value: OutputFormat; label: string; mime: string; ext: string }> = [
  { value: "png", label: "PNG (transparent background)", mime: "image/png", ext: "png" },
  { value: "jpeg", label: "JPG (no transparency)", mime: "image/jpeg", ext: "jpg" },
  { value: "webp", label: "WebP", mime: "image/webp", ext: "webp" },
];

export interface OutputSize {
  width: number;
  height: number;
}

/** Output size from a width in pixels (height keeps the aspect ratio) or a scale factor. */
export function outputSize(
  natural: { width: number; height: number },
  mode: { kind: "scale"; scale: number } | { kind: "width"; width: number },
): OutputSize {
  const scale = mode.kind === "scale" ? mode.scale : mode.width / natural.width;
  if (!(scale > 0) || !Number.isFinite(scale)) throw new Error("Choose a size above zero.");
  const width = Math.max(1, Math.round(natural.width * scale));
  const height = Math.max(1, Math.round(natural.height * scale));
  if (width > MAX_SIDE || height > MAX_SIDE) {
    throw new Error(`That would be ${width}×${height} px. Browsers can draw at most ${MAX_SIDE} px per side — pick a smaller size.`);
  }
  if (width * height > MAX_PIXELS) {
    throw new Error(`That is ${(width * height / 1e6).toFixed(0)} megapixels — too large for most browsers. Try a smaller size.`);
  }
  return { width, height };
}

export function outputFileName(inputName: string, ext: string): string {
  const base = inputName.replace(/\.svg$/i, "").replace(/[\\/:*?"<>|]+/g, "-").trim();
  return `${base || "image"}.${ext}`;
}
