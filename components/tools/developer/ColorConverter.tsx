"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { formatColor, parseColor, readableTextColor, toHex, type Rgba } from "@/lib/tools/color.logic";
import { CopyButton, StatCard } from "../shared/Workbench";

const SAMPLES = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "rgb(15, 23, 42)", "hsl(340, 82%, 52%)", "tomato"];

export function ColorConverter() {
  const [input, setInput] = useState("#3b82f6");

  const { color, error } = useMemo(() => {
    try {
      return { color: parseColor(input), error: null as string | null };
    } catch (e) {
      return { color: null as Rgba | null, error: (e as Error).message };
    }
  }, [input]);

  const formats = color ? formatColor(color) : null;
  const rows: Array<[string, string]> = formats
    ? [
        ["HEX", formats.hex],
        ["RGB", formats.rgb],
        ["HSL", formats.hsl],
        ["HSV", formats.hsv],
        ["CMYK", formats.cmyk],
      ]
    : [];
  const pickerValue = color ? toHex({ ...color, a: 1 }) : "#000000";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Colour converter actions">
        <div className="wbGroup">
          <label htmlFor="color-picker" className="wbLabel">
            Pick
          </label>
          <input
            id="color-picker"
            type="color"
            value={pickerValue}
            onChange={(e) => setInput(e.target.value)}
            className="h-9 w-14 cursor-pointer rounded-md border border-line bg-white p-0.5"
            aria-label="Colour picker"
          />
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Samples</span>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLES.map((s) => (
              <button
                key={s}
                type="button"
                className="size-9 rounded-full border border-line sm:size-7"
                style={{ background: s }}
                onClick={() => setInput(s)}
                aria-label={`Use ${s}`}
                title={s}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="palette" size={14} /> Colour
            </span>
            <span className="wbHint">any format</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <label htmlFor="color-input" className="text-[0.82rem] font-semibold text-ink">
              Type or paste a colour
            </label>
            <input
              id="color-input"
              className="input font-mono"
              spellCheck={false}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="#3b82f6, rgb(59 130 246), hsl(217 91% 60%), cmyk(76% 47% 0% 4%)"
              aria-invalid={error ? true : undefined}
            />
            {error && (
              <p className="text-[0.82rem] font-semibold text-danger" role="alert">
                {error}
              </p>
            )}
            <div
              className="flex h-32 items-end rounded-xl border border-line p-3 text-[0.85rem] font-semibold"
              style={{
                backgroundColor: color ? `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})` : "transparent",
                backgroundImage: color && color.a < 1 ? "repeating-conic-gradient(#e5e7eb 0% 25%, #ffffff 0% 50%)" : undefined,
                backgroundSize: "16px 16px",
                color: color ? readableTextColor(color) : undefined,
              }}
              aria-label="Colour preview"
            >
              {formats ? formats.hex : "—"}
            </div>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="swap" size={14} /> Converted
            </span>
            <span className="wbHint">click Copy for CSS-ready text</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-2 p-3">
            {rows.length === 0 ? (
              <div className="wbEmpty">
                <Icon name="palette" size={22} />
                <span>Enter a valid colour to see every format.</span>
              </div>
            ) : (
              rows.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-[0.68rem] font-bold uppercase tracking-wide text-muted">{label}</div>
                    <div className="font-mono text-[0.85rem] break-all">{value}</div>
                  </div>
                  <CopyButton text={value} label="Copy" />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {formats && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Red / Green / Blue" value={`${color!.r} · ${color!.g} · ${color!.b}`} hint={`alpha ${color!.a}`} />
          <StatCard label="Hue" value={`${formats.hslObject.h}°`} hint="position on the colour wheel" />
          <StatCard label="Saturation (HSL)" value={`${formats.hslObject.s}%`} hint="0% grey, 100% vivid" />
          <StatCard label="Lightness" value={`${formats.hslObject.l}%`} hint="0% black, 100% white" />
        </div>
      )}

      <p className="wbHint">
        Accepts HEX (3, 4, 6 or 8 digits), rgb()/rgba(), hsl()/hsla(), hsv(), cmyk() and a few common colour names.
        CMYK here is the simple screen formula, not a print-profile conversion. Everything runs in this tab.
      </p>
    </div>
  );
}
