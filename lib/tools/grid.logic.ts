/** CSS grid builder: equal columns, responsive columns or a custom track list. */

export type GridMode = "equal" | "responsive" | "custom";
export type GridAlign = "stretch" | "start" | "center" | "end";

export interface GridOptions {
  mode: GridMode;
  /** Number of equal columns, used in "equal" mode. */
  columns: number;
  /** Smallest column width in pixels, used in "responsive" mode. */
  minWidth: number;
  /** A track list such as "200px 1fr 2fr", used in "custom" mode. */
  custom: string;
  /** "auto" lets rows grow with their content; a number fixes the row height in pixels. */
  rowHeight: "auto" | number;
  columnGap: number;
  rowGap: number;
  justifyItems: GridAlign;
  alignItems: GridAlign;
  items: number;
}

export const GRID_ALIGN: GridAlign[] = ["stretch", "start", "center", "end"];
export const COLUMNS_MAX = 12;
export const ITEMS_MAX = 36;
export const GAP_MAX = 100;
export const MIN_WIDTH_RANGE = { min: 40, max: 600 };
export const ROW_HEIGHT_MAX = 400;

export const DEFAULT_GRID: GridOptions = {
  mode: "equal",
  columns: 3,
  minWidth: 160,
  custom: "200px 1fr 2fr",
  rowHeight: "auto",
  columnGap: 16,
  rowGap: 16,
  justifyItems: "stretch",
  alignItems: "stretch",
  items: 6,
};

/** Characters and shapes a track list may use. It is checked only to give early feedback. */
const TRACK = /^(?:auto|min-content|max-content|\d+(?:\.\d+)?(?:px|fr|%|em|rem|ch|vw|vh)|0|minmax\([^()]*\)|repeat\((?:\d+|auto-fit|auto-fill),\s*(?:[^()]|\([^()]*\))+\)|fit-content\([^()]*\))$/;

/** Splits a track list on spaces that are not inside brackets. */
export function splitTracks(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of list.trim()) {
    if (ch === "(") depth += 1;
    if (ch === ")") depth -= 1;
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur) out.push(cur);
  return out;
}

export function customTracksProblem(list: string): string | null {
  const text = list.trim();
  if (!text) return "Type a track list such as 200px 1fr 2fr.";
  if (text.length > 160) return "Keep the track list under 160 characters.";
  if (!/^[a-z0-9%.,()\-\s]+$/i.test(text)) return "Use only letters, numbers, spaces, commas, brackets, dots, percent signs and hyphens in a track list.";
  let depth = 0;
  for (const ch of text) {
    if (ch === "(") depth += 1;
    if (ch === ")") depth -= 1;
    if (depth < 0) return "A closing bracket has no opening bracket.";
  }
  if (depth !== 0) return "A bracket is not closed.";
  const bad = splitTracks(text).find((t) => !TRACK.test(t));
  if (bad) return `"${bad}" is not a track size. Use values such as 1fr, 200px, 25%, auto, minmax(100px, 1fr) or repeat(3, 1fr).`;
  return null;
}

export function gridProblem(o: GridOptions): string | null {
  if (!Number.isInteger(o.items) || o.items < 1 || o.items > ITEMS_MAX) return `Use a whole number of items from 1 to ${ITEMS_MAX}.`;
  if (!Number.isFinite(o.columnGap) || o.columnGap < 0 || o.columnGap > GAP_MAX || !Number.isFinite(o.rowGap) || o.rowGap < 0 || o.rowGap > GAP_MAX) return `Gaps must be from 0 to ${GAP_MAX} px.`;
  if (o.rowHeight !== "auto" && (!Number.isFinite(o.rowHeight) || o.rowHeight < 10 || o.rowHeight > ROW_HEIGHT_MAX)) return `The row height must be auto or from 10 to ${ROW_HEIGHT_MAX} px.`;
  if (o.mode === "equal" && (!Number.isInteger(o.columns) || o.columns < 1 || o.columns > COLUMNS_MAX)) return `Use a whole number of columns from 1 to ${COLUMNS_MAX}.`;
  if (o.mode === "responsive" && (!Number.isFinite(o.minWidth) || o.minWidth < MIN_WIDTH_RANGE.min || o.minWidth > MIN_WIDTH_RANGE.max)) return `The smallest column width must be from ${MIN_WIDTH_RANGE.min} to ${MIN_WIDTH_RANGE.max} px.`;
  if (o.mode === "custom") return customTracksProblem(o.custom);
  return null;
}

/** The value of grid-template-columns for the chosen mode. */
export function columnsValue(o: GridOptions): string {
  if (o.mode === "equal") return `repeat(${Math.round(o.columns)}, 1fr)`;
  if (o.mode === "responsive") return `repeat(auto-fit, minmax(${Math.round(o.minWidth)}px, 1fr))`;
  return splitTracks(o.custom).join(" ");
}

export function gapValue(o: GridOptions): string {
  const r = Math.round(o.rowGap);
  const c = Math.round(o.columnGap);
  return r === c ? `${r}px` : `${r}px ${c}px`;
}

export function buildGridCss(o: GridOptions, all = false): string {
  const lines = ["display: grid;", `grid-template-columns: ${columnsValue(o)};`];
  if (o.rowHeight !== "auto") lines.push(`grid-auto-rows: ${Math.round(o.rowHeight)}px;`);
  if (all || o.rowGap !== 0 || o.columnGap !== 0) lines.push(`gap: ${gapValue(o)};`);
  if (all || o.justifyItems !== "stretch") lines.push(`justify-items: ${o.justifyItems};`);
  if (all || o.alignItems !== "stretch") lines.push(`align-items: ${o.alignItems};`);
  return `.grid {\n${lines.map((l) => `  ${l}`).join("\n")}\n}`;
}

export function buildGridHtml(items: number): string {
  const rows = Array.from({ length: items }, (_, i) => `  <div class="cell">${i + 1}</div>`);
  return `<div class="grid">\n${rows.join("\n")}\n</div>`;
}
