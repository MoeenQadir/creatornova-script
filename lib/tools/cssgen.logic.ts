/**
 * CSS value builders — box shadow, border radius, gradient.
 * Pure string builders, tested.
 */

import { hexToRgb } from "./palette.logic";

export interface BoxShadowInput {
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
  colorHex: string;
  opacityPercent: number;
  inset: boolean;
}

/** #rrggbb + alpha% → rgba(...) */
export function toRgba(colorHex: string, opacityPercent: number): string {
  const { r, g, b } = hexToRgb(colorHex);
  const a = Math.max(0, Math.min(100, opacityPercent)) / 100;
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2).replace(/0+$/, "").replace(/\.$/, "") || "0"})`;
}

export function buildBoxShadow(i: BoxShadowInput): string {
  const parts = [
    `${Math.round(i.offsetX)}px`,
    `${Math.round(i.offsetY)}px`,
    `${Math.round(i.blur)}px`,
    `${Math.round(i.spread)}px`,
    toRgba(i.colorHex, i.opacityPercent),
  ];
  return `${i.inset ? "inset " : ""}${parts.join(" ")}`;
}

export interface BorderRadiusInput {
  topLeft: number;
  topRight: number;
  bottomRight: number;
  bottomLeft: number;
  unit: "px" | "%" | "rem";
}

/** Collapse four corner values (top-left, top-right, bottom-right, bottom-left) the way CSS shorthand does. */
export function collapseCorners(values: readonly string[]): string {
  const [tl, tr, br, bl] = values;
  if (tl === tr && tr === br && br === bl) return tl;
  if (tl === br && tr === bl) return `${tl} ${tr}`;
  if (tr === bl) return `${tl} ${tr} ${br}`;
  return `${tl} ${tr} ${br} ${bl}`;
}

/** px and % are whole numbers; rem keeps up to 3 decimals (0.5rem, 0.375rem); zero is written as a bare 0. */
function radiusLength(n: number, unit: BorderRadiusInput["unit"]): string {
  const v = unit === "rem" ? Math.round(n * 1000) / 1000 : Math.round(n);
  return v === 0 ? "0" : `${v}${unit}`;
}

/** CSS shorthand: collapse 4 corners when values repeat. */
export function buildBorderRadius(i: BorderRadiusInput): string {
  return collapseCorners([i.topLeft, i.topRight, i.bottomRight, i.bottomLeft].map((n) => radiusLength(n, i.unit)));
}

/**
 * Organic "blob" shape from four handle positions (each 0-100 %), the
 * technique behind fancy-border-radius: the top handle splits the top edge,
 * the right handle splits the right edge, and so on. Every edge stays
 * touched, so the shape never collapses into a smaller box.
 */
export interface BlobHandles {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export function buildBlobRadius(b: BlobHandles): string {
  const c = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
  const [t, r, bo, l] = [c(b.top), c(b.right), c(b.bottom), c(b.left)];
  const horizontal = collapseCorners([t, 100 - t, 100 - bo, bo].map((n) => `${n}%`));
  const vertical = collapseCorners([l, r, 100 - r, 100 - l].map((n) => `${n}%`));
  return horizontal === vertical ? horizontal : `${horizontal} / ${vertical}`;
}

/** A pleasant random blob: handles stay between 20 and 80 % so the shape never gets a sharp corner. */
export function randomBlob(rand: () => number = Math.random): BlobHandles {
  const pick = () => 20 + Math.round(rand() * 60);
  return { top: pick(), right: pick(), bottom: pick(), left: pick() };
}

/** Tailwind arbitrary class for a border-radius value. */
export function radiusTailwindClass(value: string): string {
  return `rounded-[${value.replace(/\s*\/\s*/g, "/").replace(/\s+/g, "_")}]`;
}

export interface GradientStop {
  colorHex: string;
  positionPercent: number;
}

export function buildLinearGradient(
  stops: GradientStop[],
  angleDeg: number,
): string {
  if (stops.length < 2) {
    throw new Error("A gradient needs at least two colour stops.");
  }
  const sorted = [...stops].sort((a, b) => a.positionPercent - b.positionPercent);
  const list = sorted
    .map((s) => `${s.colorHex} ${Math.round(s.positionPercent)}%`)
    .join(", ");
  return `linear-gradient(${Math.round(angleDeg)}deg, ${list})`;
}

/* ------------------------------------------------- gradients: all types */

export type GradientKind = "linear" | "radial" | "conic";
export type RadialShape = "circle" | "ellipse";

export const GRADIENT_POSITIONS = [
  "center",
  "top",
  "bottom",
  "left",
  "right",
  "top left",
  "top right",
  "bottom left",
  "bottom right",
] as const;
export type GradientPosition = (typeof GRADIENT_POSITIONS)[number];

export interface GradientSpec {
  kind: GradientKind;
  stops: GradientStop[];
  /** Linear: direction. Conic: where the sweep starts (0° = 12 o'clock). */
  angleDeg: number;
  shape: RadialShape;
  position: GradientPosition;
}

function stopList(stops: GradientStop[]): string {
  if (stops.length < 2) throw new Error("A gradient needs at least two colour stops.");
  return [...stops]
    .sort((a, b) => a.positionPercent - b.positionPercent)
    .map((s) => `${s.colorHex} ${Math.round(s.positionPercent)}%`)
    .join(", ");
}

/** The CSS value for any gradient type, e.g. `radial-gradient(circle at center, …)`. */
export function buildGradient(spec: GradientSpec): string {
  const list = stopList(spec.stops);
  if (spec.kind === "radial") return `radial-gradient(${spec.shape} at ${spec.position}, ${list})`;
  if (spec.kind === "conic") return `conic-gradient(from ${Math.round(spec.angleDeg)}deg at ${spec.position}, ${list})`;
  return `linear-gradient(${Math.round(spec.angleDeg)}deg, ${list})`;
}

/** Tailwind arbitrary-value class for the same gradient (spaces become underscores). */
export function gradientTailwindClass(css: string): string {
  return `bg-[${css.replace(/,\s+/g, ",").replace(/\s+/g, "_")}]`;
}

/** Fraction across (x) and down (y) for a keyword position. */
export function positionFraction(position: GradientPosition): { x: number; y: number } {
  const x = position.includes("left") ? 0 : position.includes("right") ? 1 : 0.5;
  const y = position.includes("top") ? 0 : position.includes("bottom") ? 1 : 0.5;
  return { x, y };
}

/**
 * Start and end points of a CSS linear gradient line in a w×h box, so a
 * canvas gradient matches what the browser draws: the line passes through
 * the centre at the CSS angle and is long enough to reach the far corners.
 */
export function linearGradientLine(angleDeg: number, w: number, h: number) {
  const a = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  return { x0: w / 2 - dx * half, y0: h / 2 - dy * half, x1: w / 2 + dx * half, y1: h / 2 + dy * half };
}

/** Radii of the CSS default `farthest-corner` ending shape. */
export function radialRadii(shape: RadialShape, cx: number, cy: number, w: number, h: number) {
  const dx = Math.max(cx, w - cx);
  const dy = Math.max(cy, h - cy);
  if (shape === "circle") {
    const r = Math.hypot(dx, dy);
    return { rx: r, ry: r };
  }
  // Same aspect ratio as farthest-side, scaled to pass through the corner.
  return { rx: dx * Math.SQRT2, ry: dy * Math.SQRT2 };
}

export interface GradientPreset {
  name: string;
  spec: Omit<GradientSpec, "shape" | "position"> & Partial<Pick<GradientSpec, "shape" | "position">>;
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  { name: "Ocean", spec: { kind: "linear", angleDeg: 135, stops: [{ colorHex: "#2563eb", positionPercent: 0 }, { colorHex: "#06b6d4", positionPercent: 100 }] } },
  { name: "Sunset", spec: { kind: "linear", angleDeg: 120, stops: [{ colorHex: "#f97316", positionPercent: 0 }, { colorHex: "#f43f5e", positionPercent: 50 }, { colorHex: "#9333ea", positionPercent: 100 }] } },
  { name: "Forest", spec: { kind: "linear", angleDeg: 160, stops: [{ colorHex: "#065f46", positionPercent: 0 }, { colorHex: "#84cc16", positionPercent: 100 }] } },
  { name: "Peach", spec: { kind: "linear", angleDeg: 90, stops: [{ colorHex: "#fecaca", positionPercent: 0 }, { colorHex: "#fde68a", positionPercent: 100 }] } },
  { name: "Midnight", spec: { kind: "linear", angleDeg: 180, stops: [{ colorHex: "#0f172a", positionPercent: 0 }, { colorHex: "#4338ca", positionPercent: 100 }] } },
  { name: "Aurora", spec: { kind: "linear", angleDeg: 45, stops: [{ colorHex: "#22d3ee", positionPercent: 0 }, { colorHex: "#a78bfa", positionPercent: 50 }, { colorHex: "#f472b6", positionPercent: 100 }] } },
  { name: "Glow", spec: { kind: "radial", angleDeg: 0, shape: "circle", position: "center", stops: [{ colorHex: "#fde68a", positionPercent: 0 }, { colorHex: "#f97316", positionPercent: 45 }, { colorHex: "#7c2d12", positionPercent: 100 }] } },
  { name: "Spotlight", spec: { kind: "radial", angleDeg: 0, shape: "ellipse", position: "top", stops: [{ colorHex: "#e0e7ff", positionPercent: 0 }, { colorHex: "#1e1b4b", positionPercent: 70 }] } },
  { name: "Colour wheel", spec: { kind: "conic", angleDeg: 0, position: "center", stops: [{ colorHex: "#ef4444", positionPercent: 0 }, { colorHex: "#f59e0b", positionPercent: 17 }, { colorHex: "#84cc16", positionPercent: 33 }, { colorHex: "#06b6d4", positionPercent: 50 }, { colorHex: "#6366f1", positionPercent: 67 }, { colorHex: "#d946ef", positionPercent: 83 }, { colorHex: "#ef4444", positionPercent: 100 }] } },
];
