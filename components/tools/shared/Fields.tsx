"use client";

import type { ReactNode } from "react";

/** Labelled numeric input used by the calculator workspaces. */
export function NumberField({
  id,
  label,
  value,
  onChange,
  prefix,
  suffix,
  hint,
  min = 0,
  step,
  placeholder,
}: {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  prefix?: ReactNode;
  suffix?: ReactNode;
  hint?: ReactNode;
  min?: number;
  step?: number | "any";
  placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[0.82rem] font-semibold text-ink">
        {label}
      </label>
      <div className="flex items-center gap-2">
        {prefix && <span className="text-[0.85rem] font-semibold text-muted">{prefix}</span>}
        <input
          id={id}
          className="input flex-1 tabular-nums"
          type="number"
          inputMode="decimal"
          min={min}
          step={step ?? "any"}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix && <span className="text-[0.85rem] font-semibold text-muted">{suffix}</span>}
      </div>
      {hint && <p className="text-[0.74rem] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

/** Reads a numeric field: empty or invalid text becomes 0. */
export function num(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
