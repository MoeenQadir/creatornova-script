"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icons";
import { generateLorem } from "@/lib/tools/lorem.logic";
import { downloadBlob } from "../shared/canvas";
import { CopyButton, DualPane, SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

type Format = "text" | "html";

type Unit = "paragraphs" | "sentences" | "words";

const UNITS: { value: Unit; label: string; hint: string }[] = [
  { value: "paragraphs", label: "Paragraphs", hint: "1–10 paragraphs of 3–5 sentences" },
  { value: "sentences", label: "Sentences", hint: "exactly the sentence count you ask for" },
  { value: "words", label: "Words", hint: "exactly the word count you ask for" },
];

const DEFAULTS: Record<Unit, number> = { paragraphs: 3, sentences: 5, words: 50 };
const RANGES: Record<Unit, { min: number; max: number }> = {
  paragraphs: { min: 1, max: 10 },
  sentences: { min: 1, max: 30 },
  words: { min: 5, max: 300 },
};

function splitSentences(text: string): string[] {
  return text.split(/\n{2,}/).flatMap((p) => p.match(/[^.!?]+[.!?]+/g) ?? [p]);
}

/**
 * Builds the requested length from the shared lorem library. Sentences and
 * words are trimmed from generated paragraphs, so the wording comes from the
 * same word list rather than a second generator.
 */
function build(unit: Unit, count: number, startWithLorem: boolean): string {
  if (unit === "paragraphs") return generateLorem({ paragraphs: count, startWithLorem });

  if (unit === "sentences") {
    let text = generateLorem({
      paragraphs: Math.min(10, Math.max(1, Math.ceil(count / 3))),
      startWithLorem,
    });
    let parts = splitSentences(text);
    while (parts.length < count) {
      text += `\n\n${generateLorem({ paragraphs: 10, startWithLorem: false })}`;
      parts = splitSentences(text);
    }
    return parts
      .slice(0, count)
      .map((s) => s.trim())
      .join(" ");
  }

  let text = generateLorem({
    paragraphs: Math.min(10, Math.max(1, Math.ceil(count / 24))),
    startWithLorem,
  });
  let words = text.replace(/\s+/g, " ").trim().split(" ");
  while (words.length < count) {
    text += `\n\n${generateLorem({ paragraphs: 10, startWithLorem: false })}`;
    words = text.replace(/\s+/g, " ").trim().split(" ");
  }
  return words.slice(0, count).join(" ");
}

export function LoremGenerator() {
  const [unit, setUnit] = useState<Unit>("paragraphs");
  const [count, setCount] = useState(DEFAULTS.paragraphs);
  const [startWithLorem, setStartWithLorem] = useState(true);
  const [format, setFormat] = useState<Format>("text");
  const [text, setText] = useState("");

  function changeUnit(next: Unit) {
    setUnit(next);
    setCount(DEFAULTS[next]);
  }

  function generate() {
    setText(build(unit, count, startWithLorem));
  }

  // Fresh text on arrival and on every option change, so there is never an
  // empty preview. Client-only, after hydration.
  useEffect(() => {
    setText(build(unit, count, startWithLorem));
  }, [unit, count, startWithLorem]);

  const output =
    format === "html" && text !== ""
      ? text
          .split(/\n{2,}/)
          .map((p) => `<p>${p.trim()}</p>`)
          .join("\n")
      : text;
  const trimmed = text.trim();
  const wordCount = trimmed === "" ? 0 : trimmed.split(/\s+/).length;
  const charCount = text.length;
  const sentenceCount = (text.match(/[^.!?]+[.!?]+/g) ?? []).length;
  const paragraphCount = trimmed === "" ? 0 : trimmed.split(/\n{2,}/).length;
  const range = RANGES[unit];
  const unitLabel = unit === "words" ? "word" : unit === "sentences" ? "sentence" : "paragraph";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Lorem ipsum actions">
        <div className="wbGroup">
          <span className="wbLabel">Unit</span>
          <SegmentedControl options={UNITS} value={unit} onChange={changeUnit} ariaLabel="Output unit" />
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Format</span>
          <SegmentedControl<Format>
            options={[
              { value: "text", label: "Plain text" },
              { value: "html", label: "HTML <p>" },
            ]}
            value={format}
            onChange={setFormat}
            ariaLabel="Output format"
          />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={generate}>
            <Icon name="rotateCw" size={15} /> New text
          </button>
          <CopyButton text={output} label="Copy text" className="wbBtn wbBtnPrimary" />
          <button
            type="button"
            className="wbBtn"
            disabled={output === ""}
            onClick={() =>
              downloadBlob(
                new Blob([output], { type: format === "html" ? "text/html;charset=utf-8" : "text/plain;charset=utf-8" }),
                format === "html" ? "lorem-ipsum.html" : "lorem-ipsum.txt",
              )
            }
          >
            <Icon name="download" size={15} /> Download
          </button>
        </div>
      </div>

      <div className="wbChips">
        {output === "" ? (
          <span className="wbChip">Preparing…</span>
        ) : (
          <>
            <span className="wbChip wbChipOk">{wordCount.toLocaleString()} words</span>
            <span className="wbChip">{charCount.toLocaleString()} characters</span>
            <span className="wbChip">
              {count} {unitLabel}
              {count === 1 ? "" : "s"}
            </span>
            <span className="wbChip">{startWithLorem ? "opens with Lorem ipsum" : "random opening"}</span>
            {format === "html" && <span className="wbChip">wrapped in &lt;p&gt; tags</span>}
          </>
        )}
      </div>

      <DualPane
        leftTitle={
          <>
            <Icon name="type" size={14} /> Options
          </>
        }
        rightTitle={
          <>
            <Icon name="alignLeft" size={14} /> Preview
          </>
        }
        leftHint="updates as you change them"
        rightHint={output === "" ? "not generated" : `${wordCount.toLocaleString()} words`}
        left={
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            <SliderField
              id="lorem-count"
              label={unit === "paragraphs" ? "Paragraphs" : unit === "sentences" ? "Sentences" : "Words"}
              value={count}
              min={range.min}
              max={range.max}
              onChange={setCount}
              format={(v) => `${v}`}
              hint={
                unit === "paragraphs"
                  ? "Each paragraph contains 3–5 sentences of 8–14 words."
                  : `Exact length between ${range.min} and ${range.max}.`
              }
            />

            <label className="wbSwitch" htmlFor="lorem-start">
              <input
                id="lorem-start"
                type="checkbox"
                checked={startWithLorem}
                onChange={(e) => setStartWithLorem(e.target.checked)}
              />
              Start with “Lorem ipsum dolor sit amet”
            </label>

            <p className="wbHint">
              Sentences and words are cut from generated paragraphs, so the wording is identical across units; only the
              length changes.
            </p>
          </div>
        }
        right={
          <div className="wbPaneBody p-3">
            {output === "" ? (
              <div className="wbEmpty">
                <Icon name="alignLeft" size={22} />
                <span>Preparing your text…</span>
              </div>
            ) : (
              <textarea
                id="lorem-out"
                className="textarea mono min-h-[220px] w-full resize-y"
                readOnly
                rows={10}
                value={output}
                aria-label="Generated lorem ipsum text"
                aria-live="polite"
              />
            )}
          </div>
        }
      />

      {output !== "" && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard emphasis label="Words" value={wordCount.toLocaleString()} hint="Whitespace-separated tokens" />
          <StatCard label="Characters" value={charCount.toLocaleString()} hint="Including spaces and punctuation" />
          <StatCard label="Sentences" value={sentenceCount.toLocaleString()} hint="Terminated by . ! or ?" />
          <StatCard label="Paragraphs" value={paragraphCount.toLocaleString()} hint="Separated by a blank line" />
        </div>
      )}

      <p className="wbHint">
        Classic lorem ipsum from a fixed word list, generated locally in this tab. Nothing is requested from a server and
        nothing is stored.
      </p>
    </div>
  );
}
