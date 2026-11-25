"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { htmlFormat } from "@/lib/tools/minify.logic";
import { CopyButton, DualPane, SegmentedControl, StatCard } from "../shared/Workbench";

const SAMPLE = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Acme</title></head>
<body><main class="page"><h1>Hello</h1><p>Format me, one tag per line.</p></main></body>
</html>`;

type Indent = "2" | "4";

export function HtmlFormatter() {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState<Indent>("2");

  const outcome = useMemo<{ output: string; error: string | null }>(() => {
    if (input.trim() === "") return { output: "", error: null };
    try {
      return { output: htmlFormat(input, Number(indent)), error: null };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input, indent]);

  const bytesIn = useMemo(() => new TextEncoder().encode(input).length, [input]);
  const bytesOut = useMemo(() => new TextEncoder().encode(outcome.output).length, [outcome.output]);
  const linesOut = outcome.output === "" ? 0 : outcome.output.split("\n").length;
  const tagCount = (outcome.output.match(/<[A-Za-z!/]/g) ?? []).length;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="HTML formatter actions">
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
            <Icon name="alignLeft" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <CopyButton text={outcome.output} label="Copy result" copiedLabel="Copied" />
        </div>
      </div>

      <div className="wbChips">
        {outcome.error ? (
          <span className="wbChip wbChipBad">✕ Couldn't format</span>
        ) : outcome.output ? (
          <span className="wbChip wbChipOk">✓ Formatted</span>
        ) : (
          <span className="wbChip">Waiting for HTML</span>
        )}
        {input !== "" && <span className="wbChip">{bytesIn.toLocaleString()} bytes in</span>}
        {outcome.output && (
          <>
            <span className="wbChip">{bytesOut.toLocaleString()} bytes out</span>
            <span className="wbChip">{linesOut.toLocaleString()} lines</span>
            <span className="wbChip">{tagCount.toLocaleString()} tags</span>
            <span className="wbChip">{indent}-space indent</span>
          </>
        )}
        {outcome.error && <span className="wbChip wbChipBad">markup error</span>}
      </div>

      {outcome.error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {outcome.error}
        </p>
      )}

      {outcome.output && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Input size" value={`${bytesIn.toLocaleString()} B`} hint={input === "" ? "empty" : "Raw markup"} />
          <StatCard
            emphasis
            label="Output size"
            value={`${bytesOut.toLocaleString()} B`}
            hint={`${Math.max(0, bytesOut - bytesIn).toLocaleString()} B added by indentation`}
          />
          <StatCard label="Lines" value={linesOut.toLocaleString()} hint="One tag per line" />
          <StatCard label="Tags" value={tagCount.toLocaleString()} hint="Opening, closing and comments" />
        </div>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="alignLeft" size={14} /> HTML in
          </>
        }
        rightTitle={
          <>
            <Icon name="code" size={14} /> Formatted HTML
          </>
        }
        leftHint={input === "" ? "empty" : `${bytesIn.toLocaleString()} bytes`}
        rightHint={outcome.output ? `${linesOut.toLocaleString()} lines` : "—"}
        rightActions={outcome.output ? <CopyButton text={outcome.output} label="Copy" /> : undefined}
        left={
          <div className="wbPaneBody">
            <textarea
              id="hf-input"
              className="wbArea"
              spellCheck={false}
              aria-label="HTML to format"
              placeholder="<div><p>Hello</p></div>"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        }
        right={
          <div className="wbPaneBody">
            {outcome.output ? (
              <pre className="wbCode" aria-label="Formatted HTML" aria-live="polite">
                {outcome.output}
              </pre>
            ) : (
              <div className="wbEmpty">
                <Icon name="alignLeft" size={22} />
                <span>
                  {input.trim() === ""
                    ? "Paste HTML on the left and the indented version appears here."
                    : "The formatted markup appears once the input is processed."}
                </span>
              </div>
            )}
          </div>
        }
      />

      <p className="wbHint">
        One tag per line with nested indentation. Void elements (br, img, input…) and self-closing tags do not open a
        level, and quoted attribute values may contain &gt; without breaking the markup. Contents of pre and script are
        re-wrapped like any other text node, so check those blocks after formatting. Everything runs in this tab. Nothing
        is uploaded.
      </p>
    </div>
  );
}
