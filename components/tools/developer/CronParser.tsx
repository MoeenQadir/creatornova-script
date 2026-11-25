"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { describeCron, nextRuns, parseCron } from "@/lib/tools/cron.logic";
import { CopyButton, SegmentedControl, StatCard } from "../shared/Workbench";

const EXAMPLES = [
  { value: "weekdays", label: "Weekdays 09:00", expr: "0 9 * * MON-FRI" },
  { value: "quarter", label: "Every 15 min", expr: "*/15 * * * *" },
  { value: "monthly", label: "1st at midnight", expr: "0 0 1 * *" },
  { value: "sunday", label: "Sunday 03:30", expr: "30 3 * * SUN" },
] as const;

type ExampleId = (typeof EXAMPLES)[number]["value"];

const FIELDS: { key: "minute" | "hour" | "dom" | "month" | "dow"; label: string; min: number; max: number }[] = [
  { key: "minute", label: "Minute", min: 0, max: 59 },
  { key: "hour", label: "Hour", min: 0, max: 23 },
  { key: "dom", label: "Day of month", min: 1, max: 31 },
  { key: "month", label: "Month", min: 1, max: 12 },
  { key: "dow", label: "Day of week", min: 0, max: 6 },
];

/** A field covering its whole range reads as "any" instead of a long list. */
function fieldSummary(values: number[], min: number, max: number): string {
  if (values.length === max - min + 1) return "any";
  return values.join(", ");
}

