"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { removeDuplicateLines, type DuplicateMode } from "@/lib/tools/lines.logic";
import { CopyButton, MeterBar, SegmentedControl, StatCard } from "../shared/Workbench";

const MODES: { key: DuplicateMode; label: string; hint: string }[] = [
  { key: "exact", label: "Exact match", hint: "Only identical lines are removed" },
  { key: "caseInsensitive", label: "Ignore case", hint: "Apple and apple count as the same line" },
  { key: "trimThenCompare", label: "Trim + ignore case", hint: "Leading and trailing spaces are ignored too" },
];

const EXAMPLE = [
  "Apple",
  "banana",
  "Apple",
  "cherry",
  "banana ",
  "  cherry",
  "date",
].join("\n");

function countInputLines(text: string): number {
  return text === "" ? 0 : text.replace(/\r\n?/g, "\n").split("\n").length;
}

export function DuplicateLineRemover() {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<DuplicateMode>("exact");

  const result = useMemo(() => removeDuplicateLines(input, mode), [input, mode]);
  const inputLines = useMemo(() => countInputLines(input), [input]);
  const outputLineCount = input === "" ? 0 : result.lines.length;
  const output = result.lines.join("\n");
  const removedShare = inputLines > 0 ? (result.removed / inputLines) * 100 : 0;
  const modeLabel = MODES.find((m) => m.key === mode)?.label ?? mode;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Duplicate line actions">
        <div className="wbGroup">
          <span className="wbLabel">Match</span>
          <SegmentedControl
            options={MODES.map((m) => ({ value: m.key, label: m.label, hint: m.hint }))}
            value={mode}
            onChange={setMode}
            ariaLabel="Duplicate matching mode"
          />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setInput(EXAMPLE)}>
            <Icon name="scissors" size={15} /> Load example
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={output} label="Copy result" />
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => setInput("")}
            disabled={input === ""}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">{inputLines.toLocaleString()} lines in</span>
        <span className="wbChip wbChipOk">{outputLineCount.toLocaleString()} kept</span>
        <span className={`wbChip ${result.removed > 0 ? "wbChipWarn" : ""}`}>
          {result.removed.toLocaleString()} removed
        </span>
        <span className="wbChip">Keeps first occurrence</span>
        <span className="wbChip">{modeLabel}</span>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="alignLeft" size={14} /> Lines in
            </span>
            <span className="wbHint">{inputLines.toLocaleString()} lines</span>
          </div>
          <div className="wbPaneBody">
            <label htmlFor="dup-input" className="sr-only">
              Lines to de-duplicate
            </label>
            <textarea
              id="dup-input"
              className="wbArea"
              placeholder={"apple\nbanana\napple\ncherry"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="check" size={14} /> Unique lines
            </span>
            <span className="wbHint">{outputLineCount.toLocaleString()} lines</span>
          </div>
          <div className="wbPaneBody">
            {output !== "" ? (
              <textarea
                id="dup-output"
                className="wbArea mono"
                readOnly
                value={output}
                aria-label="Unique lines"
                aria-live="polite"
              />
            ) : (
              <div className="wbEmpty min-h-[320px] justify-center">
                <Icon name="scissors" size={22} />
                <span>Unique lines appear here as you paste.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <StatCard
          emphasis
          label="Duplicates removed"
          value={result.removed.toLocaleString()}
          hint="Every repeat after the first"
        />
        <StatCard
          label="Unique lines"
          value={outputLineCount.toLocaleString()}
          hint={`From ${inputLines.toLocaleString()} input lines`}
        />
        <div className="flex flex-col justify-center gap-2 rounded-xl border border-line bg-white p-3">
          <span className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">
            Size reduced
          </span>
          <span className="tabular-nums text-[1.1rem] font-bold text-ink">
            {removedShare.toFixed(0)}%
          </span>
          <MeterBar value={removedShare} tone="success" height={8} />
        </div>
      </div>

      <p className="wbHint">
        Everything runs in this tab. Nothing is uploaded. Empty lines are treated as ordinary
        lines, so several blank lines collapse into one when they repeat.
      </p>
    </div>
  );
}
