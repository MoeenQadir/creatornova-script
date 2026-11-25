"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { findReplace } from "@/lib/tools/lines.logic";
import { CopyButton } from "../shared/Workbench";

const PREVIEW_LIMIT = 4000;

interface MatchPart {
  text: string;
  hit: boolean;
}

/**
 * Split the source into matched/unmatched runs for the preview. Uses the same
 * literal escaping as the logic module, so the highlight matches the result.
 */
function splitMatches(text: string, find: string, caseSensitive: boolean): MatchPart[] {
  if (find === "") return [{ text, hit: false }];
  const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, caseSensitive ? "g" : "gi"));
  return parts.map((part, index) => ({ text: part, hit: index % 2 === 1 }));
}

export function FindReplace() {
  const [input, setInput] = useState("");
  const [find, setFind] = useState("");
  const [replaceWith, setReplaceWith] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);

  const result = useMemo(
    () => findReplace(input, find, replaceWith, caseSensitive),
    [input, find, replaceWith, caseSensitive],
  );

  const previewText = useMemo(
    () => (input.length > PREVIEW_LIMIT ? input.slice(0, PREVIEW_LIMIT) : input),
    [input],
  );
  const parts = useMemo(
    () => splitMatches(previewText, find, caseSensitive),
    [previewText, find, caseSensitive],
  );

  const delta = result.text.length - input.length;

  function loadExample() {
    setInput("The colour of the colour wheel is a colour choice. Colour me curious.");
    setFind("colour");
    setReplaceWith("color");
    setCaseSensitive(false);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Find and replace actions">
        <div className="wbGroup">
          <span className="wbLabel">Example</span>
          <button type="button" className="wbBtn" onClick={loadExample}>
            <Icon name="search" size={15} /> Load example
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={result.text} label="Copy result" />
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setInput("");
              setFind("");
              setReplaceWith("");
              setCaseSensitive(false);
            }}
            disabled={input === "" && find === "" && replaceWith === ""}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className={`wbChip ${result.occurrences > 0 ? "wbChipOk" : ""}`}>
          {result.occurrences.toLocaleString()} {result.occurrences === 1 ? "match" : "matches"}
        </span>
        <span className="wbChip">
          {input.length.toLocaleString()} → {result.text.length.toLocaleString()} chars
        </span>
        {delta !== 0 && (
          <span className={`wbChip ${delta > 0 ? "wbChipWarn" : "wbChipOk"}`}>
            {delta > 0 ? "+" : ""}
            {delta.toLocaleString()} characters
          </span>
        )}
        <span className="wbChip">{caseSensitive ? "Case-sensitive" : "Case-insensitive"}</span>
        {find !== "" && result.occurrences === 0 && (
          <span className="wbChip wbChipWarn">No matches for “{find}”</span>
        )}
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="search" size={14} /> Find and replace
          </span>
          <span className="wbHint">literal text, not regex</span>
        </div>
        <div className="wbPaneBody grid gap-3 p-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="fr-find" className="text-[0.82rem] font-semibold text-ink">
              Find
            </label>
            <input
              id="fr-find"
              className="input"
              type="text"
              placeholder="e.g. colour"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="fr-replace" className="text-[0.82rem] font-semibold text-ink">
              Replace with
            </label>
            <input
              id="fr-replace"
              className="input"
              type="text"
              placeholder="Leave empty to delete matches"
              value={replaceWith}
              onChange={(e) => setReplaceWith(e.target.value)}
            />
          </div>
          <label className="wbSwitch sm:col-span-2">
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => setCaseSensitive(e.target.checked)}
            />
            Match case: uppercase and lowercase must agree
          </label>
          {find !== "" && input !== "" && (
            <div className="sm:col-span-2">
              <span className="wbLabel">Match preview</span>
              <div className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-white p-2 font-mono text-[0.8rem] leading-relaxed text-ink">
                {parts.map((part, index) =>
                  part.hit ? (
                    <mark key={index} className="rounded bg-warning/30 px-0.5 text-ink">
                      {part.text}
                    </mark>
                  ) : (
                    <span key={index}>{part.text}</span>
                  ),
                )}
              </div>
              {input.length > PREVIEW_LIMIT && (
                <p className="wbHint mt-1">
                  Preview limited to the first {PREVIEW_LIMIT.toLocaleString()} characters; the
                  replacement still covers the whole text.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="alignLeft" size={14} /> Source text
            </span>
            <span className="wbHint">{input.length.toLocaleString()} chars</span>
          </div>
          <div className="wbPaneBody">
            <label htmlFor="fr-input" className="sr-only">
              Your text
            </label>
            <textarea
              id="fr-input"
              className="wbArea"
              placeholder="Paste the text to search…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="swap" size={14} /> Result
            </span>
            <span className="wbHint">{result.text.length.toLocaleString()} chars</span>
          </div>
          <div className="wbPaneBody">
            {result.text !== "" ? (
              <textarea
                id="fr-output"
                className="wbArea mono"
                readOnly
                value={result.text}
                aria-label="Replaced text"
                aria-live="polite"
              />
            ) : (
              <div className="wbEmpty min-h-[320px] justify-center">
                <Icon name="swap" size={22} />
                <span>Paste text and enter something to find.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="wbHint">
        Everything runs in this tab. Nothing is uploaded. Matching is literal: characters like
        <span className="mono"> . * ? </span>
        are searched as typed. Turn off Match case to replace every capitalisation.
      </p>
    </div>
  );
}
