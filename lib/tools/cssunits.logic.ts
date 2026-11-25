/**
 * CSS unit converter. Everything converts through pixels. Absolute units use
 * the CSS reference values (1in = 96px = 2.54cm = 72pt = 6pc). Relative units
 * depend on context you supply: rem uses the root font size, em and % use the
 * parent font size, vw and vh use the viewport.
 */

export type CssUnit = "px" | "rem" | "em" | "pt" | "pc" | "in" | "cm" | "mm" | "%" | "vw" | "vh";

export const CSS_UNITS: CssUnit[] = ["px", "rem", "em", "pt", "pc", "in", "cm", "mm", "%", "vw", "vh"];

export interface CssContext {
  /** Root font size in px; what 1rem equals. Browsers default to 16. */
  rootPx: number;
  /** Parent font size in px; what 1em (and 100%) equals. */
  parentPx: number;
  viewportWidth: number;
  viewportHeight: number;
}

export const DEFAULT_CONTEXT: CssContext = { rootPx: 16, parentPx: 16, viewportWidth: 1920, viewportHeight: 1080 };

export const UNIT_LABELS: Record<CssUnit, string> = {
  px: "Pixels (px)",
  rem: "Root em (rem)",
  em: "Em (em)",
  pt: "Points (pt)",
  pc: "Picas (pc)",
  in: "Inches (in)",
  cm: "Centimetres (cm)",
  mm: "Millimetres (mm)",
  "%": "Percent of parent font (%)",
  vw: "Viewport width (vw)",
  vh: "Viewport height (vh)",
};

/** Pixels per one of each unit for a context. */
export function pixelsPerUnit(unit: CssUnit, ctx: CssContext): number {
  switch (unit) {
    case "px":
      return 1;
    case "rem":
      return ctx.rootPx;
    case "em":
      return ctx.parentPx;
    case "pt":
      return 96 / 72;
    case "pc":
      return 16;
    case "in":
      return 96;
    case "cm":
      return 96 / 2.54;
    case "mm":
      return 96 / 25.4;
    case "%":
      return ctx.parentPx / 100;
    case "vw":
      return ctx.viewportWidth / 100;
    case "vh":
      return ctx.viewportHeight / 100;
  }
}

export function contextProblems(ctx: CssContext): string[] {
  const problems: string[] = [];
  const check = (v: number, label: string) => {
    if (!Number.isFinite(v) || v <= 0) problems.push(`${label} must be a number greater than zero.`);
  };
  check(ctx.rootPx, "The root font size");
  check(ctx.parentPx, "The parent font size");
  check(ctx.viewportWidth, "The viewport width");
  check(ctx.viewportHeight, "The viewport height");
  return problems;
}

export function toPixels(value: number, unit: CssUnit, ctx: CssContext): number {
  return value * pixelsPerUnit(unit, ctx);
}

export function fromPixels(px: number, unit: CssUnit, ctx: CssContext): number {
  return px / pixelsPerUnit(unit, ctx);
}

export function convertCss(value: number, from: CssUnit, to: CssUnit, ctx: CssContext): number {
  return fromPixels(toPixels(value, from, ctx), to, ctx);
}

/** Converts to every unit at once. */
export function convertAll(value: number, from: CssUnit, ctx: CssContext): Record<CssUnit, number> {
  const px = toPixels(value, from, ctx);
  const out = {} as Record<CssUnit, number>;
  for (const unit of CSS_UNITS) out[unit] = fromPixels(px, unit, ctx);
  return out;
}

/** Up to 4 decimals, without trailing zeros, and no exponent for normal sizes. */
export function formatCss(value: number): string {
  if (!Number.isFinite(value)) return "";
  const rounded = Math.round(value * 10000) / 10000;
  if (Object.is(rounded, -0)) return "0";
  return String(rounded);
}

export const COMMON_PX = [1, 2, 4, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80, 96];

export interface PxRow {
  px: number;
  rem: number;
  em: number;
  pt: number;
}

/** A reference table of common pixel sizes. */
export function pxTable(ctx: CssContext, sizes: number[] = COMMON_PX): PxRow[] {
  return sizes.map((px) => ({
    px,
    rem: fromPixels(px, "rem", ctx),
    em: fromPixels(px, "em", ctx),
    pt: fromPixels(px, "pt", ctx),
  }));
}
