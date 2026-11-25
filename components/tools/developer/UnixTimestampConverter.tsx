"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  currentTimestamp,
  dateToTimestamp,
  detectTimestampUnit,
  formatIso,
  formatLocal,
  relativeTime,
  timestampToDate,
} from "@/lib/tools/timestamp.logic";
import { CopyButton, DualPane, SegmentedControl, StatCard } from "../shared/Workbench";

type UnitChoice = "auto" | "seconds" | "milliseconds";
type TimestampUnit = "seconds" | "milliseconds";

interface TimestampParse {
  date: Date | null;
  unit: TimestampUnit | null;
  error: string | null;
}

const DAY_MS = 86_400_000;

const PRESETS: { label: string; hint: string; at: (now: number) => Date }[] = [
  { label: "Now", hint: "This second", at: (now) => new Date(now) },
  { label: "+1 day", hint: "24 hours from now", at: (now) => new Date(now + DAY_MS) },
  { label: "+1 week", hint: "7 days from now", at: (now) => new Date(now + 7 * DAY_MS) },
  {
    label: "Today 00:00",
    hint: "Start of today in your time zone",
    at: (now) => {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      return d;
    },
  },
];

/** `datetime-local` wants wall-clock parts, not an ISO string in UTC. */
function toDateTimeLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}:${pad(d.getSeconds())}`;
}

function ValueRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-2 border-b border-line px-3 py-2 last:border-b-0">
      <div className="min-w-0">
        <div className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">{label}</div>
        <div className="break-all font-mono text-[0.8rem] leading-snug text-ink">{value}</div>
      </div>
      {value !== "…" && <CopyButton text={value} label="Copy" className="wbBtn shrink-0" />}
    </div>
  );
}

export function UnixTimestampConverter() {
  const [input, setInput] = useState("1700000000");
  const [unitChoice, setUnitChoice] = useState<UnitChoice>("auto");
  const [dateInput, setDateInput] = useState("");
  const [nowTick, setNowTick] = useState<number | null>(null);

  // Client-only clock: a build-time timestamp would mismatch on hydration.
  useEffect(() => {
    setNowTick(Date.now());
    // Start the date picker on the current moment instead of an empty box.
    setDateInput((d) => d || toDateTimeLocal(new Date()));
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const mounted = nowTick !== null;
  const nowSeconds = mounted ? currentTimestamp("seconds") : null;
  const nowMillis = mounted ? currentTimestamp("milliseconds") : null;

  const parsed = useMemo<TimestampParse>(() => {
    const raw = input.trim();
    if (raw === "") return { date: null, unit: null, error: null };
    const n = Number(raw);
    if (!Number.isFinite(n)) return { date: null, unit: null, error: "Enter a whole number timestamp." };
    const unit: TimestampUnit = unitChoice === "auto" ? detectTimestampUnit(n) : unitChoice;
    try {
      return { date: timestampToDate(n, unit), unit, error: null };
    } catch (e) {
      return { date: null, unit, error: (e as Error).message };
    }
  }, [input, unitChoice]);

  const fromDate = useMemo<{ date: Date | null; error: string | null }>(() => {
    const raw = dateInput.trim();
    if (raw === "") return { date: null, error: null };
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
      return { date: null, error: "That date and time can't be read. Pick one from the field." };
    }
    return { date: d, error: null };
  }, [dateInput]);

  const dateOutputs = useMemo(() => {
    if (!fromDate.date) return null;
    const seconds = dateToTimestamp(fromDate.date, "seconds");
    return {
      seconds,
      milliseconds: dateToTimestamp(fromDate.date, "milliseconds"),
      iso: formatIso(seconds),
    };
  }, [fromDate.date]);

  function changeUnit(next: UnitChoice) {
    setUnitChoice(next);
    if (next !== "auto" && parsed.date) setInput(String(dateToTimestamp(parsed.date, next)));
  }

  function applyPreset(at: (now: number) => Date) {
    const when = at(Date.now());
    setNowTick(Date.now());
    setInput(String(dateToTimestamp(when, unitChoice === "auto" ? "seconds" : unitChoice)));
    setDateInput(toDateTimeLocal(when));
  }

  const secondsRow = parsed.date ? dateToTimestamp(parsed.date, "seconds") : null;
  const relativeRow =
    parsed.date && nowTick !== null ? relativeTime(parsed.date.getTime(), nowTick) : "…";
  const localRow =
    secondsRow !== null && mounted ? formatLocal(secondsRow, "seconds", undefined) : "…";
  const utcRow = secondsRow !== null ? formatLocal(secondsRow, "seconds", "UTC") : "";
  const isoRow = secondsRow !== null ? formatIso(secondsRow) : "";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Timestamp actions">
        <div className="wbGroup">
          <span className="wbLabel">Read as</span>
          <SegmentedControl<UnitChoice>
            ariaLabel="Timestamp unit"
            value={unitChoice}
            onChange={changeUnit}
            options={[
              { value: "auto", label: "Auto", hint: "10 digits = seconds, 13 digits = milliseconds" },
              { value: "seconds", label: "Seconds", hint: "Force seconds since 1970" },
              { value: "milliseconds", label: "ms", hint: "Force milliseconds since 1970" },
            ]}
          />
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Jump to</span>
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="wbBtn" title={p.hint} onClick={() => applyPreset(p.at)}>
              {p.label}
            </button>
          ))}
        </div>

        <div className="wbGroup">
          <CopyButton
            text={nowSeconds === null ? "" : String(nowSeconds)}
            label="Copy now"
            copiedLabel="Copied"
            className="wbBtn"
          />
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setInput("");
              setDateInput("");
            }}
            disabled={input === "" && dateInput === ""}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        {mounted ? (
          <>
            <span className="wbChip wbChipOk">{nowSeconds?.toLocaleString()} s now</span>
            <span className="wbChip">{nowMillis?.toLocaleString()} ms now</span>
          </>
        ) : (
          <span className="wbChip">Reading your clock…</span>
        )}
        {input.trim() !== "" && <span className="wbChip">{input.trim().length} digits</span>}
        {parsed.unit && <span className="wbChip">read as {parsed.unit}</span>}
        {parsed.date && <span className="wbChip">{relativeRow}</span>}
        {parsed.error && <span className="wbChip wbChipBad">Invalid timestamp</span>}
        {fromDate.date && dateOutputs && (
          <span className="wbChip">
            date → {dateOutputs.seconds.toLocaleString()} s
          </span>
        )}
      </div>

      {parsed.error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {parsed.error}
        </p>
      )}
      {fromDate.error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {fromDate.error}
        </p>
      )}

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="clock" size={14} /> Right now
          </span>
          <span className="wbHint">updates every second, from your device clock</span>
        </div>
        <div className="wbPaneBody p-3">
          {nowSeconds === null || nowMillis === null ? (
            <div className="wbEmpty">
              <Icon name="clock" size={22} />
              <span>Waiting for your device clock…</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-[2rem] font-bold leading-none tabular-nums text-ink">
                  {nowSeconds.toLocaleString()}
                </div>
                <div className="wbHint mt-1">
                  seconds since 1 Jan 1970 · {formatIso(nowSeconds).slice(11, 19)} UTC
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[0.9rem] tabular-nums text-muted">{nowMillis.toLocaleString()} ms</span>
                <CopyButton text={String(nowSeconds)} label="Copy seconds" />
                <CopyButton text={String(nowMillis)} label="Copy ms" />
              </div>
            </div>
          )}
        </div>
      </div>

      <DualPane
        leftTitle={
          <>
            <Icon name="hash" size={14} /> Timestamp → date
          </>
        }
        rightTitle={
          <>
            <Icon name="calendar" size={14} /> Date → timestamp
          </>
        }
        leftHint={parsed.unit ? `read as ${parsed.unit}` : "auto-detected"}
        rightHint="your time zone"
        left={
          <div className="wbPaneBody flex flex-col">
            <div className="flex flex-col gap-1 p-3">
              <label htmlFor="ts-input" className="text-[0.82rem] font-semibold text-ink">
                Unix timestamp
              </label>
              <input
                id="ts-input"
                className="input mono w-full tabular-nums"
                type="text"
                inputMode="numeric"
                spellCheck={false}
                autoComplete="off"
                placeholder="e.g. 1700000000"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <p className="wbHint">
                10 digits are seconds, 13 are milliseconds. The unit switch above overrides that guess when a value sits
                close to the boundary.
              </p>
            </div>
            <div className="border-t border-line">
              {parsed.date ? (
                <>
                  <ValueRow label="ISO 8601 (UTC)" value={isoRow} />
                  <ValueRow label="UTC" value={utcRow} />
                  <ValueRow label="Local time" value={localRow} />
                  <ValueRow label="Relative to now" value={relativeRow} />
                </>
              ) : (
                <div className="wbEmpty">
                  <Icon name="hash" size={22} />
                  <span>
                    {input.trim() === ""
                      ? "Type a Unix timestamp to see it as ISO 8601, UTC, local time and a relative phrase."
                      : "That value can't be read as a timestamp."}
                  </span>
                </div>
              )}
            </div>
          </div>
        }
        right={
          <div className="wbPaneBody flex flex-col">
            <div className="flex flex-col gap-1 p-3">
              <label htmlFor="ts-date" className="text-[0.82rem] font-semibold text-ink">
                Date &amp; time
              </label>
              <input
                id="ts-date"
                className="input mono w-full"
                type="datetime-local"
                step={1}
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
              />
              <p className="wbHint">
                Pick a moment in your local time zone, or use a preset above. Seconds and milliseconds appear below.
              </p>
            </div>
            <div className="border-t border-line p-3">
              {dateOutputs ? (
                <div className="flex flex-col gap-2">
                  <StatCard
                    emphasis
                    label="Unix seconds"
                    value={dateOutputs.seconds.toLocaleString()}
                    hint="Floor of the millisecond value"
                    copyValue={String(dateOutputs.seconds)}
                  />
                  <StatCard
                    label="Unix milliseconds"
                    value={dateOutputs.milliseconds.toLocaleString()}
                    hint="Exactly what JavaScript stores"
                    copyValue={String(dateOutputs.milliseconds)}
                  />
                  <StatCard
                    label="ISO 8601"
                    value={<span className="break-all text-[0.82rem]">{dateOutputs.iso}</span>}
                    hint="Always UTC, always sortable"
                    copyValue={dateOutputs.iso}
                  />
                </div>
              ) : (
                <div className="wbEmpty">
                  <Icon name="calendar" size={22} />
                  <span>Choose a date and time to see its Unix value in both units.</span>
                </div>
              )}
            </div>
          </div>
        }
      />

      <p className="wbHint">
        Everything is calculated in this tab with your own clock. No request leaves the browser. Timestamps are
        timezone-free by design: the same number means the same moment everywhere, while UTC and local rows differ only in
        presentation.
      </p>
    </div>
  );
}
