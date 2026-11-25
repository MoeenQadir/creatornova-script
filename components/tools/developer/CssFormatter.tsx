"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { DEFAULT_CSS_OPTIONS, cssStats, formatCss } from "@/lib/tools/cssformat.logic";
import { downloadBlob } from "../shared/canvas";
import { CopyButton, DualPane, SegmentedControl, StatCard } from "../shared/Workbench";

const SAMPLE = `@charset "utf-8";
:root{--brand:#0a7;--gap:8px}
.card,.panel>.title{margin:0 auto;padding:var(--gap) 16px;background:url("img/bg.png") no-repeat;color:#222}
.card:hover{box-shadow:0 2px 6px rgba(0,0,0,.2)}
@media (max-width:600px){.card{padding:8px;margin:0}.panel{display:none}}
/* footer */
footer a::after{content:"; }"}`;

type Indent = "2" | "4" | "tab";

export function CssFormatter() {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState<Indent>("2");
  const [splitSelectors, setSplitSelectors] = useState(DEFAULT_CSS_OPTIONS.splitSelectors);
  const [blankLines, setBlankLines] = useState(DEFAULT_CSS_OPTIONS.blankLines);

  const outcome = useMemo(() => {
    if (input.trim() === "") return { output: "", warnings: [] as string[] };
    return formatCss(input, { indent: indent === "tab" ? "tab" : indent === "4" ? 4 : 2, splitSelectors, blankLines });
  }, [input, indent, splitSelectors, blankLines]);

  const bytesIn = useMemo(() => new TextEncoder().encode(input).length, [input]);
  const bytesOut = useMemo(() => new TextEncoder().encode(outcome.output).length, [outcome.output]);
  const linesOut = outcome.output === "" ? 0 : outcome.output.split("\n").length - 1;
  const stats = useMemo(() => cssStats(input, outcome.output), [input, outcome.output]);

  function download() {
    if (!outcome.output) return;
    downloadBlob(new Blob([outcome.output], { type: "text/css" }), "formatted.css");
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="CSS formatter options">
        <div className="wbGroup">
          <span className="wbLabel">Indent</span>
          <SegmentedControl<Indent>
            ariaLabel="Indent width"
            value={indent}
            onChange={setIndent}
            options={[
              { value: "2", label: "2 spaces" },
              { value: "4", label: "4 spaces" },
              { value: "tab", label: "Tab" },
            ]}
          />
        </div>

        <div className="wbGroup flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[0.88rem] font-semibold">
            <input type="checkbox" checked={splitSelectors} onChange={(e) => setSplitSelectors(e.target.checked)} />
            One selector per line
          </label>
          <label className="flex items-center gap-2 text-[0.88rem] font-semibold">
            <input type="checkbox" checked={blankLines} onChange={(e) => setBlankLines(e.target.checked)} />
            Blank line between rules
          </label>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Actions</span>
          <button type="button" className="wbBtn" onClick={() => setInput(SAMPLE)}>
            <Icon name="alignLeft" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <CopyButton text={outcome.output} label="Copy result" copiedLabel="Copied" />
          <button type="button" className="wbBtn" onClick={download} disabled={!outcome.output}>
            <Icon name="hardDrive" size={15} /> Download .css
          </button>
        </div>
      </div>

      <div className="wbChips">
        {outcome.output ? (
          outcome.warnings.length > 0 ? (
            <span className="wbChip wbChipWarn">Formatted with {outcome.warnings.length} warning{outcome.warnings.length === 1 ? "" : "s"}</span>
          ) : (
            <span className="wbChip wbChipOk">✓ Formatted</span>
          )
        ) : (
          <span className="wbChip">Waiting for CSS</span>
        )}
        {input !== "" && <span className="wbChip">{bytesIn.toLocaleString()} bytes in</span>}
        {outcome.output && <span className="wbChip">{bytesOut.toLocaleString()} bytes out</span>}
      </div>

      {outcome.warnings.length > 0 && (
        <ul className="list-disc pl-5 text-[0.82rem] font-semibold text-warning" role="status">
          {outcome.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}

      {outcome.output && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Input size" value={`${bytesIn.toLocaleString()} B`} hint="Raw stylesheet" />
          <StatCard
            emphasis
            label="Output size"
            value={`${bytesOut.toLocaleString()} B`}
            hint={bytesOut >= bytesIn ? `${(bytesOut - bytesIn).toLocaleString()} B added by spacing` : `${(bytesIn - bytesOut).toLocaleString()} B smaller`}
          />
          <StatCard label="Lines" value={linesOut.toLocaleString()} hint="One declaration per line" />
          <StatCard label="Rules and declarations" value={`${stats.rules.toLocaleString()} / ${stats.declarations.toLocaleString()}`} hint="Blocks and property lines" />
        </div>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="alignLeft" size={14} /> CSS in
          </>
        }
        rightTitle={
          <>
            <Icon name="code" size={14} /> Formatted CSS
          </>
        }
        leftHint={input === "" ? "empty" : `${bytesIn.toLocaleString()} bytes`}
        rightHint={outcome.output ? `${linesOut.toLocaleString()} lines` : "—"}
        rightActions={outcome.output ? <CopyButton text={outcome.output} label="Copy" /> : undefined}
        left={
          <div className="wbPaneBody">
            <textarea
              id="cf-input"
              className="wbArea"
              spellCheck={false}
              aria-label="CSS to format"
              placeholder=".card{margin:0;padding:8px}"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        }
        right={
          <div className="wbPaneBody">
            {outcome.output ? (
              <pre className="wbCode" aria-label="Formatted CSS" aria-live="polite">
                {outcome.output}
              </pre>
            ) : (
              <div className="wbEmpty">
                <Icon name="code" size={22} />
                <span>{input.trim() === "" ? "Paste CSS on the left and the readable version appears here." : "The formatted stylesheet appears once the input is processed."}</span>
              </div>
            )}
          </div>
        }
      />

      <p className="wbHint">
        Each declaration goes on its own line with consistent spacing, and nested rules, media queries and @supports blocks are indented. Strings, comments and url(...) values are kept exactly as written, so a semicolon or brace inside quotes never breaks the layout. The formatter reads structure only: it does not reorder properties, add missing semicolons or fix mistakes in your CSS. Everything runs in this tab and nothing is uploaded.
      </p>
    </div>
  );
}
