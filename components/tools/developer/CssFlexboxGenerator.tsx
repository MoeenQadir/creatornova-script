"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { Icon } from "@/components/Icons";
import { ALIGN_CONTENT, ALIGN_ITEMS, BASIS_MAX, DEFAULT_FLEX, DIRECTIONS, GAP_MAX, GROW_MAX, ITEMS_MAX, JUSTIFY, WRAPS, buildFlexCss, buildFlexHtml, flexProblem, type FlexOptions } from "@/lib/tools/flexbox.logic";
import { CopyButton, SliderField, StatCard } from "../shared/Workbench";

/** Items get different text sizes so that align-items: baseline is easy to see. */
const SIZES = [15, 26, 19, 32, 17, 23];

const SELECTS: { id: string; label: string; key: "direction" | "wrap" | "justify" | "alignItems" | "alignContent"; options: string[]; hint?: string }[] = [
  { id: "fx-direction", label: "flex-direction", key: "direction", options: DIRECTIONS },
  { id: "fx-wrap", label: "flex-wrap", key: "wrap", options: WRAPS },
  { id: "fx-justify", label: "justify-content", key: "justify", options: JUSTIFY, hint: "Spaces items along the main axis" },
  { id: "fx-align", label: "align-items", key: "alignItems", options: ALIGN_ITEMS, hint: "Aligns items on the cross axis" },
  { id: "fx-content", label: "align-content", key: "alignContent", options: ALIGN_CONTENT, hint: "Only has an effect when items wrap onto several lines" },
];

/** Everyday layouts, so a visitor can start from the result they want instead of from the spec. */
const LAYOUTS: { name: string; hint: string; options: Partial<FlexOptions> }[] = [
  { name: "Center anything", hint: "one item in the middle", options: { justify: "center", alignItems: "center", items: 1 } },
  { name: "Navbar", hint: "logo left, links right", options: { justify: "space-between", alignItems: "center", items: 3, gap: 16 } },
  { name: "Equal columns", hint: "same width, any count", options: { grow: 1, basis: 0, gap: 16, items: 3 } },
  { name: "Wrapping cards", hint: "fill the row, then wrap", options: { wrap: "wrap", grow: 1, basis: 140, gap: 16, items: 6 } },
  { name: "Vertical stack", hint: "column with even spacing", options: { direction: "column", gap: 12, items: 4 } },
  { name: "Buttons on the right", hint: "push actions to the end", options: { justify: "flex-end", alignItems: "center", gap: 8, items: 2 } },
];

