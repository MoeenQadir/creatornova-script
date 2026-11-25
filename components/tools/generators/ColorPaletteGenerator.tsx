"use client";

import { useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { downloadBlob } from "../shared/canvas";
import {
  buildPalette,
  buildRamp,
  bestTextColor,
  contrastRatio,
  exportCssVars,
  exportJson,
  exportTailwind,
  hexToHsl,
  hexToRgb,
  normalizeHex,
  simulateBlindness,
  toHslString,
  toRgbString,
  wcag,
  type Blindness,
  type HarmonyName,
} from "@/lib/tools/palette.logic";

/** Readable swatch text: white, ink or pure black, whichever contrasts most. */
function swatchTextColor(hex: string): string {
  const base = bestTextColor(hex);
  return contrastRatio(hex, base) >= 4.5 || contrastRatio(hex, "#000000") <= contrastRatio(hex, base)
    ? base
    : "#000000";
}

const HARMONIES: { key: HarmonyName; label: string; hint: string }[] = [
  { key: "complementary", label: "Complementary", hint: "Opposite on the wheel: high contrast, use one as accent." },
  { key: "analogous", label: "Analogous", hint: "Neighbours on the wheel, calm, cohesive, low tension." },
  { key: "triadic", label: "Triadic", hint: "Three evenly spaced hues, vibrant but balanced." },
  { key: "tetradic", label: "Tetradic", hint: "Two complementary pairs: rich, needs a dominant colour." },
  { key: "monochromatic", label: "Monochromatic", hint: "One hue, several lightness steps, safest for UI." },
];

const BLINDNESS: { key: Blindness; label: string; short: string }[] = [
  { key: "protanopia", label: "Protanopia", short: "red-blind" },
  { key: "deuteranopia", label: "Deuteranopia", short: "green-blind" },
  { key: "tritanopia", label: "Tritanopia", short: "blue-blind" },
  { key: "achromatopsia", label: "Achromatopsia", short: "no colour" },
];

function randomHex(): string {
  const n = Math.floor(Math.random() * 0xffffff);
  return `#${n.toString(16).padStart(6, "0")}`;
}

export function ColorPaletteGenerator() {
  const [hex, setHex] = useState("#2563eb");
  const [harmony, setHarmony] = useState<HarmonyName>("triadic");
  const [copied, setCopied] = useState<string | null>(null);
  const [blindness, setBlindness] = useState<Blindness | "none">("none");
  const [rampSteps, setRampSteps] = useState(4);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const valid = useMemo(() => {
    try {
      hexToRgb(hex);
      return true;
    } catch {
      return false;
    }
  }, [hex]);

  const base = useMemo(() => (valid ? normalizeHex(hex) : null), [valid, hex]);
  const swatches = useMemo(() => {
    if (!base) return [];
    try {
      return buildPalette(base, harmony);
    } catch {
      return [];
    }
  }, [base, harmony]);
  const ramp = useMemo(() => (base ? buildRamp(base, rampSteps) : []), [base, rampSteps]);

  const css = useMemo(() => exportCssVars(swatches), [swatches]);
  const tailwind = useMemo(() => exportTailwind(swatches), [swatches]);
  const json = useMemo(() => exportJson(swatches), [swatches]);

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      /* clipboard blocked */
    }
  }

  function exportPng() {
    if (!base || swatches.length === 0) return;
    const canvas = canvasRef.current ?? document.createElement("canvas");
    const cell = 220;
    const pad = 28;
    const h = cell + 96;
    canvas.width = swatches.length * cell + pad * 2;
    canvas.height = h + pad;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    swatches.forEach((s, i) => {
      const x = pad + i * cell;
      ctx.fillStyle = normalizeHex(s.hex);
      ctx.fillRect(x, pad, cell - 12, cell);
      ctx.fillStyle = "#1d2939";
      ctx.font = "600 20px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(normalizeHex(s.hex).toUpperCase(), x, pad + cell + 32);
      ctx.fillStyle = "#667085";
      ctx.font = "400 15px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(s.label, x, pad + cell + 56);
    });
    ctx.fillStyle = "#98a2b3";
    ctx.font = "400 13px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(`Generated online — ${harmony} palette from ${base}`, pad, canvas.height - 18);
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `palette-${base.slice(1)}.png`);
    }, "image/png");
  }

  const hsl = base ? hexToHsl(base) : null;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Palette actions">
        <div className="wbGroup">
          <span className="wbLabel">Base</span>
          <input
            type="color"
            aria-label="Colour picker"
            value={valid ? normalizeHex(hex) : "#2563eb"}
            onChange={(e) => setHex(e.target.value)}
            className="h-8 w-10 cursor-pointer rounded border border-line bg-white"
          />
          <input
            className="input h-8 w-28 py-1 font-mono text-[0.82rem]"
            aria-label="Hex colour"
            value={hex}
            onChange={(e) => setHex(e.target.value)}
            spellCheck={false}
          />
          <button type="button" className="wbIconBtn" aria-label="Random colour" title="Random colour" onClick={() => setHex(randomHex())}>
            <Icon name="dice" size={15} />
          </button>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Harmony</span>
          <div className="wbSeg" role="group" aria-label="Harmony">
            {HARMONIES.map((h) => (
              <button key={h.key} type="button" className="wbSegBtn" aria-pressed={harmony === h.key} onClick={() => setHarmony(h.key)} title={h.hint}>
                {h.label}
              </button>
            ))}
          </div>
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={exportPng} disabled={!valid}>
            <Icon name="image" size={15} /> Palette PNG
          </button>
          <button type="button" className="wbBtn" onClick={() => void copy(css, "css")} disabled={!valid}>
            <Icon name="code" size={15} /> {copied === "css" ? "Copied" : "CSS vars"}
          </button>
          <button type="button" className="wbBtn" onClick={() => void copy(tailwind, "tw")} disabled={!valid}>
            {copied === "tw" ? "Copied" : "Tailwind"}
          </button>
          <button type="button" className="wbBtn" onClick={() => void copy(json, "json")} disabled={!valid}>
            {copied === "json" ? "Copied" : "JSON"}
          </button>
        </div>
      </div>

      {!valid && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          Enter a valid hex colour like #2563eb (3 or 6 digits).
        </p>
      )}

      {valid && base && hsl && (
        <>
          <div className="wbChips">
            <span className="wbChip wbChipOk">{swatches.length} colours</span>
            <span className="wbChip">{toRgbString(base)}</span>
            <span className="wbChip">{toHslString(base)}</span>
            <span className="wbChip">H {Math.round(hsl.h)}° · S {Math.round(hsl.s)}% · L {Math.round(hsl.l)}%</span>
            <span className="wbChip">text on base: {bestTextColor(base) === "#ffffff" ? "white" : "ink"}</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {swatches.map((s, i) => {
              const fg = swatchTextColor(s.hex);
              const onWhite = wcag(s.hex, "#ffffff");
              const onInk = wcag(s.hex, "#14243a");
              const key = `${s.hex}-${i}`;
              return (
                <button
                  key={key}
                  type="button"
                  className="group overflow-hidden rounded-xl border border-line bg-white text-left shadow-sm transition hover:border-action hover:shadow-md"
                  onClick={() => void copy(normalizeHex(s.hex), key)}
                  aria-label={`Copy ${normalizeHex(s.hex)}`}
                >
                  <div className="flex h-28 flex-col justify-between p-3" style={{ background: s.hex, color: fg }}>
                    <span className="text-[0.7rem] font-bold uppercase tracking-wider">{s.label}</span>
                    <span className="font-mono text-[1.05rem] font-semibold">
                      {copied === key ? "Copied!" : normalizeHex(s.hex).toUpperCase()}
                    </span>
                  </div>
                  <div className="space-y-1 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[0.72rem] text-muted">{toRgbString(s.hex)}</span>
                      <span className={`wbChip ${onWhite.aaText ? "wbChipOk" : onWhite.aaLarge ? "wbChipWarn" : "wbChipBad"}`}>
                        {onWhite.ratio.toFixed(2)}:1 white
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[0.72rem] text-muted">{toHslString(s.hex)}</span>
                      <span className={`wbChip ${onInk.aaText ? "wbChipOk" : onInk.aaLarge ? "wbChipWarn" : "wbChipBad"}`}>
                        {onInk.ratio.toFixed(2)}:1 ink
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <span className={`wbChip ${onWhite.aaText ? "wbChipOk" : ""}`}>AA text {onWhite.aaText ? "✓" : "✕"}</span>
                      <span className={`wbChip ${onWhite.aaaText ? "wbChipOk" : ""}`}>AAA {onWhite.aaaText ? "✓" : "✕"}</span>
                      <span className="wbChip">large {onWhite.aaLarge ? "✓" : "✕"}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="trendingUp" size={14} /> Tints &amp; shades of the base
              </span>
              <div className="flex items-center gap-2">
                <span className="wbLabel">Steps</span>
                <div className="wbSeg" role="group" aria-label="Ramp steps">
                  {[2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" className="wbSegBtn" aria-pressed={rampSteps === n} onClick={() => setRampSteps(n)}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="wbPaneBody p-2">
              <div className="flex flex-wrap gap-1.5">
                {ramp.map((r, i) => (
                  <button
                    key={`${r.hex}-${i}`}
                    type="button"
                    className="min-w-[86px] flex-1 overflow-hidden rounded-lg border border-line text-left transition hover:border-action"
                    onClick={() => void copy(r.hex, `ramp-${i}`)}
                    aria-label={`Copy ${r.hex}`}
                  >
                    <div className="h-14" style={{ background: r.hex }} />
                    <div className="px-1.5 py-1">
                      <div className="font-mono text-[0.7rem] font-semibold text-ink">
                        {copied === `ramp-${i}` ? "Copied" : r.hex.toUpperCase()}
                      </div>
                      <div className="text-[0.64rem] uppercase tracking-wide text-muted">{r.label}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="eye" size={14} /> Colour-blindness check
              </span>
              <div className="wbSeg" role="group" aria-label="Simulate colour vision">
                <button type="button" className="wbSegBtn" aria-pressed={blindness === "none"} onClick={() => setBlindness("none")}>
                  Normal
                </button>
                {BLINDNESS.map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    className="wbSegBtn"
                    aria-pressed={blindness === b.key}
                    onClick={() => setBlindness(b.key)}
                    title={b.short}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="wbPaneBody p-2">
              <div className="flex flex-wrap gap-1.5">
                {swatches.map((s, i) => {
                  const shown = blindness === "none" ? normalizeHex(s.hex) : simulateBlindness(s.hex, blindness);
                  return (
                    <div key={`sim-${i}`} className="min-w-[86px] flex-1 overflow-hidden rounded-lg border border-line">
                      <div className="h-12" style={{ background: shown }} />
                      <div className="px-1.5 py-1 font-mono text-[0.68rem] text-muted">{shown.toUpperCase()}</div>
                    </div>
                  );
                })}
              </div>
              <p className="wbHint px-1 pt-2">
                {blindness === "none"
                  ? "Pick a simulation to see how the palette reads with colour-vision deficiency, about 8% of men and 0.5% of women are affected."
                  : `${BLINDNESS.find((b) => b.key === blindness)?.label} (${BLINDNESS.find((b) => b.key === blindness)?.short}) approximation using standard LMS matrices.`}
              </p>
            </div>
          </div>

          <div className="wbGrid">
            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="code" size={14} /> CSS custom properties
                </span>
              </div>
              <pre className="max-h-[220px] overflow-auto bg-white p-3 font-mono text-[0.74rem] leading-relaxed text-ink">{css}</pre>
            </div>
            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="braces" size={14} /> Tailwind config
                </span>
              </div>
              <pre className="max-h-[220px] overflow-auto bg-white p-3 font-mono text-[0.74rem] leading-relaxed text-ink">{tailwind}</pre>
            </div>
          </div>

          <p className="wbHint">
            Harmonies are exact HSL rotations of your base hue; tints and shades move lightness only. Contrast ratios use the
            WCAG 2.1 relative-luminance formula: AA needs 4.5:1 for body text and 3:1 for large text, AAA needs 7:1.
            Everything is calculated in this tab, so no colour data is ever uploaded.
          </p>
        </>
      )}

      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
    </div>
  );
}
