"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { DEFAULT_LAYER, LAYERS_MAX, TEXT_SHADOW_PRESETS, BLUR_MAX, OFFSET_MAX, buildTextShadow, buildTextShadowCss, layersProblem, type ShadowLayer } from "@/lib/tools/textshadow.logic";
import { ColorField, CopyButton, SliderField, StatCard } from "../shared/Workbench";

export function CssTextShadowGenerator() {
  const [layers, setLayers] = useState<ShadowLayer[]>(TEXT_SHADOW_PRESETS[0].layers);
  const [text, setText] = useState("Acme");
  const [textColor, setTextColor] = useState(TEXT_SHADOW_PRESETS[0].text);
  const [background, setBackground] = useState(TEXT_SHADOW_PRESETS[0].background);
  const [size, setSize] = useState(64);

  const problem = layersProblem(layers);
  const value = useMemo(() => (problem ? "" : buildTextShadow(layers)), [layers, problem]);
  const css = useMemo(() => (problem ? "" : buildTextShadowCss(layers)), [layers, problem]);

  const update = (i: number, patch: Partial<ShadowLayer>) => setLayers((prev) => prev.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const remove = (i: number) => setLayers((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : prev));
  const add = () => setLayers((prev) => (prev.length < LAYERS_MAX ? [...prev, { ...DEFAULT_LAYER }] : prev));

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Text shadow generator options">
        <div className="wbGroup">
          <span className="wbLabel">Effect</span>
          <div className="wbChips">
            {TEXT_SHADOW_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="wbChip"
                onClick={() => {
                  setLayers(p.layers);
                  setTextColor(p.text);
                  setBackground(p.background);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="wbGroup">
          <CopyButton text={css} label="Copy CSS" />
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip wbChipOk">Live preview</span>
        <span className="wbChip">
          {layers.length} {layers.length === 1 ? "layer" : "layers"}
        </span>
      </div>

      {problem && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {problem}
        </p>
      )}

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="eye" size={14} /> Preview
          </span>
          <span className="wbHint">type your own text below</span>
        </div>
        <div className="wbPaneBody">
          <div
            data-testid="ts-stage"
            style={{ background, minHeight: 190, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, overflow: "hidden" }}
          >
            <span
              data-testid="ts-text"
              aria-hidden="true"
              style={{ fontSize: size, fontWeight: 800, lineHeight: 1.1, color: textColor, textShadow: value, textAlign: "center", overflowWrap: "anywhere", maxWidth: "100%" }}
            >
              {text || "Text"}
            </span>
            <span className="sr-only" role="status">
              Preview updated: {css.replace(/\s+/g, " ")}
            </span>
          </div>
          <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="ts-text-in" className="text-[0.82rem] font-semibold text-ink">
                Preview text
              </label>
              <input id="ts-text-in" className="input" value={text} maxLength={40} onChange={(e) => setText(e.target.value)} />
            </div>
            <SliderField id="ts-size" label="Font size" value={size} min={20} max={120} onChange={setSize} format={(v) => `${v}px`} />
            <ColorField id="ts-text-color" label="Text colour" value={textColor} onChange={setTextColor} />
            <ColorField id="ts-bg-color" label="Background" value={background} onChange={setBackground} />
          </div>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="square" size={14} /> Shadow layers
          </span>
          <button type="button" className="wbBtn" onClick={add} disabled={layers.length >= LAYERS_MAX}>
            Add layer
          </button>
        </div>
        <div className="wbPaneBody flex flex-col gap-3 p-3">
          {layers.map((l, i) => (
            <fieldset key={i} className="rounded-lg border border-line p-3" data-testid={`ts-layer-${i}`}>
              <legend className="px-1 text-[0.82rem] font-bold text-ink">Layer {i + 1}</legend>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <SliderField id={`ts-${i}-x`} label="Offset X" value={l.x} min={-OFFSET_MAX} max={OFFSET_MAX} onChange={(v) => update(i, { x: v })} format={(v) => `${v}px`} />
                <SliderField id={`ts-${i}-y`} label="Offset Y" value={l.y} min={-OFFSET_MAX} max={OFFSET_MAX} onChange={(v) => update(i, { y: v })} format={(v) => `${v}px`} />
                <SliderField id={`ts-${i}-blur`} label="Blur" value={l.blur} min={0} max={BLUR_MAX} onChange={(v) => update(i, { blur: v })} format={(v) => `${v}px`} />
                <SliderField id={`ts-${i}-op`} label="Opacity" value={l.opacity} min={0} max={100} onChange={(v) => update(i, { opacity: v })} format={(v) => `${v}%`} />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <ColorField id={`ts-${i}-color`} label="Colour" value={l.colorHex} onChange={(v) => update(i, { colorHex: v })} />
                <button type="button" className="wbBtn wbBtnDanger" onClick={() => remove(i)} disabled={layers.length <= 1} aria-label={`Remove layer ${i + 1}`}>
                  Remove
                </button>
              </div>
            </fieldset>
          ))}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <StatCard emphasis label="text-shadow" value={<span className="font-mono text-[0.85rem] [overflow-wrap:anywhere]">{value}</span>} hint="Layers separated by commas" copyValue={value} />
        <StatCard label="Layers" value={`${layers.length} of ${LAYERS_MAX}`} hint="The first layer is painted on top" />
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="code" size={14} /> CSS
          </span>
          <span className="wbHint">read-only</span>
        </div>
        <textarea className="wbArea h-[170px]" readOnly spellCheck={false} aria-label="Generated text-shadow CSS" value={css} />
      </div>

      <p className="wbHint">
        Each layer is written as offset X, offset Y, blur and an rgba() colour. Stack layers to build glows, outlines and long shadows. A shadow does not change the text itself, so keep enough contrast between the text colour and the background. Everything runs in this tab and nothing is uploaded.
      </p>
    </div>
  );
}
