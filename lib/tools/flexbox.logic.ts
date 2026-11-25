/** CSS flexbox builder: container properties, item sizing and a ready-to-paste snippet. */

export type FlexDirection = "row" | "row-reverse" | "column" | "column-reverse";
export type FlexWrap = "nowrap" | "wrap" | "wrap-reverse";
export type FlexJustify = "flex-start" | "flex-end" | "center" | "space-between" | "space-around" | "space-evenly";
export type FlexAlignItems = "stretch" | "flex-start" | "flex-end" | "center" | "baseline";
export type FlexAlignContent = "stretch" | "flex-start" | "flex-end" | "center" | "space-between" | "space-around" | "space-evenly";

export interface FlexOptions {
  direction: FlexDirection;
  wrap: FlexWrap;
  justify: FlexJustify;
  alignItems: FlexAlignItems;
  alignContent: FlexAlignContent;
  /** Space between items in pixels. */
  gap: number;
  /** How many items the preview and the HTML snippet show. */
  items: number;
  grow: number;
  shrink: number;
  /** "auto" or a length in pixels. */
  basis: "auto" | number;
}

export const DIRECTIONS: FlexDirection[] = ["row", "row-reverse", "column", "column-reverse"];
export const WRAPS: FlexWrap[] = ["nowrap", "wrap", "wrap-reverse"];
export const JUSTIFY: FlexJustify[] = ["flex-start", "flex-end", "center", "space-between", "space-around", "space-evenly"];
export const ALIGN_ITEMS: FlexAlignItems[] = ["stretch", "flex-start", "flex-end", "center", "baseline"];
export const ALIGN_CONTENT: FlexAlignContent[] = ["stretch", "flex-start", "flex-end", "center", "space-between", "space-around", "space-evenly"];

export const ITEMS_MAX = 24;
export const GAP_MAX = 100;
export const GROW_MAX = 10;
export const BASIS_MAX = 600;

export const DEFAULT_FLEX: FlexOptions = {
  direction: "row",
  wrap: "nowrap",
  justify: "flex-start",
  alignItems: "stretch",
  alignContent: "stretch",
  gap: 0,
  items: 3,
  grow: 0,
  shrink: 1,
  basis: "auto",
};

export function flexProblem(o: FlexOptions): string | null {
  if (!Number.isInteger(o.items) || o.items < 1 || o.items > ITEMS_MAX) return `Use a whole number of items from 1 to ${ITEMS_MAX}.`;
  if (!Number.isFinite(o.gap) || o.gap < 0 || o.gap > GAP_MAX) return `The gap must be from 0 to ${GAP_MAX} px.`;
  if (!Number.isFinite(o.grow) || o.grow < 0 || o.grow > GROW_MAX) return `Grow must be from 0 to ${GROW_MAX}.`;
  if (!Number.isFinite(o.shrink) || o.shrink < 0 || o.shrink > GROW_MAX) return `Shrink must be from 0 to ${GROW_MAX}.`;
  if (o.basis !== "auto" && (!Number.isFinite(o.basis) || o.basis < 0 || o.basis > BASIS_MAX)) return `The basis must be auto or from 0 to ${BASIS_MAX} px.`;
  return null;
}

/** The container rule. Properties equal to the CSS default are left out unless `all` is true. */
export function buildFlexContainer(o: FlexOptions, selector = ".container", all = false): string {
  const lines = ["display: flex;"];
  const add = (prop: string, value: string, initial: string) => {
    if (all || value !== initial) lines.push(`${prop}: ${value};`);
  };
  add("flex-direction", o.direction, DEFAULT_FLEX.direction);
  add("flex-wrap", o.wrap, DEFAULT_FLEX.wrap);
  add("justify-content", o.justify, DEFAULT_FLEX.justify);
  add("align-items", o.alignItems, DEFAULT_FLEX.alignItems);
  // align-content only has an effect when the items wrap onto more than one line.
  if (all || o.wrap !== "nowrap") add("align-content", o.alignContent, DEFAULT_FLEX.alignContent);
  add("gap", `${Math.round(o.gap)}px`, "0px");
  return `${selector} {\n${lines.map((l) => `  ${l}`).join("\n")}\n}`;
}

/** The item rule, or an empty string when the item keeps the default `0 1 auto`. */
export function buildFlexItem(o: FlexOptions, selector = ".item", all = false): string {
  const basis = o.basis === "auto" ? "auto" : `${Math.round(o.basis)}px`;
  const isDefault = o.grow === DEFAULT_FLEX.grow && o.shrink === DEFAULT_FLEX.shrink && basis === "auto";
  if (isDefault && !all) return "";
  return `${selector} {\n  flex: ${trim(o.grow)} ${trim(o.shrink)} ${basis};\n}`;
}

function trim(n: number): string {
  return String(Number(n.toFixed(2)));
}

export function buildFlexCss(o: FlexOptions, all = false): string {
  const item = buildFlexItem(o, ".item", all);
  return item ? `${buildFlexContainer(o, ".container", all)}\n\n${item}` : buildFlexContainer(o, ".container", all);
}

export function buildFlexHtml(items: number): string {
  const rows = Array.from({ length: items }, (_, i) => `  <div class="item">${i + 1}</div>`);
  return `<div class="container">\n${rows.join("\n")}\n</div>`;
}
