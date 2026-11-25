"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { randomIntegers } from "@/lib/tools/randomnum.logic";
import { CopyButton, DualPane, MeterBar, SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

type SortMode = "none" | "asc" | "desc";

const SORTS: { value: SortMode; label: string }[] = [
  { value: "none", label: "Unsorted" },
  { value: "asc", label: "Ascending" },
  { value: "desc", label: "Descending" },
];

const BUCKETS = 8;

export function RandomNumberGenerator() {
  const [min, setMin] = useState(1);
  const [max, setMax] = useState(100);
  const [count, setCount] = useState(6);
  const [unique, setUnique] = useState(false);
  const [sort, setSort] = useState<SortMode>("none");
  const [output, setOutput] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  function generate() {
    setError(null);
    try {
      setOutput(randomIntegers({ min, max, count, unique, sort }));
    } catch (e) {
      setOutput([]);
      setError(e instanceof Error ? e.message : "Could not generate numbers.");
    }
  }

  /** Changing any generation setting drops the old list so chips stay true. */
  function resetWith(apply: () => void) {
    apply();
    setOutput([]);
    setError(null);
  }

  const stats = useMemo(() => {
    if (output.length === 0) return null;
    let low = output[0];
    let high = output[0];
    let sum = 0;
    for (const n of output) {
      if (n < low) low = n;
      if (n > high) high = n;
      sum += n;
    }
    return {
      low,
      high,
      mean: sum / output.length,
      distinct: new Set(output).size,
    };
  }, [output]);

  const histogram = useMemo(() => {
    if (!stats || output.length < 2 || stats.high === stats.low) return null;
    const span = stats.high - stats.low + 1;
    // Never create more buckets than there are distinct values, otherwise
    // the last ones would describe empty, inverted ranges.
    const buckets = Math.min(BUCKETS, span);
    const counts = Array.from({ length: buckets }, () => 0);
    for (const n of output) {
      const index = Math.min(buckets - 1, Math.floor(((n - stats.low) * buckets) / span));
      counts[index] += 1;
    }
    return counts.map((bucketCount, i) => {
      const from = stats.low + Math.floor((i * span) / buckets);
      const to = stats.low + Math.floor(((i + 1) * span) / buckets) - 1;
      return {
        key: `${from}-${to}`,
        label: `${from}–${to}`,
        count: bucketCount,
        percent: (bucketCount / output.length) * 100,
      };
    });
  }, [output, stats]);

  // Sorting is applied to the displayed list as well, so the chips always
  // describe the order actually on screen.
  const ordered = useMemo(() => {
    if (sort === "none") return output;
    const copy = [...output];
    copy.sort((a, b) => (sort === "asc" ? a - b : b - a));
    return copy;
  }, [output, sort]);

  const joined = ordered.join(", ");
  const sortedLabel = sort === "none" ? "unsorted" : sort === "asc" ? "ascending" : "descending";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Random number actions">
        <div className="wbGroup">
          <span className="wbLabel">Sort</span>
          <SegmentedControl options={SORTS} value={sort} onChange={setSort} ariaLabel="Sort order" />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={generate}>
            <Icon name="dice" size={15} /> Generate
          </button>
          <CopyButton text={joined} label="Copy all" />
        </div>
        <div className="wbGroup">
          <label className="wbSwitch" htmlFor="rn-unique">
            <input
              id="rn-unique"
              type="checkbox"
              checked={unique}
              onChange={(e) => resetWith(() => setUnique(e.target.checked))}
            />
            Unique values
          </label>
        </div>
        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setOutput([]);
              setError(null);
            }}
            disabled={output.length === 0}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        {output.length === 0 ? (
          <span className="wbChip">No numbers generated yet</span>
        ) : (
          <>
            <span className="wbChip wbChipOk">
              {output.length.toLocaleString()} number{output.length === 1 ? "" : "s"}
            </span>
            <span className="wbChip">
              range {min}–{max}
            </span>
            <span className="wbChip">{sortedLabel}</span>
            <span className="wbChip">{unique ? "no repeats" : "repeats allowed"}</span>
            <span className="wbChip">whole numbers only</span>
          </>
        )}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="sigma" size={14} /> Range and count
          </>
        }
        rightTitle={
          <>
            <Icon name="chart" size={14} /> Result
          </>
        }
        leftHint="inclusive bounds"
        rightActions={
          output.length > 0 ? (
            <div className="flex items-center gap-2">
              <span className="wbHint">{output.length.toLocaleString()} values</span>
              <button type="button" className="wbBtn" onClick={generate}>
                Regenerate
              </button>
            </div>
          ) : undefined
        }
        left={
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="rn-min" className="text-[0.82rem] font-semibold text-ink">
                  Minimum
                </label>
                <input
                  id="rn-min"
                  className="input tabular-nums"
                  type="number"
                  inputMode="numeric"
                  value={min}
                  onChange={(e) => resetWith(() => setMin(Number(e.target.value) || 0))}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="rn-max" className="text-[0.82rem] font-semibold text-ink">
                  Maximum
                </label>
                <input
                  id="rn-max"
                  className="input tabular-nums"
                  type="number"
                  inputMode="numeric"
                  value={max}
                  onChange={(e) => resetWith(() => setMax(Number(e.target.value) || 0))}
                />
              </div>
            </div>

            <SliderField
              id="rn-count"
              label="How many numbers"
              value={count}
              min={1}
              max={10000}
              onChange={(v) => resetWith(() => setCount(v))}
              format={(v) => v.toLocaleString()}
              hint="Slide for a rough count, or type an exact value below."
            />

            <div className="flex flex-col gap-1">
              <label htmlFor="rn-count-exact" className="text-[0.82rem] font-semibold text-ink">
                Exact count (1–10,000)
              </label>
              <input
                id="rn-count-exact"
                className="input tabular-nums"
                type="number"
                inputMode="numeric"
                min="1"
                max="10000"
                value={count}
                onChange={(e) => resetWith(() => setCount(Number(e.target.value) || 1))}
              />
            </div>

            <p className="wbHint">
              Both bounds are inclusive. With “unique values” on, the range must contain at least as many whole numbers as
              the count you ask for.
            </p>
          </div>
        }
        right={
          output.length === 0 ? (
            <div className="wbPaneBody p-3">
              <div className="wbEmpty">
                <Icon name="dice" size={22} />
                <span>Set a range and press Generate to see the numbers.</span>
              </div>
            </div>
          ) : (
            <div className="wbPaneBody">
              <pre
                className="max-h-[320px] overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-[0.82rem] leading-relaxed text-ink"
                aria-live="polite"
              >
                {joined}
              </pre>
            </div>
          )
        }
      />

      {stats && (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard emphasis label="Lowest" value={stats.low.toLocaleString()} hint="Smallest value generated" />
            <StatCard label="Highest" value={stats.high.toLocaleString()} hint="Largest value generated" />
            <StatCard
              label="Mean"
              value={Number(stats.mean.toFixed(2)).toLocaleString()}
              hint="Sum ÷ count, from these numbers only"
            />
            <StatCard
              label="Distinct values"
              value={stats.distinct.toLocaleString()}
              hint={stats.distinct === output.length ? "Every value is different" : `${output.length - stats.distinct} repeat(s)`}
            />
          </div>

          {histogram && (
            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="chart" size={14} /> Distribution
                </span>
                <span className="wbHint">share of the {output.length.toLocaleString()} values per bucket</span>
              </div>
              <div className="wbPaneBody grid gap-2 p-3 sm:grid-cols-2">
                {histogram.map((bucket) => (
                  <MeterBar
                    key={bucket.key}
                    value={bucket.percent}
                    tone={bucket.count === 0 ? "warning" : "action"}
                    label={`${bucket.label} · ${bucket.count}`}
                    showValue
                    height={8}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <p className="wbHint">
        Numbers come from crypto.getRandomValues with rejection sampling, so there is no modulo bias. The range is min…max inclusive
        and every value is a whole number; this generator does not produce decimals. Generation happens entirely in this
        tab, so nothing is sent anywhere.
      </p>
    </div>
  );
}
