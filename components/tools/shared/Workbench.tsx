"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icons";

/**
 * Shared workbench primitives — the pieces every tool was re-implementing.
 * Pure presentational components; all state stays in the tool. Built on the
 * `wb*` primitives in globals.css so a retrofit is a drop-in replacement.
 */

/* ---------------------------------------------------------- segmented control */

export interface SegOption<T extends string> {
  value: T;
  label: ReactNode;
  hint?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div className={`wbSeg ${className}`} role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="wbSegBtn"
          aria-pressed={value === o.value}
          title={o.hint}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- copy button */

export function useCopy(timeout = 1600) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), timeout);
      return true;
    } catch {
      return false;
    }
  }

  return { copied, copy };
}

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  className = "wbBtn",
  icon = true,
  ariaLabel,
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  icon?: boolean;
  /** Needed when `label` is empty (icon-only button). */
  ariaLabel?: string;
}) {
  const { copied, copy } = useCopy();
  return (
    <button type="button" className={className} onClick={() => void copy(text)} disabled={text === ""} aria-label={ariaLabel}>
      {icon && <Icon name="copy" size={15} />}
      {copied ? copiedLabel : label}
    </button>
  );
}

/* ----------------------------------------------------------------- dual pane */

export function DualPane({
  left,
  right,
  leftTitle,
  rightTitle,
  leftActions,
  rightActions,
  leftHint,
  rightHint,
  className = "",
}: {
  left: ReactNode;
  right: ReactNode;
  leftTitle: ReactNode;
  rightTitle: ReactNode;
  leftActions?: ReactNode;
  rightActions?: ReactNode;
  leftHint?: ReactNode;
  rightHint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`wbGrid ${className}`}>
      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">{leftTitle}</span>
          {leftActions ?? (leftHint ? <span className="wbHint">{leftHint}</span> : null)}
        </div>
        {left}
      </div>
      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">{rightTitle}</span>
          {rightActions ?? (rightHint ? <span className="wbHint">{rightHint}</span> : null)}
        </div>
        {right}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- slider field */

export function SliderField({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
  disabled,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex items-baseline justify-between gap-2 text-[0.82rem] font-semibold text-ink">
        <span>{label}</span>
        <span className="tabular-nums text-action">{format ? format(value) : value}</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="accent-[var(--color-action)] disabled:opacity-40"
      />
      {hint && <p className="text-[0.74rem] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

/* --------------------------------------------------------------- color field */

export function ColorField({
  id,
  label,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  // The hex box keeps what the person is typing. The tool is told about the colour only once it is a
  // complete six-digit value, so a half-typed "#4f46" never reaches code that expects a real colour.
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  function typed(text: string) {
    setDraft(text);
    const m = /^\s*#?([0-9a-f]{6})\s*$/i.exec(text);
    if (m) onChange(`#${m[1].toLowerCase()}`);
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-[0.8rem] font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        type="color"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-10 cursor-pointer rounded border border-line bg-white disabled:opacity-40"
      />
      <input
        aria-label={`${label} hex value`}
        value={draft}
        disabled={disabled}
        onChange={(e) => typed(e.target.value)}
        onBlur={() => {
          const short = /^\s*#?([0-9a-f]{3})\s*$/i.exec(draft);
          if (short) onChange(`#${short[1].split("").map((c) => c + c).join("").toLowerCase()}`);
          else setDraft(value);
        }}
        spellCheck={false}
        className="input h-8 w-24 py-1 font-mono text-[0.78rem] disabled:opacity-40"
      />
    </div>
  );
}

/* ----------------------------------------------------------------- meter bar */

export function MeterBar({
  value,
  tone = "action",
  label,
  showValue = false,
  height = 10,
  ariaLabel,
}: {
  /** 0–100. */
  value: number;
  tone?: "action" | "success" | "warning" | "danger";
  label?: ReactNode;
  showValue?: boolean;
  height?: number;
  /** Accessible name when `label` is not plain text. */
  ariaLabel?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const colour = {
    action: "bg-action",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
  }[tone];
  return (
    <div className="w-full">
      {(label || showValue) && (
        <div className="mb-1 flex items-baseline justify-between gap-2 text-[0.78rem] font-semibold text-ink">
          <span>{label}</span>
          {showValue && <span className="tabular-nums text-muted">{Math.round(pct)}%</span>}
        </div>
      )}
      <div
        className="w-full overflow-hidden rounded-full bg-canvas"
        style={{ height }}
        role="progressbar"
        aria-label={ariaLabel ?? (typeof label === "string" && label ? label : "Progress")}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={`h-full rounded-full transition-all ${colour}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- stat card */

export function StatCard({
  label,
  value,
  hint,
  copyValue,
  emphasis = false,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  copyValue?: string;
  emphasis?: boolean;
}) {
  return (
    <div className={`flex flex-col gap-0.5 rounded-xl border p-3 ${emphasis ? "border-action/40 bg-action/5" : "border-line bg-white"}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">{label}</span>
        {copyValue !== undefined && <CopyButton text={copyValue} label="" copiedLabel="✓" className="wbIconBtn shrink-0" ariaLabel="Copy value" />}
      </div>
      <div className={`tabular-nums font-bold [overflow-wrap:anywhere] ${emphasis ? "text-[1.3rem] text-action" : "text-[1.1rem] text-ink"}`}>{value}</div>
      {hint && <div className="text-[0.72rem] leading-snug text-muted">{hint}</div>}
    </div>
  );
}

/* -------------------------------------------------------------- donut chart */

export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  data,
  size = 176,
  thickness = 22,
  centerLabel,
  centerValue,
  formatValue,
}: {
  data: DonutDatum[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
  formatValue?: (value: number) => string;
}) {
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Breakdown chart">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-canvas)" strokeWidth={thickness} />
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {data.map((d) => {
              const frac = total > 0 ? Math.max(0, d.value) / total : 0;
              const dash = frac * c;
              const offset = acc * c;
              acc += frac;
              if (dash <= 0) return null;
              return (
                <circle
                  key={d.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${dash} ${c - dash}`}
                  strokeDashoffset={-offset}
                />
              );
            })}
          </g>
        </svg>
        {(centerLabel || centerValue) && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            {centerValue && <span className="px-6 text-[1.05rem] font-bold tabular-nums leading-tight text-ink">{centerValue}</span>}
            {centerLabel && <span className="text-[0.68rem] font-semibold uppercase tracking-wide text-muted">{centerLabel}</span>}
          </div>
        )}
      </div>
      <ul className="min-w-[130px] flex-1 space-y-1.5">
        {data.map((d) => (
          <li key={d.label} className="flex items-center justify-between gap-3 text-[0.8rem]">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: d.color }} />
              <span className="break-words text-muted">{d.label}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-ink">
              {formatValue ? formatValue(d.value) : d.value}
              {total > 0 && <span className="ml-1 text-[0.7rem] font-normal text-muted">{Math.round((d.value / total) * 100)}%</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------- growth chart */

export interface GrowthSeries {
  name: string;
  color: string;
  values: number[];
}

export function GrowthChart({
  labels,
  series,
  height = 190,
  formatValue,
  yTicks = 4,
}: {
  labels: string[];
  series: GrowthSeries[];
  height?: number;
  formatValue?: (value: number) => string;
  yTicks?: number;
}) {
  const width = 520;
  const padL = 8;
  const padR = 8;
  const padT = 10;
  const padB = 22;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const n = Math.max(2, labels.length);

  const x = (i: number) => padL + (i / (n - 1)) * plotW;
  const y = (v: number) => padT + plotH - (v / max) * plotH;

  const paths = useMemo(
    () =>
      series.map((s) => {
        const pts = s.values.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`);
        return {
          name: s.name,
          color: s.color,
          line: `M${pts.join(" L")}`,
          area: `M${x(0)},${padT + plotH} L${pts.join(" L")} L${x(s.values.length - 1)},${padT + plotH} Z`,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, labels.length, max, height],
  );

  const ticks = Array.from({ length: yTicks + 1 }, (_, i) => (max / yTicks) * i);
  const labelEvery = Math.max(1, Math.ceil(n / 7));

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Growth over time">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={0.7} strokeDasharray={i === 0 ? undefined : "3 4"} />
            <text x={padL} y={y(t) - 3} fontSize={9} fill="var(--color-muted)">
              {formatValue ? formatValue(t) : Math.round(t)}
            </text>
          </g>
        ))}
        {paths.map((p) => (
          <g key={p.name}>
            <path d={p.area} fill={p.color} opacity={0.12} />
            <path d={p.line} fill="none" stroke={p.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          </g>
        ))}
        {labels.map((l, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={`${l}-${i}`} x={x(i)} y={height - 6} fontSize={9} fill="var(--color-muted)" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>
              {l}
            </text>
          ) : null,
        )}
      </svg>
      {series.length > 1 && (
        <div className="mt-1 flex flex-wrap gap-3">
          {series.map((s) => (
            <span key={s.name} className="flex items-center gap-1.5 text-[0.74rem] text-muted">
              <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------- gauge */

export interface GaugeBand {
  /** Upper bound of this band (inclusive). */
  to: number;
  color: string;
  label: string;
}

export function Gauge({
  value,
  min,
  max,
  bands,
  unit,
  caption,
}: {
  value: number;
  min: number;
  max: number;
  bands: GaugeBand[];
  unit?: string;
  caption?: ReactNode;
}) {
  const width = 260;
  const height = 152;
  const cx = width / 2;
  const cy = 132;
  const r = 104;
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  const angle = (v: number) => Math.PI + ((clamp(v) - min) / (max - min)) * Math.PI;
  const point = (a: number, radius = r) => ({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });

  let from = min;
  const arcs = bands.map((b) => {
    const start = point(angle(from));
    const end = point(angle(b.to));
    const large = angle(b.to) - angle(from) > Math.PI ? 1 : 0;
    const d = `M${start.x},${start.y} A${r},${r} 0 ${large} 1 ${end.x},${end.y}`;
    from = b.to;
    return { d, color: b.color, label: b.label };
  });

  // A short pointer across the ring (not a needle from the hub) so it never
  // crosses the value and band label printed inside the arc.
  const a = angle(value);
  const pointerIn = point(a, r - 24);
  const pointerOut = point(a, r + 9);
  const band = bands.find((b) => value <= b.to) ?? bands[bands.length - 1];

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[300px]" role="img" aria-label={`Gauge showing ${value}${unit ?? ""}`}>
        {arcs.map((a, i) => (
          <path key={i} d={a.d} fill="none" stroke={a.color} strokeWidth={16} strokeLinecap="butt" opacity={0.9} />
        ))}
        <line x1={pointerIn.x} y1={pointerIn.y} x2={pointerOut.x} y2={pointerOut.y} stroke="var(--color-ink)" strokeWidth={4} strokeLinecap="round" />
        <circle cx={pointerOut.x} cy={pointerOut.y} r={4.5} fill="var(--color-ink)" stroke="#fff" strokeWidth={1.5} />
        <text x={cx} y={cy - 30} textAnchor="middle" fontSize={26} fontWeight={700} fill="var(--color-ink)">
          {value.toFixed(1)}
          {unit ?? ""}
        </text>
        <text x={cx} y={cy - 10} textAnchor="middle" fontSize={11} fill="var(--color-muted)">
          {band?.label}
        </text>
        <text x={12} y={cy + 16} fontSize={9} fill="var(--color-muted)">
          {min}
        </text>
        <text x={width - 12} y={cy + 16} fontSize={9} fill="var(--color-muted)" textAnchor="end">
          {max}
        </text>
      </svg>
      {caption && <div className="text-center text-[0.78rem] leading-snug text-muted">{caption}</div>}
    </div>
  );
}

/* --------------------------------------------------------- before / after */

export function BeforeAfterCompare({
  beforeSrc,
  afterSrc,
  beforeLabel = "Before",
  afterLabel = "After",
  alt = "",
}: {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  alt?: string;
}) {
  const [pos, setPos] = useState(50);
  return (
    <div className="compareWrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={beforeSrc} alt={alt || beforeLabel} className="compareImg" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={afterSrc} alt={alt || afterLabel} className="compareImg compareResult" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} />
      <div className="compareDivider" style={{ left: `${pos}%` }} aria-hidden="true" />
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        className="compareRange"
        aria-label="Compare before and after"
      />
      <span className="compareLabel compareLabelL">{beforeLabel}</span>
      <span className="compareLabel compareLabelR">{afterLabel}</span>
    </div>
  );
}

/* ------------------------------------------------------------ money helpers */

/** Compact currency for chart axes: 12.5k, 1.2M. */
export function compactMoney(value: number, symbol = ""): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e9) return `${sign}${symbol}${(abs / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${sign}${symbol}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${symbol}${(abs / 1e3).toFixed(1)}k`;
  return `${sign}${symbol}${Math.round(abs)}`;
}
