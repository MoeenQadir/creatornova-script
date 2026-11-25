"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { normalizeLines, reverseText, reverseWordOrder } from "@/lib/tools/lines.logic";
import { CopyButton, SegmentedControl } from "../shared/Workbench";

type ReverseMode = "chars" | "words" | "lines";

const MODES: { value: ReverseMode; label: string; hint: string }[] = [
  { value: "chars", label: "Characters", hint: "Reverse every character, grapheme-safe" },
  { value: "words", label: "Words", hint: "Reverse word order, keep spelling" },
  { value: "lines", label: "Lines", hint: "Reverse the order of whole lines" },
];

const EXAMPLE = "Stressed desserts taste better.\nThe second line moves too.\nAnd this one comes last.";

export function TextReverser() {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ReverseMode>("chars");

  const output = useMemo(() => {
    switch (mode) {
      case "chars":
        return reverseText(input);
      case "words":
        return reverseWordOrder(input);
      case "lines":
        return normalizeLines(input).reverse().join("\n");
    }
  }, [input, mode]);

  const words = useMemo(() => {
    const trimmed = input.trim();
    return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
  }, [input]);
  const lines = useMemo(() => (input === "" ? 0 : normalizeLines(input).length), [input]);
  const modeLabel = MODES.find((m) => m.value === mode)?.label ?? mode;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Text reverser actions">
        <div className="wbGroup">
          <span className="wbLabel">Reverse</span>
          <SegmentedControl
            options={MODES}
            value={mode}
            onChange={setMode}
            ariaLabel="Reverse mode"
          />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setInput(EXAMPLE)}>
            <Icon name="rotateCw" size={15} /> Load example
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
        <span className="wbChip">{input.length.toLocaleString()} characters in</span>
        <span className="wbChip">{output.length.toLocaleString()} characters out</span>
        <span className="wbChip">{words.toLocaleString()} words</span>
        <span className="wbChip">{lines.toLocaleString()} lines</span>
        <span className="wbChip">Mode: {modeLabel}</span>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="alignLeft" size={14} /> Your text
            </span>
            <span className="wbHint">{input.length.toLocaleString()} chars</span>
          </div>
          <div className="wbPaneBody">
            <label htmlFor="rev-input" className="sr-only">
              Your text
            </label>
            <textarea
              id="rev-input"
              className="wbArea"
              placeholder="Type or paste text…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="rotateCw" size={14} /> Reversed text
            </span>
            <span className="wbHint">{output.length.toLocaleString()} chars</span>
          </div>
          <div className="wbPaneBody">
            {output !== "" ? (
              <textarea
                id="rev-output"
                className="wbArea mono"
                readOnly
                value={output}
                aria-label="Reversed text"
                aria-live="polite"
              />
            ) : (
              <div className="wbEmpty min-h-[320px] justify-center">
                <Icon name="rotateCw" size={22} />
                <span>Reversed text appears here as you type.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="wbHint">
        Everything runs in this tab. Nothing is uploaded. Character reversal is grapheme-safe, so
        emoji and accented letters stay intact instead of breaking into invalid halves.
      </p>
    </div>
  );
}
