/** Glassmorphism: a frosted-glass panel made with backdrop-filter and a translucent fill. */

import { toRgba } from "./cssgen.logic";

export interface GlassOptions {
  /** Blur radius of whatever is behind the panel, in pixels. */
  blur: number;
  /** Colour saturation of the backdrop in percent, 100 leaves it unchanged. */
  saturate: number;
  colorHex: string;
  /** Opacity of the fill in percent. */
  opacity: number;
  borderOpacity: number;
  radius: number;
  shadow: boolean;
}

export const GLASS_LIMITS = { blur: { min: 0, max: 40 }, saturate: { min: 100, max: 200 }, opacity: { min: 0, max: 100 }, radius: { min: 0, max: 60 } };

export const DEFAULT_GLASS: GlassOptions = { blur: 12, saturate: 150, colorHex: "#ffffff", opacity: 20, borderOpacity: 30, radius: 16, shadow: true };

export const GLASS_PRESETS: { id: string; label: string; options: GlassOptions }[] = [
  { id: "frosted", label: "Frosted light", options: DEFAULT_GLASS },
  { id: "smoke", label: "Smoked dark", options: { blur: 16, saturate: 120, colorHex: "#0f172a", opacity: 45, borderOpacity: 20, radius: 20, shadow: true } },
  { id: "subtle", label: "Subtle", options: { blur: 6, saturate: 100, colorHex: "#ffffff", opacity: 10, borderOpacity: 18, radius: 12, shadow: false } },
  { id: "heavy", label: "Heavy frost", options: { blur: 28, saturate: 180, colorHex: "#ffffff", opacity: 32, borderOpacity: 40, radius: 24, shadow: true } },
];

export function glassProblem(o: GlassOptions): string | null {
  const L = GLASS_LIMITS;
  if (!/^#[0-9a-f]{6}$/i.test(o.colorHex)) return "Use a six-digit hex colour such as #ffffff.";
  if (!(o.blur >= L.blur.min && o.blur <= L.blur.max)) return `Blur must be from ${L.blur.min} to ${L.blur.max} px.`;
  if (!(o.saturate >= L.saturate.min && o.saturate <= L.saturate.max)) return `Saturation must be from ${L.saturate.min} to ${L.saturate.max} percent.`;
  if (!(o.opacity >= 0 && o.opacity <= 100) || !(o.borderOpacity >= 0 && o.borderOpacity <= 100)) return "Opacity values must be from 0 to 100 percent.";
  if (!(o.radius >= L.radius.min && o.radius <= L.radius.max)) return `Corner radius must be from ${L.radius.min} to ${L.radius.max} px.`;
  return null;
}

/** The backdrop-filter value. Saturation is left out when it is 100. */
export function backdropValue(o: GlassOptions): string {
  const parts = [`blur(${Math.round(o.blur)}px)`];
  if (Math.round(o.saturate) !== 100) parts.push(`saturate(${Math.round(o.saturate)}%)`);
  return parts.join(" ");
}

export function buildGlassCss(o: GlassOptions): string {
  const filter = backdropValue(o);
  const lines = [
    `background: ${toRgba(o.colorHex, o.opacity)};`,
    `backdrop-filter: ${filter};`,
    `-webkit-backdrop-filter: ${filter};`,
    `border: 1px solid ${toRgba("#ffffff", o.borderOpacity)};`,
    `border-radius: ${Math.round(o.radius)}px;`,
  ];
  if (o.shadow) lines.push("box-shadow: 0 8px 32px rgba(31, 38, 135, 0.2);");
  return `.glass {\n${lines.map((l) => `  ${l}`).join("\n")}\n}`;
}
