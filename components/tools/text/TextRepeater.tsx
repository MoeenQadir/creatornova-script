"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { REPEAT_MAX_COUNT, repeatProblem, repeatText, type RepeatSeparator } from "@/lib/tools/textrepeat.logic";
import { downloadBlob } from "../shared/canvas";
import { NumberField, num } from "../shared/Fields";
import { CopyButton, StatCard } from "../shared/Workbench";

const PREVIEW_CHARS = 20_000;
const SEPARATORS: { value: RepeatSeparator; label: string }[] = [
  { value: "none", label: "Nothing (run together)" },
  { value: "space", label: "A space" },
  { value: "newline", label: "A new line" },
  { value: "blank-line", label: "A blank line" },
  { value: "comma", label: "A comma and space" },
  { value: "custom", label: "Custom text" },
];

export function TextRepeater() {
  const [input, setInput] = useState("");
  const [count, setCount] = useState("5");
  const [separator, setSeparator] = useState<RepeatSeparator>("newline");
  const [custom, setCustom] = useState(" | ");
  const [numbered, setNumbered] = useState(false);

  const opts = useMemo(() => ({ count: Math.trunc(num(count)), separator, custom, numbered }), [count, separator, custom, numbered]);
  const outcome = useMemo(() => {
    if (input === "") return { output: "", error: null as string | null };
    const error = repeatProblem(input, opts);
    return error ? { output: "", error } : { output: repeatText(input, opts), error: null };
  }, [input, opts]);

  const { output, error } = outcome;
  const lines = output === "" ? 0 : output.split("\n").length;
  const words = output.trim() === "" ? 0 : output.trim().split(/\s+/).length;
  const truncated = output.length > PREVIEW_CHARS;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Text repeater options">
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setInput("Hello world")}>
            <Icon name="alignLeft" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={output} label="Copy result" copiedLabel="Copied" />
          <button type="button" className="wbBtn" disabled={output === ""} onClick={() => downloadBlob(new Blob([output], { type: "text/plain;charset=utf-8" }), "repeated-text.txt")}>
            <Icon name="hardDrive" size={15} /> Download .txt
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <NumberField id="tr-count" label="Repeat how many times" value={count} onChange={setCount} min={1} step={1} hint={`Up to ${REPEAT_MAX_COUNT.toLocaleString("en-US")}`} />
        <div className="flex flex-col gap-1">
          <label htmlFor="tr-sep" className="text-[0.82rem] font-semibold text-ink">
            Put between copies
          </label>
          <select id="tr-sep" className="input" value={separator} onChange={(e) => setSeparator(e.target.value as RepeatSeparator)}>
            {SEPARATORS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        {separator === "custom" && (
          <div className="flex flex-col gap-1">
            <label htmlFor="tr-custom" className="text-[0.82rem] font-semibold text-ink">
              Custom separator
            </label>
            <input id="tr-custom" className="input" value={custom} onChange={(e) => setCustom(e.target.value)} spellCheck={false} />
            <p className="text-[0.74rem] leading-snug text-muted">Use \n for a new line and \t for a tab</p>
          </div>
        )}
        <label className="flex items-center gap-2 self-end pb-2 text-[0.88rem] font-semibold">
          <input type="checkbox" checked={numbered} onChange={(e) => setNumbered(e.target.checked)} />
          Number each copy (1. 2. 3.)
        </label>
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      {output && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
          <StatCard emphasis label="Copies" value={opts.count.toLocaleString("en-US")} hint="Times your text is repeated" />
          <StatCard label="Characters" value={output.length.toLocaleString("en-US")} hint="In the finished text" />
          <StatCard label="Words" value={words.toLocaleString("en-US")} hint="Separated by spaces" />
          <StatCard label="Lines" value={lines.toLocaleString("en-US")} hint="Separated by line breaks" />
        </div>
      )}

      <div className="wbGrid">
        <div className="wbPane min-w-0">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="alignLeft" size={14} /> Text to repeat
            </span>
            <span className="wbHint">{input === "" ? "empty" : `${input.length.toLocaleString("en-US")} characters`}</span>
          </div>
          <div className="wbPaneBody">
            <textarea id="tr-input" className="wbArea" spellCheck={false} aria-label="Text to repeat" placeholder="Type or paste the text you want repeated" value={input} onChange={(e) => setInput(e.target.value)} />
          </div>
        </div>
        <div className="wbPane min-w-0">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="copy" size={14} /> Result
            </span>
            <span className="wbHint">{truncated ? `showing the first ${PREVIEW_CHARS.toLocaleString("en-US")} characters` : output ? `${output.length.toLocaleString("en-US")} characters` : "—"}</span>
          </div>
          <div className="wbPaneBody">
            <textarea id="tr-output" className="wbArea" readOnly spellCheck={false} aria-label="Repeated text" placeholder="The repeated text appears here" value={truncated ? output.slice(0, PREVIEW_CHARS) : output} />
          </div>
        </div>
      </div>

      <p className="wbHint">
        Copy and Download always use the complete result, even when the preview shows only the first {PREVIEW_CHARS.toLocaleString("en-US")} characters. The tool stops at {REPEAT_MAX_COUNT.toLocaleString("en-US")} copies or 5 million characters, whichever comes first, so a very large request cannot freeze your browser tab. Everything runs in this tab and nothing is uploaded.
      </p>
    </div>
  );
}
