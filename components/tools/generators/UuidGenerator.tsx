"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { formatUuidList, generateUuids, generateUuidsV7, inspectUuid, type UuidListFormat } from "@/lib/tools/uuid.logic";
import { downloadBlob } from "../shared/canvas";
import { CopyButton, DualPane, SegmentedControl, SliderField, useCopy } from "../shared/Workbench";

type Version = "4" | "7";

const LIST_FORMATS: { value: UuidListFormat; label: string }[] = [
  { value: "lines", label: "Lines" },
  { value: "json", label: "JSON" },
  { value: "sql", label: "SQL IN" },
  { value: "csv", label: "CSV" },
];

const VERSION_NOTES: Record<number, string> = {
  1: " (time and device)",
  3: " (name-based, MD5)",
  4: " (random)",
  5: " (name-based, SHA-1)",
  6: " (time-ordered, reordered v1)",
  7: " (time-ordered)",
  8: " (custom format)",
};

function CopyOne({ value }: { value: string }) {
  const { copied, copy } = useCopy();
  return (
    <button
      type="button"
      className="wbIconBtn shrink-0"
      aria-label={`Copy ${value}`}
      title="Copy this UUID"
      onClick={() => void copy(value)}
    >
      <Icon name={copied ? "check" : "copy"} size={14} />
    </button>
  );
}

