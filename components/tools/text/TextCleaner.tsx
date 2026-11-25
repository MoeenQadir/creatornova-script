"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  cleanText,
  DEFAULT_CLEAN_OPTIONS,
  type CleanOptions,
} from "@/lib/tools/textclean.logic";
import { CopyButton, MeterBar, StatCard } from "../shared/Workbench";

const OPTIONS: { key: keyof CleanOptions; label: string }[] = [
  { key: "collapseSpaces", label: "Collapse double spaces" },
  { key: "trimLines", label: "Trim line edges" },
  { key: "removeEmptyLines", label: "Remove empty lines" },
  { key: "removeLineBreaks", label: "Remove line breaks" },
];

const PRESETS: { label: string; options: CleanOptions }[] = [
  { label: "Tidy paragraphs", options: DEFAULT_CLEAN_OPTIONS },
  {
    label: "One paragraph",
    options: {
      collapseSpaces: true,
      trimLines: true,
      removeEmptyLines: true,
      removeLineBreaks: true,
    },
  },
  {
    label: "Spaces only",
    options: {
      collapseSpaces: true,
      trimLines: false,
      removeEmptyLines: false,
      removeLineBreaks: false,
    },
  },
];

const EXAMPLE = "  The   quick brown fox\n\n\n  jumped over the lazy dog.  \n\n  ";

function sameOptions(a: CleanOptions, b: CleanOptions): boolean {
  return (
    a.collapseSpaces === b.collapseSpaces &&
    a.trimLines === b.trimLines &&
    a.removeEmptyLines === b.removeEmptyLines &&
    a.removeLineBreaks === b.removeLineBreaks
  );
}

export function TextCleaner() {
  const [input, setInput] = useState("");
  const [options, setOptions] = useState<CleanOptions>(DEFAULT_CLEAN_OPTIONS);

  const result = useMemo(() => cleanText(input, options), [input, options]);
  const enabledCount = OPTIONS.filter((o) => options[o.key]).length;
  const removedShare = input.length > 0 ? (result.removedChars / input.length) * 100 : 0;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Text cleaning actions">
        <div className="wbGroup">
          <span className="wbLabel">Preset</span>
          <div className="wbSeg" role="group" aria-label="Cleaning preset">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="wbSegBtn"
                aria-pressed={sameOptions(options, preset.options)}
                onClick={() => setOptions(preset.options)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setInput(EXAMPLE)}>
            <Icon name="eraser" size={15} /> Load example
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={result.text} label="Copy cleaned text" />
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setInput("");
              setOptions(DEFAULT_CLEAN_OPTIONS);
            }}
            disabled={input === ""}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">{input.length.toLocaleString()} chars in</span>
        <span className="wbChip wbChipOk">{result.text.length.toLocaleString()} chars out</span>
        <span className={`wbChip ${result.removedChars > 0 ? "wbChipWarn" : ""}`}>
          {result.removedChars.toLocaleString()} removed
        </span>
        <span className="wbChip">{removedShare.toFixed(0)}% smaller</span>
        <span className="wbChip">
          {enabledCount} of {OPTIONS.length} rules on
        </span>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="eraser" size={14} /> Cleaning rules
          </span>
          <span className="wbHint">applied in a fixed order</span>
        </div>
        <div className="wbPaneBody p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {OPTIONS.map((option) => (
              <label
                key={option.key}
                className="wbSwitch rounded-lg border border-line bg-white px-2.5 py-2"
              >
                <input
                  type="checkbox"
                  checked={options[option.key]}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, [option.key]: e.target.checked }))
                  }
                />
                {option.label}
              </label>
            ))}
          </div>
          <div className="mt-3">
            <MeterBar
              value={removedShare}
              tone="success"
              label="Whitespace removed"
              showValue
              height={8}
            />
            <p className="wbHint mt-1">
              Remove line breaks wins over the line-based rules: it joins everything into one
              paragraph before spaces are collapsed.
            </p>
          </div>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="fileText" size={14} /> Messy text
            </span>
            <span className="wbHint">{input.length.toLocaleString()} chars</span>
          </div>
          <div className="wbPaneBody">
            <label htmlFor="clean-input" className="sr-only">
              Messy text
            </label>
            <textarea
              id="clean-input"
              className="wbArea"
              placeholder="Paste text with extra spaces, blank lines…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="check" size={14} /> Cleaned text
            </span>
            <span className="wbHint">{result.text.length.toLocaleString()} chars</span>
          </div>
          <div className="wbPaneBody">
            {result.text !== "" ? (
              <textarea
                id="clean-output"
                className="wbArea mono"
                readOnly
                value={result.text}
                aria-label="Cleaned text"
                aria-live="polite"
              />
            ) : (
              <div className="wbEmpty min-h-[320px] justify-center">
                <Icon name="eraser" size={22} />
                <span>Cleaned text appears here as you paste.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Characters before"
          value={input.length.toLocaleString()}
          hint="Including whitespace"
        />
        <StatCard
          emphasis
          label="Characters after"
          value={result.text.length.toLocaleString()}
          hint="Cleaned output"
          copyValue={result.text}
        />
        <StatCard
          label="Characters removed"
          value={result.removedChars.toLocaleString()}
          hint="Spaces and line breaks"
        />
        <StatCard
          label="Size reduced"
          value={`${removedShare.toFixed(1)}%`}
          hint="Removed ÷ original length"
        />
      </div>

      <p className="wbHint">
        Everything runs in this tab. Nothing is uploaded. The cleaner only touches whitespace: it
        never rewrites words, punctuation or capitalisation.
      </p>
    </div>
  );
}