export function CssFlexboxGenerator() {
  const [o, setO] = useState<FlexOptions>(DEFAULT_FLEX);
  const [all, setAll] = useState(false);

  const problem = flexProblem(o);
  const css = useMemo(() => (problem ? "" : buildFlexCss(o, all)), [o, all, problem]);
  const html = useMemo(() => (problem ? "" : buildFlexHtml(o.items)), [o.items, problem]);

  const set = <K extends keyof FlexOptions>(key: K, value: FlexOptions[K]) => setO((prev) => ({ ...prev, [key]: value }));
  const basisText = o.basis === "auto" ? "auto" : `${o.basis}px`;
  const vertical = o.direction === "column" || o.direction === "column-reverse";

  const container: CSSProperties = {
    display: "flex",
    flexDirection: o.direction,
    flexWrap: o.wrap,
    justifyContent: o.justify,
    alignItems: o.alignItems,
    alignContent: o.alignContent,
    gap: o.gap,
    height: 280,
    border: "1px dashed var(--color-line)",
    borderRadius: 10,
    padding: 8,
    background: "#ffffff",
    overflow: "auto",
  };

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Flexbox generator options">
        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <CopyButton text={css} label="Copy CSS" />
          <CopyButton text={html} label="Copy HTML" />
        </div>
        <div className="wbGroup">
          <label className="wbSwitch">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
            Include default values
          </label>
          <button type="button" className="wbBtn" onClick={() => setO(DEFAULT_FLEX)}>
            Reset
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="wbLabel">Start from a common layout</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Common flexbox layouts">
          {LAYOUTS.map((l) => (
            <button
              key={l.name}
              type="button"
              className="flex flex-col items-start rounded-lg border border-line bg-white px-3 py-1.5 text-left hover:border-action"
              onClick={() => setO({ ...DEFAULT_FLEX, ...l.options })}
            >
              <span className="text-[0.8rem] font-semibold text-ink">{l.name}</span>
              <span className="text-[0.7rem] text-muted">{l.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip wbChipOk">Live preview</span>
        <span className="wbChip">{vertical ? "column layout" : "row layout"}</span>
        <span className="wbChip">{o.items} items</span>
        <span className="wbChip">gap {o.gap}px</span>
      </div>

      {problem && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {problem}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="box" size={14} /> Container
            </span>
            <span className="wbHint">the parent element</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {SELECTS.map((s) => (
                <div key={s.id} className="flex flex-col gap-1">
                  <label htmlFor={s.id} className="font-mono text-[0.8rem] font-semibold text-ink">
                    {s.label}
                  </label>
                  <select id={s.id} className="input" value={o[s.key]} onChange={(e) => set(s.key, e.target.value as never)}>
                    {s.options.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                  {s.hint && <p className="text-[0.74rem] leading-snug text-muted">{s.hint}</p>}
                </div>
              ))}
            </div>
            <SliderField id="fx-gap" label="gap" value={o.gap} min={0} max={GAP_MAX} onChange={(v) => set("gap", v)} format={(v) => `${v}px`} />
            <SliderField id="fx-items" label="Number of items" value={o.items} min={1} max={ITEMS_MAX} onChange={(v) => set("items", v)} hint="Only changes the preview and the HTML snippet" />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="eye" size={14} /> Preview
            </span>
            <span className="wbHint">main axis {vertical ? "top to bottom" : "left to right"}</span>
          </div>
          <div className="wbPaneBody p-3" style={{ background: "var(--color-canvas)" }}>
            <div style={container} data-testid="fx-preview" aria-hidden="true">
              {Array.from({ length: o.items }, (_, i) => (
                <div
                  key={i}
                  style={{
                    flex: `${o.grow} ${o.shrink} ${basisText}`,
                    minWidth: 44,
                    padding: "8px 12px",
                    borderRadius: 8,
                    background: "var(--color-action)",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: SIZES[i % SIZES.length],
                    textAlign: "center",
                  }}
                >
                  {i + 1}
                </div>
              ))}
            </div>
            <span className="sr-only" role="status">
              Preview updated: {css.replace(/\s+/g, " ")}
            </span>
          </div>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="zap" size={14} /> Each item
          </span>
          <span className="wbHint">the flex shorthand: grow, shrink, basis</span>
        </div>
        <div className="wbPaneBody grid gap-4 p-3 sm:grid-cols-3">
          <SliderField id="fx-grow" label="flex-grow" value={o.grow} min={0} max={GROW_MAX} onChange={(v) => set("grow", v)} hint="How much spare space an item takes" />
          <SliderField id="fx-shrink" label="flex-shrink" value={o.shrink} min={0} max={GROW_MAX} onChange={(v) => set("shrink", v)} hint="How readily an item gives up space" />
          <div className="flex flex-col gap-2">
            <SliderField id="fx-basis" label="flex-basis" value={o.basis === "auto" ? 0 : o.basis} min={0} max={BASIS_MAX} step={10} onChange={(v) => set("basis", v)} format={() => basisText} disabled={o.basis === "auto"} hint="The starting size before growing or shrinking" />
            <label className="wbSwitch">
              <input type="checkbox" checked={o.basis === "auto"} onChange={(e) => set("basis", e.target.checked ? "auto" : 120)} />
              Use auto
            </label>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <StatCard emphasis label="flex-direction" value={<span className="font-mono text-[0.9rem]">{o.direction}</span>} hint={vertical ? "Main axis runs down" : "Main axis runs across"} />
        <StatCard label="Item flex" value={<span className="font-mono text-[0.9rem]">{`${o.grow} ${o.shrink} ${basisText}`}</span>} hint="grow shrink basis" />
        <StatCard label="Items" value={String(o.items)} hint="In the preview" />
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="code" size={14} /> CSS
            </span>
            <span className="wbHint">read-only</span>
          </div>
          <textarea className="wbArea h-[220px]" readOnly spellCheck={false} aria-label="Generated flexbox CSS" value={css} />
        </div>
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="fileText" size={14} /> HTML
            </span>
            <span className="wbHint">read-only</span>
          </div>
          <textarea className="wbArea h-[220px]" readOnly spellCheck={false} aria-label="Generated flexbox HTML" value={html} />
        </div>
      </div>

      <p className="wbHint">
        The container rule turns an element into a flex container, and the item rule sizes its children. Properties that match the browser default are left out unless you turn on Include default values. The align-content line appears only when wrapping is on, because it has no effect on a single line. Everything runs in this tab and nothing is uploaded.
      </p>
    </div>
  );
}