export function UuidGenerator() {
  const [version, setVersion] = useState<Version>("4");
  const [count, setCount] = useState(5);
  const [output, setOutput] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uppercase, setUppercase] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [braces, setBraces] = useState(false);
  const [listFormat, setListFormat] = useState<UuidListFormat>("lines");
  const [probe, setProbe] = useState("");

  const generate = useCallback(() => {
    setError(null);
    try {
      setOutput(version === "7" ? generateUuidsV7(count) : generateUuids(count));
    } catch (e) {
      setOutput([]);
      setError(e instanceof Error ? e.message : "Could not generate UUIDs.");
    }
  }, [version, count]);

  // Ready-made IDs on arrival and when the version or count changes (after hydration only).
  useEffect(() => {
    generate();
  }, [generate]);

  const display = useMemo(
    () =>
      output.map((value) => {
        let next = uppercase ? value.toUpperCase() : value;
        if (!hyphens) next = next.replace(/-/g, "");
        return braces ? `{${next}}` : next;
      }),
    [output, uppercase, hyphens, braces],
  );

  const joined = formatUuidList(display, listFormat);
  const info = probe.trim() === "" ? null : inspectUuid(probe);

  function download() {
    if (display.length === 0) return;
    const ext = listFormat === "json" ? "json" : listFormat === "csv" ? "csv" : listFormat === "sql" ? "sql" : "txt";
    downloadBlob(new Blob([`${joined}\n`], { type: "text/plain;charset=utf-8" }), `uuids-v${version}.${ext}`);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="UUID actions">
        <div className="wbGroup">
          <span className="wbLabel">Version</span>
          <SegmentedControl<Version>
            ariaLabel="UUID version"
            value={version}
            onChange={setVersion}
            options={[
              { value: "4", label: "v4 random" },
              { value: "7", label: "v7 time-ordered" },
            ]}
          />
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Copy as</span>
          <SegmentedControl<UuidListFormat> ariaLabel="List format" value={listFormat} onChange={setListFormat} options={LIST_FORMATS} />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={generate}>
            <Icon name="rotateCw" size={15} /> New batch
          </button>
          <CopyButton text={joined} label="Copy all" className="wbBtn wbBtnPrimary" />
          <button type="button" className="wbBtn" onClick={download} disabled={display.length === 0}>
            <Icon name="download" size={15} /> Download
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip wbChipOk">
          {display.length} UUID{display.length === 1 ? "" : "s"}
        </span>
        <span className="wbChip">{version === "7" ? "version 7 · sorted by time" : "version 4 · 122 random bits"}</span>
        <span className="wbChip">{uppercase ? "UPPERCASE" : "lowercase"}</span>
        <span className="wbChip">{hyphens ? "hyphenated" : "no hyphens"}</span>
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="key" size={14} /> Options
          </>
        }
        rightTitle={
          <>
            <Icon name="hash" size={14} /> Your UUIDs
          </>
        }
        leftHint="updates as you change them"
        rightActions={<span className="wbHint">{display.length.toLocaleString()} values</span>}
        left={
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            <SliderField
              id="uuid-count"
              label="How many UUIDs"
              value={count}
              min={1}
              max={1000}
              onChange={setCount}
              format={(v) => v.toLocaleString()}
              hint="Between 1 and 1,000 at a time."
            />
            <div className="flex flex-col gap-2" role="group" aria-label="Format">
              <label className="wbSwitch" htmlFor="uuid-upper">
                <input id="uuid-upper" type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} />
                Uppercase letters
              </label>
              <label className="wbSwitch" htmlFor="uuid-hyphens">
                <input id="uuid-hyphens" type="checkbox" checked={hyphens} onChange={(e) => setHyphens(e.target.checked)} />
                Keep the 8-4-4-4-12 hyphens
              </label>
              <label className="wbSwitch" htmlFor="uuid-braces">
                <input id="uuid-braces" type="checkbox" checked={braces} onChange={(e) => setBraces(e.target.checked)} />
                Wrap in braces {"{ }"} (Windows GUID style)
              </label>
            </div>
            <p className="wbHint">
              {version === "7"
                ? "Version 7 starts with the current time in milliseconds, so new IDs sort after old ones. Databases such as PostgreSQL store them more compactly than random v4 IDs."
                : "Version 4 is fully random (122 bits from your browser's crypto engine). It is the default choice when order does not matter."}
            </p>
          </div>
        }
        right={
          <div className="wbPaneBody max-h-[420px] overflow-y-auto">
            <ul className="divide-y divide-line">
              {display.map((value, i) => (
                <li key={`${value}-${i}`} className="flex items-center justify-between gap-2 px-3 py-1.5">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="w-8 shrink-0 text-right text-[0.7rem] tabular-nums text-muted">{i + 1}</span>
                    <span className="min-w-0 break-all font-mono text-[0.78rem] text-ink">{value}</span>
                  </span>
                  <CopyOne value={value} />
                </li>
              ))}
            </ul>
          </div>
        }
      />

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="search" size={14} /> Inspect a UUID
          </span>
          <span className="wbHint">version, variant and creation time</span>
        </div>
        <div className="wbPaneBody flex flex-col gap-2 p-3">
          <label htmlFor="uuid-probe" className="text-[0.82rem] font-semibold text-ink">
            Paste any UUID or GUID
          </label>
          <input
            id="uuid-probe"
            className="input mono"
            spellCheck={false}
            autoComplete="off"
            placeholder="e.g. 0190f5d2-3c4b-7a8e-9f01-23456789abcd"
            value={probe}
            onChange={(e) => setProbe(e.target.value)}
          />
          {info &&
            (info.valid ? (
              <dl className="grid gap-x-6 gap-y-1 text-[0.84rem] sm:grid-cols-[auto_1fr]" aria-live="polite">
                <dt className="text-muted">Standard form</dt>
                <dd className="break-all font-mono">{info.normalized}</dd>
                {info.special ? (
                  <>
                    <dt className="text-muted">Type</dt>
                    <dd>{info.special === "nil" ? "Nil UUID (all zeros), used as an empty value" : "Max UUID (all ones), used as a sentinel"}</dd>
                  </>
                ) : (
                  <>
                    <dt className="text-muted">Version</dt>
                    <dd>
                      {info.version}
                      {VERSION_NOTES[info.version ?? 0] ?? ""}
                    </dd>
                    <dt className="text-muted">Variant</dt>
                    <dd>{info.variant}</dd>
                    {info.time && !Number.isNaN(info.time.getTime()) && (
                      <>
                        <dt className="text-muted">Created</dt>
                        <dd>
                          {info.time.toLocaleString()} <span className="text-muted">({info.time.toISOString()})</span>
                        </dd>
                      </>
                    )}
                  </>
                )}
              </dl>
            ) : (
              <p className="text-[0.82rem] font-semibold text-danger" role="alert">
                That is not a UUID. A UUID has 32 hexadecimal characters, usually written 8-4-4-4-12.
              </p>
            ))}
        </div>
      </div>

      <p className="wbHint">
        Generated entirely on your device from your browser&apos;s cryptographic random source, with no network request
        and no logging, so the IDs are safe for database keys and test data.
      </p>
    </div>
  );
}
