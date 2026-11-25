"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { buildBoxShadow, type BoxShadowInput } from "@/lib/tools/cssgen.logic";
import { ColorField, CopyButton, SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

const MAX_LAYERS = 6;

const layer = (offsetX: number, offsetY: number, blur: number, spread: number, colorHex: string, opacityPercent: number, inset = false): BoxShadowInput => ({
  offsetX,
  offsetY,
  blur,
  spread,
  colorHex,
  opacityPercent,
  inset,
});

/** Common looks. Several use two or more layers, which is what makes a shadow look natural. */
const PRESETS: { name: string; layers: BoxShadowInput[] }[] = [
  { name: "Soft", layers: [layer(0, 8, 24, -6, "#4f46e5", 35)] },
  { name: "Subtle card", layers: [layer(0, 1, 2, 0, "#101828", 6), layer(0, 1, 3, 0, "#101828", 10)] },
  { name: "Layered depth", layers: [layer(0, 2, 4, -2, "#101828", 6), layer(0, 12, 16, -4, "#101828", 8), layer(0, 24, 48, -12, "#101828", 18)] },
  { name: "Floating", layers: [layer(0, 30, 60, -12, "#32325d", 25), layer(0, 18, 36, -18, "#000000", 30)] },
  { name: "Sharp", layers: [layer(6, 6, 0, 0, "#14243a", 100)] },
  { name: "Glow", layers: [layer(0, 0, 0, 2, "#2563eb", 25), layer(0, 0, 24, 4, "#2563eb", 35)] },
  { name: "Inner", layers: [layer(0, 2, 6, 0, "#101828", 20, true)] },
  { name: "Pressed", layers: [layer(4, 4, 10, 0, "#a3b1c6", 70, true), layer(-4, -4, 10, 0, "#ffffff", 90, true)] },
];

type Shape = "card" | "button" | "circle";

export function CssBoxShadowGenerator() {
  const [layers, setLayers] = useState<BoxShadowInput[]>(PRESETS[0].layers.map((l) => ({ ...l })));
  const [active, setActive] = useState(0);
  const [shape, setShape] = useState<Shape>("card");
  const [boxColour, setBoxColour] = useState("#ffffff");
  const [stage, setStage] = useState("#f6f8fb");

  const current = layers[Math.min(active, layers.length - 1)];
  const css = useMemo(() => layers.map((l) => buildBoxShadow(l)).join(", "), [layers]);
  const declaration = `box-shadow: ${css};`;
  const tailwind = `shadow-[${css.replace(/,\s+/g, ",").replace(/\s+/g, "_")}]`;

  function update(patch: Partial<BoxShadowInput>) {
    setLayers((prev) => prev.map((l, i) => (i === active ? { ...l, ...patch } : l)));
  }

  function addLayer() {
    if (layers.length >= MAX_LAYERS) return;
    setLayers((prev) => [...prev, { ...prev[prev.length - 1], offsetY: prev[prev.length - 1].offsetY * 2 || 8 }]);
    setActive(layers.length);
  }

  function removeLayer(i: number) {
    if (layers.length <= 1) return;
    setLayers((prev) => prev.filter((_, idx) => idx !== i));
    setActive((a) => Math.max(0, a >= i ? a - 1 : a));
  }

  function applyPreset(i: number) {
    setLayers(PRESETS[i].layers.map((l) => ({ ...l })));
    setActive(0);
    if (PRESETS[i].name === "Pressed") {
      setBoxColour("#e0e5ec");
      setStage("#e0e5ec");
    }
  }

  const sliders: { key: keyof BoxShadowInput; label: string; min: number; max: number }[] = [
    { key: "offsetX", label: "Offset X", min: -60, max: 60 },
    { key: "offsetY", label: "Offset Y", min: -60, max: 60 },
    { key: "blur", label: "Blur", min: 0, max: 100 },
    { key: "spread", label: "Spread", min: -50, max: 50 },
  ];

  const previewSize = shape === "card" ? { width: 180, height: 110, borderRadius: 14 } : shape === "button" ? { width: 150, height: 46, borderRadius: 10 } : { width: 110, height: 110, borderRadius: 999 };

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Box shadow actions">
        <div className="wbGroup">
          <span className="wbLabel">Layers</span>
          <button type="button" className="wbBtn" onClick={addLayer} disabled={layers.length >= MAX_LAYERS}>
            <Icon name="bolt" size={15} /> Add layer
          </button>
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Preview</span>
          <SegmentedControl<Shape>
            ariaLabel="Preview shape"
            value={shape}
            onChange={setShape}
            options={[
              { value: "card", label: "Card" },
              { value: "button", label: "Button" },
              { value: "circle", label: "Circle" },
            ]}
          />
        </div>
        <div className="wbGroup">
          <CopyButton text={declaration} label="Copy CSS" className="wbBtn wbBtnPrimary" />
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip wbChipOk">
          {layers.length} layer{layers.length === 1 ? "" : "s"}
        </span>
        <span className="wbChip">{layers.some((l) => l.inset) ? "includes an inset layer" : "outer shadow"}</span>
        <span className="wbChip">editing layer {active + 1}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="wbLabel">Start from a preset</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Shadow presets">
          {PRESETS.map((p, i) => (
            <button
              key={p.name}
              type="button"
              className="rounded-lg border border-line bg-white px-3 py-1.5 text-[0.8rem] font-semibold text-ink hover:border-action"
              style={{ boxShadow: p.layers.map((l) => buildBoxShadow(l)).join(", ") }}
              onClick={() => applyPreset(i)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="square" size={14} /> Shadow layers
            </span>
            <span className="wbHint">the first layer is drawn on top</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Shadow layers">
              {layers.map((l, i) => (
                <span key={i} className="flex items-center">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    className={`chip ${i === active ? "chipActive" : ""}`}
                    onClick={() => setActive(i)}
                  >
                    <span aria-hidden="true" className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full border border-line" style={{ background: l.colorHex }} />
                    Layer {i + 1}
                    {l.inset ? " (inset)" : ""}
                  </button>
                  {layers.length > 1 && (
                    <button type="button" className="wbIconBtn ml-0.5" aria-label={`Remove layer ${i + 1}`} title="Remove this layer" onClick={() => removeLayer(i)}>
                      <Icon name="close" size={12} />
                    </button>
                  )}
                </span>
              ))}
            </div>

            {sliders.map((s) => (
              <SliderField
                key={`${active}-${s.key}`}
                id={`bs-${s.key}`}
                label={s.label}
                value={current[s.key] as number}
                min={s.min}
                max={s.max}
                onChange={(v) => update({ [s.key]: v } as Partial<BoxShadowInput>)}
                format={(v) => `${v}px`}
              />
            ))}

            <ColorField id="bs-color" label="Shadow colour" value={current.colorHex} onChange={(v) => update({ colorHex: v })} />

            <SliderField
              id="bs-opacity"
              label="Colour opacity"
              value={current.opacityPercent}
              min={0}
              max={100}
              onChange={(v) => update({ opacityPercent: v })}
              format={(v) => `${v}%`}
              hint="Real shadows are faint: 5 to 30% usually looks best."
            />

            <label className="wbSwitch">
              <input type="checkbox" checked={current.inset} onChange={(e) => update({ inset: e.target.checked })} />
              Inset (shadow inside the box)
            </label>
          </div>
        </div>

        <div className="wbPane self-start md:sticky md:top-24">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="eye" size={14} /> Preview
            </span>
            <span className="wbHint">
              {previewSize.width} × {previewSize.height} px
            </span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-line p-8" style={{ background: stage }}>
              <div aria-hidden="true" style={{ ...previewSize, background: boxColour, boxShadow: css }} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <ColorField id="bs-box" label="Box colour" value={boxColour} onChange={setBoxColour} />
              <ColorField id="bs-stage" label="Background" value={stage} onChange={setStage} />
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
          label="box-shadow"
          value={<span className="break-all font-mono text-[0.84rem]">{css}</span>}
          hint={`${layers.length} layer${layers.length === 1 ? "" : "s"}, separated by commas`}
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
        <textarea className="wbArea h-[88px]" readOnly spellCheck={false} aria-label="Generated box-shadow CSS" value={declaration} />
      </div>

      <p className="wbHint">
        Each layer is offset X, offset Y, blur, spread and an rgba() colour, and layers are separated by commas. Natural
        shadows usually stack a small sharp layer under a large soft one, which is what the Layered depth preset does.
        The box and background colours only change the preview, not the CSS. Everything runs in this tab.
      </p>
    </div>
  );
}
