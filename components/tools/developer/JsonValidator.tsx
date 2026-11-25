"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { parseJson } from "@/lib/tools/json.logic";
import { CopyButton, DualPane, SegmentedControl, StatCard } from "../shared/Workbench";

const SAMPLE = `{
  "name": "Acme",
  "version": "2.0.0",
  "browserFirst": true,
  "signupRequired": false,
  "categories": ["calculators", "text", "developer", "generators"],
  "limits": { "maxUploadMb": 50, "retentionHours": 0 },
  "owner": { "email": "contact@example.com", "country": null }
}`;

type Indent = "2" | "4";

export function JsonValidator() {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState<Indent>("2");

  const parsed = useMemo(() => (input.trim() === "" ? null : parseJson(input)), [input]);

  const pretty = useMemo(() => {
    if (!parsed || !parsed.valid) return "";
    return JSON.stringify(parsed.value, null, Number(indent));
  }, [parsed, indent]);

  const stats = parsed && parsed.valid ? parsed.stats : null;
  const bytes = useMemo(() => new TextEncoder().encode(input).length, [input]);
  const prettyBytes = useMemo(() => new TextEncoder().encode(pretty).length, [pretty]);
  const lines = input === "" ? 0 : input.split("\n").length;
  const leaves = stats ? stats.strings + stats.numbers + stats.booleans + stats.nulls : 0;

  const statusChip =
    parsed === null ? (
      <span className="wbChip">Waiting for JSON</span>
    ) : parsed.valid ? (
      <span className="wbChip wbChipOk">✓ Valid JSON</span>
    ) : (
      <span className="wbChip wbChipBad">✕ Invalid JSON</span>
    );

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="JSON validator actions">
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
          <span className="wbLabel">Actions</span>
          <button type="button" className="wbBtn" onClick={() => setInput(SAMPLE)}>
            <Icon name="braces" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <CopyButton text={pretty} label="Copy formatted" copiedLabel="Copied" />
        </div>
      </div>

      <div className="wbChips">
        {statusChip}
        {parsed && !parsed.valid && <span className="wbChip wbChipBad">{parsed.position ?? "syntax error"}</span>}
        {input !== "" && <span className="wbChip">{bytes.toLocaleString()} bytes in</span>}
        {input !== "" && <span className="wbChip">{lines.toLocaleString()} lines</span>}
        {stats && <span className="wbChip">depth {stats.maxDepth}</span>}
        {stats && <span className="wbChip">{stats.keys.toLocaleString()} keys</span>}
        {stats && (
          <span className="wbChip">
            {stats.objects} objects · {stats.arrays} arrays
          </span>
        )}
        {stats && <span className="wbChip">{leaves.toLocaleString()} leaf values</span>}
        {pretty && <span className="wbChip">{prettyBytes.toLocaleString()} bytes out</span>}
      </div>

      {parsed && !parsed.valid && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-3" role="alert">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-[0.88rem] text-danger">This JSON can't be parsed</strong>
            {parsed.position && <span className="wbChip wbChipBad">{parsed.position}</span>}
          </div>
          <p className="mt-1 break-words font-mono text-[0.8rem] leading-relaxed text-ink">{parsed.error}</p>
          <p className="mt-1 text-[0.78rem] text-muted">
            The message above is the browser's own parser output, so it points at the exact character it rejected.
          </p>
        </div>
      )}

      {stats && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            emphasis
            label="Input size"
            value={`${bytes.toLocaleString()} B`}
            hint={`${lines.toLocaleString()} line${lines === 1 ? "" : "s"}`}
          />
          <StatCard label="Nesting depth" value={stats.maxDepth} hint="1 is a flat object or array" />
          <StatCard
            label="Keys"
            value={stats.keys.toLocaleString()}
            hint={`${stats.objects} object${stats.objects === 1 ? "" : "s"} · ${stats.arrays} array${stats.arrays === 1 ? "" : "s"}`}
          />
          <StatCard
            label="Leaf values"
            value={leaves.toLocaleString()}
            hint={`${stats.strings} strings · ${stats.numbers} numbers · ${stats.nulls} nulls`}
          />
        </div>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="braces" size={14} /> JSON to validate
          </>
        }
        rightTitle={
          <>
            <Icon name="code" size={14} /> Pretty-printed
          </>
        }
        leftHint="checked as you type"
        rightHint={pretty ? `${pretty.split("\n").length.toLocaleString()} lines` : "—"}
        rightActions={pretty ? <CopyButton text={pretty} label="Copy" /> : undefined}
        left={
          <div className="wbPaneBody">
            <textarea
              id="jv-input"
              className="wbArea"
              spellCheck={false}
              aria-label="JSON to validate"
              placeholder={'{"paste":"your JSON here"} — validation runs on every keystroke'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        }
        right={
          <div className="wbPaneBody">
            {pretty ? (
              <pre className="wbCode" aria-label="Pretty-printed JSON" aria-live="polite">
                {pretty}
              </pre>
            ) : (
              <div className="wbEmpty">
                <Icon name="braces" size={22} />
                <span>
                  {parsed === null
                    ? "Paste JSON on the left. The formatted version appears here once it parses."
                    : "Fix the error above and the pretty-printed JSON will appear here."}
                </span>
              </div>
            )}
          </div>
        }
      />

      <p className="wbHint">
        Everything runs in this tab. Nothing is uploaded. Validation uses the browser's built-in JSON parser, and the
        formatted output is only produced when the document is valid, so you can copy it straight into a config file.
      </p>
    </div>
  );
}
