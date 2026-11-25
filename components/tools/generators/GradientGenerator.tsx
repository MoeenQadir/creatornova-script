"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  buildGradient,
  GRADIENT_POSITIONS,
  GRADIENT_PRESETS,
  gradientTailwindClass,
  linearGradientLine,
  positionFraction,
  radialRadii,
  type GradientKind,
  type GradientPosition,
  type GradientSpec,
  type GradientStop,
  type RadialShape,
} from "@/lib/tools/cssgen.logic";
import { downloadBlob } from "../shared/canvas";
import { ColorField, CopyButton, SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

const KINDS: { value: GradientKind; label: string }[] = [
  { value: "linear", label: "Linear" },
  { value: "radial", label: "Radial" },
  { value: "conic", label: "Conic" },
];

const SIZES = [
  { value: "1920x1080", label: "1920 × 1080 (desktop)" },
  { value: "2560x1440", label: "2560 × 1440 (QHD)" },
  { value: "1080x1080", label: "1080 × 1080 (post)" },
  { value: "1080x1920", label: "1080 × 1920 (story / phone)" },
  { value: "1500x500", label: "1500 × 500 (X header)" },
];

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Paints the same gradient the CSS describes onto a canvas, for the PNG download. */
function paintGradient(spec: GradientSpec, w: number, h: number): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const sorted = [...spec.stops].sort((a, b) => a.positionPercent - b.positionPercent);
  const addStops = (g: CanvasGradient) =>
    sorted.forEach((s) => g.addColorStop(Math.min(1, Math.max(0, s.positionPercent / 100)), s.colorHex));
  const { x: fx, y: fy } = positionFraction(spec.position);
  const cx = fx * w;
  const cy = fy * h;

  if (spec.kind === "linear") {
    const l = linearGradientLine(spec.angleDeg, w, h);
    const g = ctx.createLinearGradient(l.x0, l.y0, l.x1, l.y1);
    addStops(g);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (spec.kind === "radial") {
    const { rx, ry } = radialRadii(spec.shape, cx, cy, w, h);
    // Draw a circle in a space squashed vertically, which turns it into the ellipse.
    ctx.save();
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(cx, (cy * rx) / ry, 0, cx, (cy * rx) / ry, rx);
    addStops(g);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, (h * rx) / ry);
    ctx.restore();
  } else {
    if (typeof ctx.createConicGradient !== "function") return null;
    // Canvas angles start at 3 o'clock; CSS conic angles start at 12 o'clock.
    const g = ctx.createConicGradient(((spec.angleDeg - 90) * Math.PI) / 180, cx, cy);
    addStops(g);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  return canvas;
}

export function GradientGenerator() {
  const [kind, setKind] = useState<GradientKind>("linear");
  const [stops, setStops] = useState<GradientStop[]>([
    { colorHex: "#4f46e5", positionPercent: 0 },
    { colorHex: "#7c3aed", positionPercent: 100 },
  ]);
  const [angle, setAngle] = useState(135);
  const [shape, setShape] = useState<RadialShape>("circle");
  const [position, setPosition] = useState<GradientPosition>("center");
  const [size, setSize] = useState(SIZES[0].value);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const spec: GradientSpec = { kind, stops, angleDeg: angle, shape, position };

  const css = useMemo(() => {
    try {
      return buildGradient({ kind, stops, angleDeg: angle, shape, position });
    } catch {
      return "";
    }
  }, [kind, stops, angle, shape, position]);

  const firstColour = [...stops].sort((a, b) => a.positionPercent - b.positionPercent)[0]?.colorHex ?? "#000000";
  const declaration = css === "" ? "" : `background-color: ${firstColour};\nbackground-image: ${css};`;
  const tailwind = css === "" ? "" : gradientTailwindClass(css);

  function updateStop(i: number, patch: Partial<GradientStop>) {
    setStops((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }

  function addStop() {
    setStops((prev) => {
      const sorted = [...prev].sort((a, b) => a.positionPercent - b.positionPercent);
      // Put the new stop in the middle of the widest gap.
      let at = 50;
      let gap = -1;
      for (let i = 0; i < sorted.length - 1; i++) {
        const g = sorted[i + 1].positionPercent - sorted[i].positionPercent;
        if (g > gap) {
          gap = g;
          at = Math.round(sorted[i].positionPercent + g / 2);
        }
      }
      // Keep the list in order, so the new card appears between its neighbours.
      const next = [...prev];
      const idx = next.findIndex((s) => s.positionPercent > at);
      next.splice(idx === -1 ? next.length : idx, 0, { colorHex: "#f0abfc", positionPercent: at });
      return next;
    });
  }

  function removeStop(i: number) {
    setStops((prev) => prev.filter((_, idx) => idx !== i));
  }

  function reverse() {
    setStops((prev) => [...prev].reverse().map((s) => ({ ...s, positionPercent: 100 - s.positionPercent })));
  }

  function randomise() {
    const base = Math.floor(Math.random() * 360);
    const spread = 40 + Math.floor(Math.random() * 120);
    const three = Math.random() < 0.4;
    const hues = three ? [base, base + spread / 2, base + spread] : [base, base + spread];
    setStops(
      hues.map((h, i) => ({
        colorHex: hslToHex(((h % 360) + 360) % 360, 0.7 + Math.random() * 0.25, 0.45 + Math.random() * 0.2),
        positionPercent: Math.round((i / (hues.length - 1)) * 100),
      })),
    );
    setAngle(Math.round(Math.random() * 8) * 45);
  }

  function applyPreset(i: number) {
    const p = GRADIENT_PRESETS[i].spec;
    setKind(p.kind);
    setStops(p.stops.map((s) => ({ ...s })));
    setAngle(p.angleDeg);
    if (p.shape) setShape(p.shape);
    setPosition(p.position ?? "center");
  }

  function download() {
    setDownloadError(null);
    const [w, h] = size.split("x").map(Number);
    const canvas = css === "" ? null : paintGradient(spec, w, h);
    if (!canvas) {
      setDownloadError(
        kind === "conic"
          ? "This browser cannot draw conic gradients to an image yet. Update it, or copy the CSS instead."
          : "The image could not be drawn in this browser.",
      );
      return;
    }
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `gradient-${kind}-${w}x${h}.png`);
      else setDownloadError("The image could not be encoded.");
    }, "image/png");
  }

  const kindLabel = kind === "linear" ? `${angle}°` : kind === "radial" ? `${shape} at ${position}` : `from ${angle}° at ${position}`;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Gradient actions">
        <div className="wbGroup">
          <span className="wbLabel">Type</span>
          <SegmentedControl<GradientKind> ariaLabel="Gradient type" value={kind} onChange={setKind} options={KINDS} />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={addStop} disabled={stops.length >= 8}>
            <Icon name="bolt" size={15} /> Add stop
          </button>
          <button type="button" className="wbBtn" onClick={reverse}>
            <Icon name="swap" size={15} /> Reverse
          </button>
          <button type="button" className="wbBtn" onClick={randomise}>
            <Icon name="dice" size={15} /> Random
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={declaration} label="Copy CSS" className="wbBtn wbBtnPrimary" />
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip wbChipOk">{kind}-gradient</span>
        <span className="wbChip">
          {stops.length} stop{stops.length === 1 ? "" : "s"}
        </span>
        <span className="wbChip">{kindLabel}</span>
        <span className="wbChip">PNG up to 2560 px, free</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="wbLabel">Start from a preset</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Gradient presets">
          {GRADIENT_PRESETS.map((p, i) => (
            <button
              key={p.name}
              type="button"
              className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pr-3 pl-1 text-[0.8rem] font-semibold text-ink hover:border-action"
              onClick={() => applyPreset(i)}
            >
              <span
                aria-hidden="true"
                className="h-6 w-6 rounded-full border border-line"
                style={{ background: buildGradient({ shape: "circle", position: "center", ...p.spec }) }}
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
              <Icon name="droplet" size={14} /> Shape and colours
            </span>
            <span className="wbHint">drag or type</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            {kind !== "radial" && (
              <SliderField
                id="grad-angle"
                label={kind === "conic" ? "Start angle" : "Angle"}
                value={angle}
                min={0}
                max={360}
                onChange={setAngle}
                format={(v) => `${v}°`}
                hint={
                  kind === "conic"
                    ? "Where the sweep begins. 0° is 12 o'clock and it turns clockwise."
                    : "0° points up, 90° points right, 180° points down."
                }
              />
            )}
            {kind === "radial" && (
              <div className="flex flex-col gap-1">
                <span className="text-[0.82rem] font-semibold text-ink">Shape</span>
                <SegmentedControl<RadialShape>
                  ariaLabel="Radial shape"
                  value={shape}
                  onChange={setShape}
                  options={[
                    { value: "circle", label: "Circle" },
                    { value: "ellipse", label: "Ellipse (fits the box)" },
                  ]}
                />
              </div>
            )}
            {kind !== "linear" && (
              <div className="flex flex-col gap-1">
                <label htmlFor="grad-pos" className="text-[0.82rem] font-semibold text-ink">
                  Centre
                </label>
                <select
                  id="grad-pos"
                  className="input h-10 py-1.5"
                  value={position}
                  onChange={(e) => setPosition(e.target.value as GradientPosition)}
                >
                  {GRADIENT_POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {stops.map((s, i) => (
              <div key={i} className="flex flex-col gap-3 rounded-xl border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-wider text-muted">
                    <span aria-hidden="true" className="h-3 w-3 rounded-full border border-line" style={{ background: s.colorHex }} />
                    Stop {i + 1}
                  </span>
                  {stops.length > 2 && (
                    <button
                      type="button"
                      className="wbIconBtn"
                      onClick={() => removeStop(i)}
                      aria-label={`Remove stop ${i + 1}`}
                      title="Remove this stop"
                    >
                      <Icon name="close" size={14} />
                    </button>
                  )}
                </div>

                <ColorField id={`grad-stop-${i}`} label="Colour" value={s.colorHex} onChange={(v) => updateStop(i, { colorHex: v })} />

                <SliderField
                  id={`grad-pos-${i}`}
                  label="Position"
                  value={s.positionPercent}
                  min={0}
                  max={100}
                  onChange={(v) => updateStop(i, { positionPercent: v })}
                  format={(v) => `${v}%`}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="wbPane self-start md:sticky md:top-24">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="palette" size={14} /> Preview
            </span>
            <span className="wbHint">exactly what the CSS draws</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {css !== "" ? (
              <div
                role="img"
                aria-label={`${kind} gradient with ${stops.length} colour stops`}
                className="aspect-[16/10] min-h-[220px] w-full rounded-xl border border-line"
                style={{ backgroundColor: firstColour, backgroundImage: css }}
              />
            ) : (
              <div className="wbEmpty">
                <Icon name="palette" size={22} />
                <span>Add at least two colour stops to see a gradient.</span>
              </div>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex min-w-[200px] flex-1 flex-col gap-1">
                <label htmlFor="grad-size" className="text-[0.82rem] font-semibold text-ink">
                  Download as an image
                </label>
                <select id="grad-size" className="input h-10 py-1.5" value={size} onChange={(e) => setSize(e.target.value)}>
                  {SIZES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <button type="button" className="wbBtn wbBtnPrimary h-10" onClick={download} disabled={css === ""}>
                <Icon name="download" size={15} /> Download PNG
              </button>
            </div>
            {downloadError && (
              <p className="text-[0.8rem] font-semibold text-danger" role="alert">
                {downloadError}
              </p>
            )}
            <span className="sr-only" role="status">
              {declaration === "" ? "No gradient to preview." : `Gradient preview updated: ${css}`}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <StatCard
          emphasis
          label="CSS value"
          value={<span className="break-all font-mono text-[0.84rem]">{css || "—"}</span>}
          hint="Stops sorted by position"
          copyValue={css}
        />
        <StatCard
          label="Tailwind class"
          value={<span className="break-all font-mono text-[0.84rem]">{tailwind || "—"}</span>}
          hint="Arbitrary value, works in Tailwind 3 and 4"
          copyValue={tailwind}
        />
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="code" size={14} /> CSS
          </span>
          <span className="wbHint">with a solid fallback colour</span>
        </div>
        <textarea
          className="wbArea h-[88px]"
          readOnly
          spellCheck={false}
          aria-label="Generated gradient CSS"
          value={declaration}
        />
      </div>

      <p className="wbHint">
        Stops are sorted by position before the CSS is written, and two stops at the same position make a hard edge
        instead of a blend. Radial gradients reach the farthest corner, which is the browser default. The background-color
        line is a fallback for very old browsers. The PNG is drawn in this tab from the same settings, so you can use the
        gradient as a wallpaper or a social image. Nothing is uploaded.
      </p>
    </div>
  );
}
