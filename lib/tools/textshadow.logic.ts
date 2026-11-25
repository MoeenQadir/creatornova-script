/** CSS text-shadow builder with up to eight stacked layers and a few ready-made effects. */

import { toRgba } from "./cssgen.logic";

export interface ShadowLayer {
  x: number;
  y: number;
  blur: number;
  colorHex: string;
  /** Opacity in percent. */
  opacity: number;
}

export const LAYERS_MAX = 8;
export const OFFSET_MAX = 60;
export const BLUR_MAX = 80;

export function layerProblem(l: ShadowLayer): string | null {
  if (!Number.isFinite(l.x) || !Number.isFinite(l.y) || Math.abs(l.x) > OFFSET_MAX || Math.abs(l.y) > OFFSET_MAX) return `Offsets must be from -${OFFSET_MAX} to ${OFFSET_MAX} px.`;
  if (!Number.isFinite(l.blur) || l.blur < 0 || l.blur > BLUR_MAX) return `Blur must be from 0 to ${BLUR_MAX} px.`;
  if (!/^#[0-9a-f]{6}$/i.test(l.colorHex)) return "Use a six-digit hex colour such as #000000.";
  if (!(l.opacity >= 0 && l.opacity <= 100)) return "Opacity must be from 0 to 100 percent.";
  return null;
}

export function layersProblem(layers: ShadowLayer[]): string | null {
  if (layers.length < 1) return "Keep at least one layer.";
  if (layers.length > LAYERS_MAX) return `Use at most ${LAYERS_MAX} layers.`;
  for (const l of layers) {
    const p = layerProblem(l);
    if (p) return p;
  }
  return null;
}

export function layerValue(l: ShadowLayer): string {
  return `${Math.round(l.x)}px ${Math.round(l.y)}px ${Math.round(l.blur)}px ${toRgba(l.colorHex, l.opacity)}`;
}

/** The value of text-shadow: layers joined by commas. The first layer is painted on top. */
export function buildTextShadow(layers: ShadowLayer[]): string {
  return layers.map(layerValue).join(", ");
}

export interface TextShadowPreset {
  id: string;
  label: string;
  layers: ShadowLayer[];
  /** Text and background colours that make the effect visible. */
  text: string;
  background: string;
}

const L = (x: number, y: number, blur: number, colorHex: string, opacity = 100): ShadowLayer => ({ x, y, blur, colorHex, opacity });

export const TEXT_SHADOW_PRESETS: TextShadowPreset[] = [
  { id: "soft", label: "Soft", layers: [L(0, 2, 4, "#000000", 30)], text: "#1e293b", background: "#f8fafc" },
  { id: "glow", label: "Neon glow", layers: [L(0, 0, 6, "#ffffff"), L(0, 0, 14, "#22d3ee"), L(0, 0, 28, "#22d3ee"), L(0, 0, 48, "#0891b2")], text: "#ecfeff", background: "#0f172a" },
  { id: "outline", label: "Outline", layers: [L(-1, -1, 0, "#1e1b4b"), L(1, -1, 0, "#1e1b4b"), L(-1, 1, 0, "#1e1b4b"), L(1, 1, 0, "#1e1b4b")], text: "#fef08a", background: "#c7d2fe" },
  { id: "retro", label: "Retro 3D", layers: [L(1, 1, 0, "#7c3aed"), L(2, 2, 0, "#7c3aed"), L(3, 3, 0, "#7c3aed"), L(4, 4, 0, "#4c1d95")], text: "#fde68a", background: "#312e81" },
  { id: "long", label: "Long shadow", layers: [L(2, 2, 0, "#0f172a", 90), L(4, 4, 0, "#0f172a", 70), L(6, 6, 0, "#0f172a", 50), L(8, 8, 0, "#0f172a", 30), L(10, 10, 0, "#0f172a", 15)], text: "#ffffff", background: "#2563eb" },
];

export const DEFAULT_LAYER: ShadowLayer = L(2, 2, 4, "#000000", 40);

/** The full declaration. Several layers go on separate lines so the result is easy to read and edit. */
export function buildTextShadowCss(layers: ShadowLayer[]): string {
  const values = layers.map(layerValue);
  return values.length === 1 ? `text-shadow: ${values[0]};` : `text-shadow:\n  ${values.join(",\n  ")};`;
}
