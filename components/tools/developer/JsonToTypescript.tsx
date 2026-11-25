"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { downloadBlob } from "../shared/canvas";
import { jsonToTypeScript } from "@/lib/tools/json2ts.logic";
import { CopyButton, SegmentedControl, StatCard } from "../shared/Workbench";

const SAMPLE = `{
  "id": 42,
  "name": "Ada Lovelace",
  "admin": true,
  "tags": ["math", "code"],
  "address": {
    "city": "London",
    "postcode": "EC1A"
  },
  "orders": [
    { "id": 1, "total": 29.99 },
    { "id": 2 }
  ]
}`;

type Indent = "2" | "4";

/**
 * JSON to TypeScript — converts live on every keystroke. Nested objects
 * become their own interfaces, keys missing from some array elements become
 * optional, and mixed arrays become union types (all handled in the tested
 * logic module).
 */
export function JsonToTypescript() {
  const [input, setInput] = useState(SAMPLE);
  const [rootName, setRootName] = useState("Root");
  const [indent, setIndent] = useState<Indent>("2");

  const { output, error } = useMemo(() => {
    if (input.trim() === "") return { output: null as string | null, error: null as string | null };
    try {
      return { output: jsonToTypeScript(input, { rootName, indent: Number(indent) }), error: null };
    } catch (e) {
      return { output: null, error: (e as Error).message };
    }
  }, [input, rootName, indent]);

  const interfaces = output ? (output.match(/export interface\s+\w+/g) ?? []).length : 0;
  const lines = output ? output.split("\n").length : 0;

  function download() {
    if (!output) return;
    const base = (rootName.trim() || "types").replace(/[^A-Za-z0-9_-]+/g, "-").toLowerCase() || "types";
    downloadBlob(new Blob([output], { type: "text/plain;charset=utf-8" }), `${base}.ts`);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="JSON to TypeScript actions">
        <div className="wbGroup">
          <span className="wbLabel">Indent</span>
          <SegmentedControl<Indent>
            ariaLabel="Indent width"
            value={indent}
            onChange={setIndent}
            options={[
              { value: "2", label: "2 spaces" },
              { value: "4", label: "4 spaces" },
            ]}
          />
        </div>
        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn"
            onClick={() => {
              setInput(SAMPLE);
              setRootName("Root");
            }}
          >
            <Icon name="star" size={15} /> Load sample
          </button>
          <CopyButton text={output ?? ""} label="Copy TypeScript" className="wbBtn wbBtnPrimary" />
          <button type="button" className="wbBtn" onClick={download} disabled={!output}>
            <Icon name="file" size={15} /> Download .ts
          </button>
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => setInput("")}
            disabled={input === ""}
          >
            <Icon name="close" size={15} /> Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        {output ? (
          <>
            <span className="wbChip wbChipOk">{interfaces} interface{interfaces === 1 ? "" : "s"}</span>
            <span className="wbChip">{lines} lines</span>
            <span className="wbChip">{output.length.toLocaleString()} characters</span>
            <span className="wbChip">root {rootName.trim() || "Root"}</span>
          </>
        ) : (
          <span className="wbChip">paste JSON to generate interfaces live</span>
        )}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="braces" size={14} /> JSON input
            </span>
            <span className="wbHint">{input.length.toLocaleString()} chars</span>
          </div>
          <div className="wbPaneBody">
            <textarea
              id="j2ts-in"
              aria-label="JSON input"
              className="wbArea"
              spellCheck={false}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='{ "id": 1, "name": "Ada" }'
            />
          </div>
          <div className="border-t border-line p-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="j2ts-root" className="text-[0.82rem] font-semibold text-ink">
                Root interface name
              </label>
              <input
                id="j2ts-root"
                className="input mono"
                type="text"
                autoCapitalize="off"
                spellCheck={false}
                value={rootName}
                onChange={(e) => setRootName(e.target.value)}
                placeholder="Root"
              />
              <p className="text-[0.72rem] leading-snug text-muted">
                Converted to PascalCase — <code className="mono">api response</code> becomes{" "}
                <code className="mono">ApiResponse</code>.
              </p>
            </div>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="type" size={14} /> TypeScript interfaces
            </span>
            <span className="wbHint">{output ? "generated" : "read-only"}</span>
          </div>
          <div className="wbPaneBody">
            {output ? (
              <textarea
                id="j2ts-out"
                aria-label="Generated TypeScript interfaces"
                className="wbArea"
                readOnly
                aria-live="polite"
                value={output}
              />
            ) : (
              <div className="wbEmpty">
                <Icon name="type" size={22} />
                <span>{error ? "Fix the JSON on the left to see the output." : "Paste JSON to generate interfaces."}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {output && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard emphasis label="Interfaces" value={String(interfaces)} hint="One per object shape" />
          <StatCard label="Lines" value={String(lines)} hint={`${indent}-space indent`} />
          <StatCard label="Characters" value={output.length.toLocaleString()} hint="Ready to paste into a .ts file" />
          <StatCard label="Root type" value={rootName.trim() || "Root"} hint="Renamed to PascalCase" />
        </div>
      )}

      <p className="wbHint">
        Nested objects become their own interfaces; keys missing from some objects in an array become optional
        (<code className="mono">?</code>); mixed arrays become union types. Numeric-looking strings stay{" "}
        <code className="mono">string</code> — the tool never guesses that{" "}
        <code className="mono">&quot;42&quot;</code> is a number. Generation runs locally in this tab.
      </p>
    </div>
  );
}
