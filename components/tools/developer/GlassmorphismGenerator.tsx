"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { DEFAULT_GLASS, GLASS_LIMITS, GLASS_PRESETS, backdropValue, buildGlassCss, glassProblem, type GlassOptions } from "@/lib/tools/glass.logic";
import { toRgba } from "@/lib/tools/cssgen.logic";
import { hexToRgb } from "@/lib/tools/palette.logic";
import { ColorField, CopyButton, SliderField, StatCard } from "../shared/Workbench";

/** Dark text on a light fill, white text on a dark one. */
function textColor(hex: string, opacity: number): string {
  const { r, g, b } = hexToRgb(hex);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  // A faint fill lets the background show through, so judge it against a mid-tone backdrop.
  const effective = lum * (opacity / 100) + 0.45 * (1 - opacity / 100);
  return effective > 0.6 ? "#0f172a" : "#ffffff";
}

export function GlassmorphismGenerator() {
  const [o, setO] = useState<GlassOptions>(DEFAULT_GLASS);
  const problem = glassProblem(o);
  const css = useMemo(() => (problem ? "" : buildGlassCss(o)), [o, problem]);
  const set = <K extends keyof GlassOptions>(key: K, value: GlassOptions[K]) => setO((prev) => ({ ...prev, [key]: value }));
  const L = GLASS_LIMITS;
  const filter = backdropValue(o);
  // The colour box only passes on complete hex values, but stay safe if a preset or state is ever off.
  const fill = /^#[0-9a-f]{6}$/i.test(o.colorHex) ? o.colorHex : DEFAULT_GLASS.colorHex;
  const ink = textColor(fill, o.opacity);

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Glassmorphism generator options">
        <div className="wbGroup">
          <span className="wbLabel">Start from</span>
          <div className="wbChips">
            {GLASS_PRESETS.map((p) => (
              <button key={p.id} type="button" className="wbChip" onClick={() => setO(p.options)}>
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
        <span className="wbChip">{filter}</span>
        <span className="wbChip">{o.opacity}% fill</span>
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
              <Icon name="droplet" size={14} /> Glass settings
            </span>
            <span className="wbHint">drag or type</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            <SliderField id="gl-blur" label="Backdrop blur" value={o.blur} min={L.blur.min} max={L.blur.max} onChange={(v) => set("blur", v)} format={(v) => `${v}px`} hint="How much the background behind the panel is blurred" />
            <SliderField id="gl-saturate" label="Backdrop saturation" value={o.saturate} min={L.saturate.min} max={L.saturate.max} step={5} onChange={(v) => set("saturate", v)} format={(v) => `${v}%`} hint="100% leaves the colours behind the panel as they are" />
            <ColorField id="gl-color" label="Fill colour" value={o.colorHex} onChange={(v) => set("colorHex", v)} />
            <SliderField id="gl-opacity" label="Fill opacity" value={o.opacity} min={0} max={100} onChange={(v) => set("opacity", v)} format={(v) => `${v}%`} />
            <SliderField id="gl-border" label="Border opacity" value={o.borderOpacity} min={0} max={100} onChange={(v) => set("borderOpacity", v)} format={(v) => `${v}%`} hint="A thin white edge makes the glass look lit from above" />
            <SliderField id="gl-radius" label="Corner radius" value={o.radius} min={L.radius.min} max={L.radius.max} onChange={(v) => set("radius", v)} format={(v) => `${v}px`} />
            <label className="wbSwitch">
              <input type="checkbox" checked={o.shadow} onChange={(e) => set("shadow", e.target.checked)} />
              Soft drop shadow
            </label>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="eye" size={14} /> Preview
            </span>
            <span className="wbHint">over a colourful background</span>
          </div>
          <div className="wbPaneBody" style={{ padding: 0, display: "flex", flexDirection: "column" }}>
            <div
              data-testid="gl-stage"
              aria-hidden="true"
              style={{
                position: "relative",
                flex: 1,
                minHeight: 300,
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 24,
                background: "linear-gradient(135deg, #6366f1 0%, #ec4899 52%, #f59e0b 100%)",
              }}
            >
              <span style={{ position: "absolute", width: 150, height: 150, borderRadius: "50%", background: "#22d3ee", left: "10%", top: "12%" }} />
              <span style={{ position: "absolute", width: 110, height: 110, borderRadius: "50%", background: "#a3e635", right: "12%", bottom: "10%" }} />
              <span style={{ position: "absolute", width: 70, height: 70, borderRadius: "50%", background: "#ffffff", right: "22%", top: "14%" }} />
              <div
                data-testid="gl-card"
                style={{
                  position: "relative",
                  width: "100%",
                  maxWidth: 280,
                  padding: 22,
                  color: ink,
                  background: toRgba(fill, o.opacity),
                  backdropFilter: filter,
                  WebkitBackdropFilter: filter,
                  border: `1px solid ${toRgba("#ffffff", o.borderOpacity)}`,
                  borderRadius: o.radius,
                  boxShadow: o.shadow ? "0 8px 32px rgba(31, 38, 135, 0.2)" : "none",
                }}
              >
                <p style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Frosted glass</p>
                <p style={{ fontSize: 13.5, lineHeight: 1.5, margin: "6px 0 0" }}>The shapes behind this card are blurred by backdrop-filter, while the fill keeps them softly visible.</p>
              </div>
            </div>
            <span className="sr-only" role="status">
              Preview updated: {css.replace(/\s+/g, " ")}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <StatCard emphasis label="backdrop-filter" value={<span className="font-mono text-[0.9rem] [overflow-wrap:anywhere]">{filter}</span>} copyValue={filter} />
        <StatCard label="background" value={<span className="font-mono text-[0.9rem]">{toRgba(fill, o.opacity)}</span>} hint="Fill colour at your opacity" />
        <StatCard label="border-radius" value={`${o.radius}px`} />
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="code" size={14} /> CSS
          </span>
          <span className="wbHint">read-only</span>
        </div>
        <textarea className="wbArea h-[200px]" readOnly spellCheck={false} aria-label="Generated glassmorphism CSS" value={css} />
      </div>

      <p className="wbHint">
        The panel needs something colourful behind it, because the blur only softens what is already there. The -webkit- line is included for browsers that still need the prefix. A low fill opacity makes text harder to read, so check the contrast of your own text on top. Everything runs in this tab and nothing is uploaded.
      </p>
    </div>
  );
}
