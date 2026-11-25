"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { sortLines, type SortMode } from "@/lib/tools/lines.logic";
import { CopyButton, SegmentedControl } from "../shared/Workbench";

type SortKey = "alpha" | "length" | "numeric" | "original" | "shuffle";
type Direction = "asc" | "desc";

const KEYS: { value: SortKey; label: string }[] = [
  { value: "alpha", label: "Alphabetical" },
  { value: "length", label: "Length" },
  { value: "numeric", label: "Numeric" },
  { value: "original", label: "Reverse original" },
  { value: "shuffle", label: "Shuffle" },
];

const WORD_EXAMPLE = "banana\nApple\ncherry\napple\ndate";
const NUMBER_EXAMPLE = "10\n2\n1\n30\n-4\n2.5";

const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: "asc", label: "Ascending" },
  { value: "desc", label: "Descending" },
];

function keyOf(mode: SortMode): SortKey {
  switch (mode) {
    case "alphaAsc":
    case "alphaDesc":
      return "alpha";
    case "lengthAsc":
    case "lengthDesc":
      return "length";
    case "numericAsc":
    case "numericDesc":
      return "numeric";
    case "reverseOrder":
      return "original";
    case "shuffle":
      return "shuffle";
  }
}

function directionOf(mode: SortMode): Direction {
  return mode.endsWith("Desc") ? "desc" : "asc";
}

function modeFor(key: SortKey, direction: Direction): SortMode {
  if (key === "original") return "reverseOrder";
  if (key === "shuffle") return "shuffle";
  if (key === "alpha") return direction === "asc" ? "alphaAsc" : "alphaDesc";
  if (key === "length") return direction === "asc" ? "lengthAsc" : "lengthDesc";
  return direction === "asc" ? "numericAsc" : "numericDesc";
}

function countLines(text: string): number {
  return text === "" ? 0 : text.replace(/\r\n?/g, "\n").split("\n").length;
}

export function TextSorter() {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<SortMode>("alphaAsc");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [shuffleNonce, setShuffleNonce] = useState(0);

  const key = keyOf(mode);
  const direction = directionOf(mode);
  const sortable = key === "alpha" || key === "length" || key === "numeric";

  const lines = useMemo(
    () => sortLines(input, mode, { caseSensitive }),
    [input, mode, caseSensitive, shuffleNonce],
  );
  const output = lines.join("\n");
  const inputLines = useMemo(() => countLines(input), [input]);
  const outputLines = input === "" ? 0 : lines.length;
  const blankLines = useMemo(
    () => (input === "" ? 0 : lines.filter((line) => line.trim() === "").length),
    [input, lines],
  );
  const keyLabel = KEYS.find((k) => k.value === key)?.label ?? key;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Line sorting actions">
        <div className="wbGroup">
          <span className="wbLabel">Sort by</span>
          <SegmentedControl
            options={KEYS}
            value={key}
            onChange={(next) => setMode(modeFor(next, direction))}
            ariaLabel="Sort key"
          />
        </div>
        {sortable && (
          <div className="wbGroup">
            <span className="wbLabel">Direction</span>
            <SegmentedControl
              options={DIRECTIONS}
              value={direction}
              onChange={(next) => setMode(modeFor(key, next))}
              ariaLabel="Sort direction"
            />
          </div>
        )}
        <div className="wbGroup">
          <label className="wbSwitch">
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => setCaseSensitive(e.target.checked)}
            />
            Case-sensitive
          </label>
        </div>
        {key === "shuffle" && (
          <div className="wbGroup">
            <button
              type="button"
              className="wbBtn"
              onClick={() => setShuffleNonce((n) => n + 1)}
            >
              <Icon name="dice" size={15} /> Reshuffle
            </button>
          </div>
        )}
        <div className="wbGroup">
          <span className="wbLabel">Example</span>
          <div className="wbSeg" role="group" aria-label="Example lines">
            <button type="button" className="wbSegBtn" onClick={() => setInput(WORD_EXAMPLE)}>
              Words
            </button>
            <button type="button" className="wbSegBtn" onClick={() => setInput(NUMBER_EXAMPLE)}>
              Numbers
            </button>
          </div>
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
        <span className="wbChip wbChipOk">{outputLines.toLocaleString()} lines out</span>
        <span className="wbChip">
          {keyLabel}
          {sortable ? ` · ${direction === "asc" ? "ascending" : "descending"}` : ""}
        </span>
        {blankLines > 0 && <span className="wbChip wbChipWarn">{blankLines} blank lines</span>}
        <span className="wbChip">{output.length.toLocaleString()} characters</span>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="sort" size={14} /> Lines to sort
            </span>
            <span className="wbHint">{inputLines.toLocaleString()} lines</span>
          </div>
          <div className="wbPaneBody">
            <label htmlFor="sort-input" className="sr-only">
              Lines to sort
            </label>
            <textarea
              id="sort-input"
              className="wbArea"
              placeholder={"banana\napple\ncherry"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="check" size={14} /> Sorted lines
            </span>
            <span className="wbHint">{outputLines.toLocaleString()} lines</span>
          </div>
          <div className="wbPaneBody">
            {output !== "" ? (
              <textarea
                id="sort-output"
                className="wbArea mono"
                readOnly
                value={output}
                aria-label="Sorted lines"
                aria-live="polite"
              />
            ) : (
              <div className="wbEmpty min-h-[320px] justify-center">
                <Icon name="sort" size={22} />
                <span>Sorted lines appear here as you paste.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="wbHint">
        Everything runs in this tab. Nothing is uploaded. Alphabetical and length modes use the
        Intl collator (accent-aware); numeric modes call Number() on each line, so keep one number
        per line. This sorter keeps every line. Remove duplicates first with Duplicate Line
        Remover if you need a unique set.
      </p>
    </div>
  );
}
