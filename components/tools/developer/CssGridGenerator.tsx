"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { Icon } from "@/components/Icons";
import { COLUMNS_MAX, DEFAULT_GRID, GAP_MAX, GRID_ALIGN, ITEMS_MAX, MIN_WIDTH_RANGE, ROW_HEIGHT_MAX, buildGridCss, buildGridHtml, columnsValue, gapValue, gridProblem, type GridAlign, type GridMode, type GridOptions } from "@/lib/tools/grid.logic";
import { CopyButton, SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

const MODES: { value: GridMode; label: string; hint: string }[] = [
  { value: "equal", label: "Equal columns", hint: "repeat(n, 1fr)" },
  { value: "responsive", label: "Responsive", hint: "repeat(auto-fit, minmax(min, 1fr))" },
  { value: "custom", label: "Custom", hint: "Type your own track list" },
];

export function CssGridGenerator() {
  const [o, setO] = useState<GridOptions>(DEFAULT_GRID);
  const [all, setAll] = useState(false);

  const problem = gridProblem(o);
  const css = useMemo(() => (problem ? "" : buildGridCss(o, all)), [o, all, problem]);
  const html = useMemo(() => (problem ? "" : buildGridHtml(o.items)), [o.items, problem]);
  const set = <K extends keyof GridOptions>(key: K, value: GridOptions[K]) => setO((prev) => ({ ...prev, [key]: value }));

  const columns = problem ? columnsValue(DEFAULT_GRID) : columnsValue(o);
  const container: CSSProperties = {
    display: "grid",
    gridTemplateColumns: columns,
    gridAutoRows: o.rowHeight === "auto" ? undefined : o.rowHeight,
    gap: gapValue(o),
    justifyItems: o.justifyItems,
    alignItems: o.alignItems,
    border: "1px dashed var(--color-line)",
    borderRadius: 10,
    padding: 8,
    background: "#ffffff",
  };

  const alignSelect = (id: string, label: string, key: "justifyItems" | "alignItems") => (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-mono text-[0.8rem] font-semibold text-ink">
        {label}
      </label>
      <select id={id} className="input" value={o[key]} onChange={(e) => set(key, e.target.value as GridAlign)}>
        {GRID_ALIGN.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Grid generator options">
        <div className="wbGroup">
          <span className="wbLabel">Columns</span>
          <SegmentedControl<GridMode> ariaLabel="Column mode" value={o.mode} onChange={(v) => set("mode", v)} options={MODES} />
        </div>
        <div className="wbGroup">
          <CopyButton text={css} label="Copy CSS" />
          <CopyButton text={html} label="Copy HTML" />
        </div>
        <div className="wbGroup">
          <label className="wbSwitch">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
            Include default values
          </label>
          <button type="button" className="wbBtn" onClick={() => setO(DEFAULT_GRID)}>
            Reset
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip wbChipOk">Live preview</span>
        <span className="wbChip">{o.mode === "equal" ? `${o.columns} equal columns` : o.mode === "responsive" ? `min ${o.minWidth}px, fills the row` : "custom tracks"}</span>
        <span className="wbChip">{o.items} items</span>
        <span className="wbChip">gap {gapValue(o)}</span>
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
              <Icon name="table" size={14} /> Grid settings
            </span>
            <span className="wbHint">{MODES.find((m) => m.value === o.mode)?.hint}</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            {o.mode === "equal" && <SliderField id="gr-columns" label="Columns" value={o.columns} min={1} max={COLUMNS_MAX} onChange={(v) => set("columns", v)} />}
            {o.mode === "responsive" && (
              <SliderField id="gr-min" label="Smallest column width" value={o.minWidth} min={MIN_WIDTH_RANGE.min} max={MIN_WIDTH_RANGE.max} step={10} onChange={(v) => set("minWidth", v)} format={(v) => `${v}px`} hint="Columns wrap onto new rows when they would get narrower than this" />
            )}
            {o.mode === "custom" && (
              <div className="flex flex-col gap-1">
                <label htmlFor="gr-custom" className="font-mono text-[0.8rem] font-semibold text-ink">
                  grid-template-columns
                </label>
                <input id="gr-custom" className="input font-mono" value={o.custom} onChange={(e) => set("custom", e.target.value)} spellCheck={false} placeholder="200px 1fr 2fr" />
                <p className="text-[0.74rem] leading-snug text-muted">Sizes such as 1fr, 200px, 25%, auto, minmax(100px, 1fr) or repeat(3, 1fr), separated by spaces.</p>
              </div>
            )}
            <SliderField id="gr-col-gap" label="Column gap" value={o.columnGap} min={0} max={GAP_MAX} onChange={(v) => set("columnGap", v)} format={(v) => `${v}px`} />
            <SliderField id="gr-row-gap" label="Row gap" value={o.rowGap} min={0} max={GAP_MAX} onChange={(v) => set("rowGap", v)} format={(v) => `${v}px`} />
            <div className="flex flex-col gap-2">
              <SliderField id="gr-row-h" label="Row height" value={o.rowHeight === "auto" ? 80 : o.rowHeight} min={10} max={ROW_HEIGHT_MAX} step={10} onChange={(v) => set("rowHeight", v)} format={() => (o.rowHeight === "auto" ? "auto" : `${o.rowHeight}px`)} disabled={o.rowHeight === "auto"} />
              <label className="wbSwitch">
                <input type="checkbox" checked={o.rowHeight === "auto"} onChange={(e) => set("rowHeight", e.target.checked ? "auto" : 80)} />
                Rows grow with their content (auto)
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {alignSelect("gr-justify", "justify-items", "justifyItems")}
              {alignSelect("gr-align", "align-items", "alignItems")}
            </div>
            <SliderField id="gr-items" label="Number of items" value={o.items} min={1} max={ITEMS_MAX} onChange={(v) => set("items", v)} hint="Only changes the preview and the HTML snippet" />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="eye" size={14} /> Preview
            </span>
            <span className="wbHint">resize the window to see responsive columns</span>
          </div>
          <div className="wbPaneBody p-3" style={{ background: "var(--color-canvas)" }}>
            <div style={container} data-testid="gr-preview" aria-hidden="true">
              {Array.from({ length: o.items }, (_, i) => (
                <div
                  key={i}
                  style={{
                    padding: "10px 8px",
                    minHeight: 36,
                    minWidth: 0,
                    borderRadius: 8,
                    background: "var(--color-action)",
                    color: "#ffffff",
                    fontWeight: 700,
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

      <div className="grid gap-2 sm:grid-cols-3">
        <StatCard emphasis label="grid-template-columns" value={<span className="font-mono text-[0.9rem] [overflow-wrap:anywhere]">{columns}</span>} copyValue={columns} />
        <StatCard label="gap" value={<span className="font-mono text-[0.9rem]">{gapValue(o)}</span>} hint="row gap, then column gap" />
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
          <textarea className="wbArea h-[200px]" readOnly spellCheck={false} aria-label="Generated grid CSS" value={css} />
        </div>
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="fileText" size={14} /> HTML
            </span>
            <span className="wbHint">read-only</span>
          </div>
          <textarea className="wbArea h-[200px]" readOnly spellCheck={false} aria-label="Generated grid HTML" value={html} />
        </div>
      </div>

      <p className="wbHint">
        Equal columns use repeat(n, 1fr). Responsive columns use repeat(auto-fit, minmax(width, 1fr)), which fits as many columns as the width allows and needs no media query. The gap is written as one value when the row and column gaps match. Everything runs in this tab and nothing is uploaded.
      </p>
    </div>
  );
}
