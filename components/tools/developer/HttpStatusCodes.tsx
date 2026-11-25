"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { GROUP_LABELS, HTTP_STATUS_CODES, searchStatuses, type StatusGroup } from "@/lib/tools/httpstatus.data";
import { SegmentedControl } from "../shared/Workbench";

const GROUPS: Array<{ value: StatusGroup | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "1xx", label: "1xx" },
  { value: "2xx", label: "2xx" },
  { value: "3xx", label: "3xx" },
  { value: "4xx", label: "4xx" },
  { value: "5xx", label: "5xx" },
  { value: "unofficial", label: "Other" },
];

const BADGE: Record<StatusGroup, string> = {
  "1xx": "bg-slate-100 text-slate-700",
  "2xx": "bg-emerald-50 text-emerald-700",
  "3xx": "bg-sky-50 text-sky-700",
  "4xx": "bg-amber-50 text-amber-800",
  "5xx": "bg-red-50 text-red-700",
  unofficial: "bg-violet-50 text-violet-700",
};

export function HttpStatusCodes() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<StatusGroup | "all">("all");
  const [open, setOpen] = useState<number | null>(null);

  const results = useMemo(() => searchStatuses(query, group), [query, group]);
  const single = results.length === 1 ? results[0].code : null;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="HTTP status code filters">
        <div className="wbGroup">
          <span className="wbLabel">Class</span>
          <SegmentedControl ariaLabel="Status code class" value={group} onChange={(v) => setGroup(v as StatusGroup | "all")} options={GROUPS} />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setOpen(null)} disabled={open === null}>
            Collapse
          </button>
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setQuery("");
              setGroup("all");
              setOpen(null);
            }}
            disabled={query === "" && group === "all"}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="search" size={14} /> Find a status code
          </span>
          <span className="wbHint">
            {results.length} of {HTTP_STATUS_CODES.length} shown
          </span>
        </div>
        <div className="wbPaneBody p-3">
          <label htmlFor="http-search" className="sr-only">
            Search by code or keyword
          </label>
          <input id="http-search" className="input w-full" placeholder="Type a code (404) or a word (redirect, timeout, cache)…" value={query} onChange={(e) => setQuery(e.target.value)} spellCheck={false} autoComplete="off" />
        </div>
      </div>

      {results.length === 0 ? (
        <div className="wbEmpty">
          <Icon name="search" size={22} />
          <span>No status code matches. Try a number such as 404, or a word such as redirect.</span>
        </div>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="HTTP status codes">
          {results.map((s) => {
            const isOpen = open === s.code || single === s.code;
            const panel = `status-${s.code}`;
            return (
              <li key={s.code} className="rounded-xl border border-line bg-white">
                <button type="button" className="flex w-full items-start gap-3 p-3 text-left" aria-expanded={isOpen} aria-controls={panel} onClick={() => setOpen(isOpen ? null : s.code)}>
                  <span className={`shrink-0 rounded-lg px-2 py-1 font-mono text-[0.95rem] font-bold tabular-nums ${BADGE[s.group]}`}>{s.code}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.95rem] font-semibold text-ink">{s.name}</span>
                    <span className="block text-[0.85rem] text-muted">{s.summary}</span>
                  </span>
                  <Icon name="chevronDown" size={16} />
                </button>
                {isOpen && (
                  <div id={panel} className="flex flex-col gap-2 border-t border-line p-3 text-[0.88rem] leading-relaxed">
                    <p>{s.detail}</p>
                    {s.fix && (
                      <p>
                        <strong>What to do: </strong>
                        {s.fix}
                      </p>
                    )}
                    <p className="text-[0.78rem] text-muted">
                      {GROUP_LABELS[s.group]}
                      {s.source ? ` · ${s.source}` : ""}
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="wbHint">
        Standard codes are defined in RFC 9110 and the RFCs listed beside each one. Unofficial codes come from nginx and Cloudflare. This is a reference only; it does not test any website.
      </p>
    </div>
  );
}
