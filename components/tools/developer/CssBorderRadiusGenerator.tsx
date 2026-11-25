"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { buildBlobRadius, buildBorderRadius, radiusTailwindClass, randomBlob, type BlobHandles } from "@/lib/tools/cssgen.logic";
import { CopyButton, SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

type Unit = "px" | "%" | "rem";
type Mode = "corners" | "blob";
type Shape = "wide" | "square" | "tall";
type Corners = { topLeft: number; topRight: number; bottomRight: number; bottomLeft: number };

const CORNERS = [
  { key: "topLeft", label: "Top left" },
  { key: "topRight", label: "Top right" },
  { key: "bottomRight", label: "Bottom right" },
  { key: "bottomLeft", label: "Bottom left" },
] as const;

const BLOB_HANDLES = [
  { key: "top", label: "Top edge", hint: "Where the curve meets the top edge, from the left." },
  { key: "right", label: "Right edge", hint: "Where the curve meets the right edge, from the top." },
  { key: "bottom", label: "Bottom edge", hint: "Where the curve meets the bottom edge, from the left." },
  { key: "left", label: "Left edge", hint: "Where the curve meets the left edge, from the top." },
] as const;

const UNIT_MAX: Record<Unit, number> = { px: 120, "%": 50, rem: 8 };

const corners = (tl: number, tr: number, br: number, bl: number): Corners => ({ topLeft: tl, topRight: tr, bottomRight: br, bottomLeft: bl });

/** Shapes people reach for most. Pill uses 999px so it stays a pill at any height. */
const PRESETS: ({ name: string; mode: "corners"; unit: Unit; values: Corners } | { name: string; mode: "blob"; blob: BlobHandles })[] = [
  { name: "Rounded card", mode: "corners", unit: "px", values: corners(12, 12, 12, 12) },
  { name: "Soft button", mode: "corners", unit: "rem", values: corners(0.5, 0.5, 0.5, 0.5) },
  { name: "Pill", mode: "corners", unit: "px", values: corners(999, 999, 999, 999) },
  { name: "Circle", mode: "corners", unit: "%", values: corners(50, 50, 50, 50) },
  { name: "Tab", mode: "corners", unit: "px", values: corners(12, 12, 0, 0) },
  { name: "Speech bubble", mode: "corners", unit: "px", values: corners(20, 20, 20, 0) },
  { name: "Leaf", mode: "corners", unit: "%", values: corners(0, 50, 0, 50) },
  { name: "Map pin", mode: "corners", unit: "%", values: corners(50, 50, 0, 50) },
  { name: "Blob", mode: "blob", blob: { top: 30, right: 30, bottom: 30, left: 30 } },
  { name: "Egg", mode: "blob", blob: { top: 50, right: 60, bottom: 50, left: 60 } },
  { name: "Pebble", mode: "blob", blob: { top: 62, right: 40, bottom: 35, left: 55 } },
];

/** Preset swatches are tiny, so fixed lengths are scaled down to look like the real thing on a ~130 px box. */
function swatchRadius(p: (typeof PRESETS)[number]): string {
  if (p.mode === "blob") return buildBlobRadius(p.blob);
  if (p.unit === "%") return buildBorderRadius({ ...p.values, unit: "%" });
  const k = (p.unit === "rem" ? 16 : 1) * 0.4;
  const v = p.values;
  return buildBorderRadius({ topLeft: v.topLeft * k, topRight: v.topRight * k, bottomRight: v.bottomRight * k, bottomLeft: v.bottomLeft * k, unit: "px" });
}

const SHAPE_SIZE: Record<Shape, { width: number; height: number }> = {
  wide: { width: 220, height: 130 },
  square: { width: 170, height: 170 },
  tall: { width: 130, height: 190 },
};

export function CssBorderRadiusGenerator() {
  const [mode, setMode] = useState<Mode>("corners");
  const [values, setValues] = useState<Corners>(corners(16, 16, 16, 16));
  const [unit, setUnit] = useState<Unit>("px");
  const [linked, setLinked] = useState(true);
  const [blob, setBlob] = useState<BlobHandles>({ top: 30, right: 30, bottom: 30, left: 30 });
  const [shape, setShape] = useState<Shape>("wide");

  const css = useMemo(() => (mode === "blob" ? buildBlobRadius(blob) : buildBorderRadius({ ...values, unit })), [mode, blob, values, unit]);
  const declaration = `border-radius: ${css};`;
  const tailwind = radiusTailwindClass(css);
  const max = UNIT_MAX[unit];
  const step = unit === "rem" ? 0.125 : 1;
  const size = SHAPE_SIZE[shape];
  const fmt = (v: number) => `${v}${unit}`;

  function setCorner(key: keyof Corners, v: number) {
    setValues((prev) => (linked ? corners(v, v, v, v) : { ...prev, [key]: v }));
  }

  function changeUnit(next: Unit) {
    // Convert so the shape stays close to what it was (16px ≈ 1rem; % has no fixed size, so reset to a sensible value).
    setValues((prev) => {
      const conv = (n: number) => {
        if (unit === next) return n;
        if (unit === "px" && next === "rem") return Math.round((n / 16) * 8) / 8;
        if (unit === "rem" && next === "px") return Math.round(n * 16);
        return Math.min(UNIT_MAX[next], next === "%" ? 10 : next === "rem" ? 1 : 16);
      };
      return corners(conv(prev.topLeft), conv(prev.topRight), conv(prev.bottomRight), conv(prev.bottomLeft));
    });
    setUnit(next);
  }

  function applyPreset(i: number) {
    const p = PRESETS[i];
    if (p.mode === "blob") {
      setMode("blob");
      setBlob({ ...p.blob });
      return;
    }
    setMode("corners");
    setUnit(p.unit);
    setValues({ ...p.values });
    const v = p.values;
    setLinked(v.topLeft === v.topRight && v.topRight === v.bottomRight && v.bottomRight === v.bottomLeft);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Border radius actions">
        <div className="wbGroup">
          <span className="wbLabel">Mode</span>
          <SegmentedControl<Mode>
            ariaLabel="Radius mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "corners", label: "Corners" },
              { value: "blob", label: "Blob shape" },
            ]}
          />
        </div>
        {mode === "corners" ? (
          <div className="wbGroup">
            <span className="wbLabel">Unit</span>
            <SegmentedControl<Unit>
              ariaLabel="Radius unit"
              value={unit}
              onChange={changeUnit}
              options={[
                { value: "px", label: "px" },
                { value: "%", label: "%" },
                { value: "rem", label: "rem" },
              ]}
            />
          </div>
        ) : (
          <div className="wbGroup">
            <button type="button" className="wbBtn" onClick={() => setBlob(randomBlob())}>
              <Icon name="dice" size={15} /> Random blob
            </button>
          </div>
        )}
        <div className="wbGroup">
          <CopyButton text={declaration} label="Copy CSS" className="wbBtn wbBtnPrimary" />
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip wbChipOk">{mode === "blob" ? "organic blob" : linked ? "all corners linked" : "4 separate corners"}</span>
        <span className="wbChip font-mono">{css}</span>
        <span className="wbChip">{mode === "blob" ? "8 values, in %" : `unit: ${unit}`}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="wbLabel">Start from a preset</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Shape presets">
          {PRESETS.map((p, i) => (
            <button
              key={p.name}
              type="button"
              className="flex items-center gap-2 rounded-lg border border-line bg-white py-1 pr-3 pl-1.5 text-[0.8rem] font-semibold text-ink hover:border-action"
              onClick={() => applyPreset(i)}
            >
              <span
                aria-hidden="true"
                className="inline-block h-6 w-8 bg-action"
                style={{ borderRadius: swatchRadius(p) }}
              />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="frame" size={14} /> {mode === "blob" ? "Blob handles" : "Corners"}
            </span>
            <span className="wbHint">{mode === "blob" ? "0–100% along each edge" : `0–${max}${unit}`}</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            {mode === "corners" ? (
              <>
                <label className="wbSwitch">
                  <input type="checkbox" checked={linked} onChange={(e) => {
                    setLinked(e.target.checked);
                    if (e.target.checked) setValues((prev) => corners(prev.topLeft, prev.topLeft, prev.topLeft, prev.topLeft));
                  }} />
                  Same radius on all four corners
                </label>
                {(linked ? CORNERS.slice(0, 1) : CORNERS).map((c) => (
                  <SliderField
                    key={`${unit}-${c.key}`}
                    id={`br-${c.key}`}
                    label={linked ? "All corners" : c.label}
                    value={values[c.key]}
                    min={0}
                    max={max}
                    step={step}
                    onChange={(v) => setCorner(c.key, v)}
                    format={fmt}
                  />
                ))}
                {values.topLeft > max && (
                  <p className="text-[0.76rem] leading-snug text-muted">
                    999px is larger than any button, so the browser shrinks it to half the height and you always get a pill. Move the slider to use a normal value.
                  </p>
                )}
              </>
            ) : (
              BLOB_HANDLES.map((h) => (
                <SliderField
                  key={h.key}
                  id={`blob-${h.key}`}
                  label={h.label}
                  value={blob[h.key]}
                  min={0}
                  max={100}
                  onChange={(v) => setBlob((prev) => ({ ...prev, [h.key]: v }))}
                  format={(v) => `${v}%`}
                  hint={h.hint}
                />
              ))
            )}
          </div>
        </div>

        <div className="wbPane self-start md:sticky md:top-24">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="square" size={14} /> Preview
            </span>
            <span className="wbHint">
              {size.width} × {size.height} px
            </span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="flex min-h-[250px] items-center justify-center rounded-xl border border-line p-6" style={{ background: "var(--color-canvas)" }}>
              <div
                aria-hidden="true"
                style={{
                  ...size,
                  background: "linear-gradient(135deg, #4f46e5, #7c3aed)",
                  borderRadius: css,
                  transition: "border-radius 120ms ease-out",
                }}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[0.82rem] font-semibold text-ink">Preview box</span>
              <SegmentedControl<Shape>
                ariaLabel="Preview box shape"
                value={shape}
                onChange={setShape}
                options={[
                  { value: "wide", label: "Wide" },
                  { value: "square", label: "Square" },
                  { value: "tall", label: "Tall" },
                ]}
              />
              <p className="text-[0.74rem] leading-snug text-muted">Percent radii follow the box size, so check the shape you will really use.</p>
            </div>
            <span className="sr-only" role="status">
              Preview updated: {declaration}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <StatCard
          emphasis
          label="border-radius"
          value={<span className="break-all font-mono text-[0.9rem]">{css}</span>}
          hint={mode === "blob" ? "horizontal radii / vertical radii" : "CSS shorthand, repeated corners collapsed"}
          copyValue={css}
        />
        <StatCard
          label="Tailwind class"
          value={<span className="break-all font-mono text-[0.84rem]">{tailwind}</span>}
          hint="Arbitrary value, works in Tailwind 3 and 4"
          copyValue={tailwind}
        />
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="code" size={14} /> CSS
          </span>
          <span className="wbHint">read-only</span>
        </div>
        <textarea className="wbArea h-[88px]" readOnly spellCheck={false} aria-label="Generated border-radius CSS" value={declaration} />
      </div>

      <p className="wbHint">
        Corners mode writes one radius per corner and collapses repeats the way the CSS shorthand does. Blob mode uses
        the slash form, eight percentages for the horizontal and vertical radius of each corner, which is how organic
        shapes are made without an image. Percent radii scale with the element, so 50% turns a square into a circle.
        Everything runs in this tab.
      </p>
    </div>
  );
}