function formatRun(d: Date): string {
  return d.toLocaleString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Human gap from now to a future run — computed from real timestamps only. */
function relative(date: Date, now: Date): string {
  const mins = Math.round((date.getTime() - now.getTime()) / 60000);
  if (mins < 1) return "in under a minute";
  if (mins < 60) return `in ${mins} minute${mins === 1 ? "" : "s"}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    const rem = mins % 60;
    return `in ${hours} h${rem > 0 ? ` ${rem} min` : ""}`;
  }
  const days = Math.floor(hours / 24);
  return `in ${days} day${days === 1 ? "" : "s"}`;
}

export function CronParser() {
  const [expression, setExpression] = useState("0 9 * * MON-FRI");
  const [example, setExample] = useState<ExampleId>("weekdays");
  // Next-run times depend on "now", so they are computed client-side only:
  // the page is statically generated and a build-time "now" would mismatch
  // the client on hydration.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);

  const parsed = useMemo(() => {
    const expr = expression.trim();
    if (expr === "") {
      return {
        fields: null,
        description: null as string | null,
        runs: [] as Date[],
        error: null as string | null,
      };
    }
    try {
      const fields = parseCron(expr);
      const description = describeCron(expr);
      const runs = now === null ? [] : nextRuns(expr, now, 5);
      return { fields, description, runs, error: null };
    } catch (e) {
      return { fields: null, description: null, runs: [], error: (e as Error).message };
    }
  }, [expression, now]);

  function loadExample(id: ExampleId) {
    const ex = EXAMPLES.find((x) => x.value === id);
    if (!ex) return;
    setExample(id);
    setExpression(ex.expr);
  }

  const nextGap =
    parsed.runs.length > 1 ? parsed.runs[1].getTime() - parsed.runs[0].getTime() : null;

  const gapLabel =
    nextGap === null
      ? "—"
      : nextGap < 60000
        ? `${Math.round(nextGap / 1000)} s`
        : nextGap < 3600000
          ? `${Math.round(nextGap / 60000)} min`
          : nextGap < 86400000
            ? `${Math.round(nextGap / 3600000)} h`
            : `${Math.round(nextGap / 86400000)} days`;

  const summary =
    parsed.description && parsed.runs.length > 0
      ? [
          parsed.description,
          "",
          "Next runs:",
          ...parsed.runs.map((d, i) => `${i + 1}. ${formatRun(d)}`),
        ].join("\n")
      : (parsed.description ?? "");

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Cron actions">
        <div className="wbGroup">
          <span className="wbLabel">Examples</span>
          <SegmentedControl
            ariaLabel="Cron example"
            value={example}
            onChange={loadExample}
            options={EXAMPLES.map((x) => ({ value: x.value, label: x.label }))}
          />
        </div>
        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn"
            title="Recalculate from the current clock"
            onClick={() => setNow(new Date())}
          >
            <Icon name="clock" size={15} /> Recalculate
          </button>
          <CopyButton text={summary} label="Copy schedule" />
        </div>
      </div>

      <div className="wbChips">
        {parsed.description ? (
          <>
            <span className="wbChip wbChipOk">{parsed.description}</span>
            {parsed.runs.length > 0 && (
              <span className="wbChip">
                next run {relative(parsed.runs[0], now ?? new Date())}
              </span>
            )}
            <span className="wbChip">5 fields · local time</span>
          </>
        ) : (
          <span className="wbChip">minute hour day-of-month month day-of-week</span>
        )}
      </div>

      {parsed.error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {parsed.error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="clock" size={14} /> Expression
            </span>
            <span className="wbHint">5 fields or an @macro</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="cron-expr" className="text-[0.82rem] font-semibold text-ink">
                Cron expression
              </label>
              <input
                id="cron-expr"
                className="input mono"
                type="text"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="e.g. 0 9 * * MON-FRI"
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
              />
            </div>
            <p className="text-[0.74rem] leading-snug text-muted">
              Use <code className="mono">*</code> for any, <code className="mono">*/n</code> for steps,{" "}
              <code className="mono">1-5</code> for ranges and <code className="mono">MON-FRI</code> for
              weekday names. <code className="mono">@daily</code>, <code className="mono">@hourly</code> and
              the other macros also work.
            </p>

            {parsed.fields && (
              <div className="overflow-x-auto">
                <table className="wbTable">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Allowed</th>
                      <th>Values</th>
                    </tr>
                  </thead>
                  <tbody>
                    {FIELDS.map((f) => (
                      <tr key={f.key}>
                        <td className="font-semibold">{f.label}</td>
                        <td className="text-muted">
                          {f.min}–{f.max}
                        </td>
                        <td className="mono text-[0.76rem]">
                          {fieldSummary(parsed.fields![f.key], f.min, f.max)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="calendar" size={14} /> Next runs
            </span>
            <span className="wbHint">your local time</span>
          </div>
          <div className="wbPaneBody p-3">
            {!parsed.fields ? (
              <div className="wbEmpty">
                <Icon name="calendar" size={22} />
                <span>Type an expression to see when it fires next.</span>
              </div>
            ) : parsed.runs.length === 0 ? (
              <div className="wbEmpty">
                <Icon name="clock" size={22} />
                <span>Calculating from the current clock…</span>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="rounded-lg border border-action/40 bg-action/5 p-3">
                  <div className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">Plain English</div>
                  <div className="text-[1.05rem] font-semibold leading-snug text-ink">{parsed.description}</div>
                </div>
                <ol className="flex flex-col gap-1.5">
                  {parsed.runs.map((d, i) => (
                    <li
                      key={d.toISOString()}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line px-2.5 py-1.5"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-canvas text-[0.7rem] font-bold text-muted">
                          {i + 1}
                        </span>
                        <span className="text-[0.82rem] font-semibold break-words tabular-nums text-ink">
                          {formatRun(d)}
                        </span>
                      </span>
                      <span className="shrink-0 text-[0.72rem] font-semibold text-muted">
                        {now ? relative(d, now) : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>

      {parsed.fields && parsed.runs.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-3">
          <StatCard
            emphasis
            label="Next run"
            value={formatRun(parsed.runs[0])}
            hint={now ? relative(parsed.runs[0], now) : "Local time"}
            copyValue={parsed.runs[0].toISOString()}
          />
          <StatCard
            label="Following run"
            value={parsed.runs[1] ? formatRun(parsed.runs[1]) : "—"}
            hint="Second upcoming match"
          />
          <StatCard label="Gap between runs" value={gapLabel} hint="First two matches only" />
        </div>
      )}

      <p className="wbHint">
        The parser supports standard 5-field cron. When both day-of-month and day-of-week are restricted,
        either may match (the same OR rule Vixie cron uses). Next-run times are searched minute by minute
        in your browser; nothing is sent to a server.
      </p>
    </div>
  );
}
