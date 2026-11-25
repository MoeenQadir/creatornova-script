/**
 * Bulk image processing maths — dimension targets, collision-safe output
 * names and aggregate savings. Pure functions; canvas work lives in the
 * browser components.
 */
import { computeResize, type ResizeMode } from "./imagekit.logic";

export type BulkMode = "maxSide" | "percent" | "exact";

export interface BulkTarget {
  width: number;
  height: number;
  scale: number;
}

/** Max-side caps the longer edge; percent scales both dimensions. */
export function bulkDims(ow: number, oh: number, mode: BulkMode, value: number): BulkTarget {
  if (ow <= 0 || oh <= 0) throw new Error("Image dimensions are invalid.");
  if (mode === "maxSide") {
    if (value < 8 || value > 10000) throw new Error("Max side must be between 8 and 10000 px.");
    const longest = Math.max(ow, oh);
    const scale = Math.min(1, value / longest);
    return { width: Math.max(1, Math.round(ow * scale)), height: Math.max(1, Math.round(oh * scale)), scale };
  }
  if (mode === "percent") {
    if (value <= 0 || value > 200) throw new Error("Percent must be between 1 and 200.");
    const scale = value / 100;
    return { width: Math.max(1, Math.round(ow * scale)), height: Math.max(1, Math.round(oh * scale)), scale };
  }
  // exact — reuse the shared resize maths (fit-inside keeps aspect).
  const r = computeResize({ originalWidth: ow, originalHeight: oh, mode: "fitInside" satisfies ResizeMode, width: value, height: value });
  return { width: r.width, height: r.height, scale: r.width / ow };
}

/** Suffix applied per tool so batch outputs never overwrite their sources. */
export function bulkOutputName(
  originalName: string,
  ext: string,
  taken: Set<string>,
  tag: string,
): string {
  const dot = originalName.lastIndexOf(".");
  const base = (dot > 0 ? originalName.slice(0, dot) : originalName).replace(/[\\/:*?"<>|]/g, "_");
  let name = `${base}${tag}.${ext}`;
  let n = 2;
  while (taken.has(name.toLowerCase())) {
    name = `${base}${tag}-${n}.${ext}`;
    n++;
  }
  taken.add(name.toLowerCase());
  return name;
}

export interface Savings {
  beforeTotal: number;
  afterTotal: number;
  savedBytes: number;
  percent: number;
}

export function totalSavings(before: number[], after: number[]): Savings {
  const beforeTotal = before.reduce((a, b) => a + b, 0);
  const afterTotal = after.reduce((a, b) => a + b, 0);
  const savedBytes = beforeTotal - afterTotal;
  const percent = beforeTotal > 0 ? Math.round((savedBytes / beforeTotal) * 1000) / 10 : 0;
  return { beforeTotal, afterTotal, savedBytes, percent };
}

/** True when the browser can encode this canvas mime type (checked at runtime). */
export function supportsEncode(mime: string): boolean {
  if (typeof document === "undefined") return false;
  const c = document.createElement("canvas");
  c.width = 1;
  c.height = 1;
  try {
    return c.toDataURL(mime).startsWith(`data:${mime}`);
  } catch {
    return false;
  }
}
