"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { analyzeReadability } from "@/lib/tools/readability.logic";
import {
  CopyButton,
  Gauge,
  MeterBar,
  StatCard,
  type GaugeBand,
} from "../shared/Workbench";

const SAMPLE =
  "Good writing is easy to read. Short sentences help, but so do familiar words and a clear order of ideas. " +
  "When a paragraph runs past three or four lines, readers on a phone start to skim, and important details get missed. " +
  "Before you publish, read the text out loud. If you run out of breath halfway through a sentence, it is probably too long and should be split in two.";

const BANDS: GaugeBand[] = [
  { to: 29.999, color: "var(--color-danger)", label: "Very difficult" },
  { to: 49.999, color: "var(--color-warning)", label: "Difficult" },
  { to: 59.999, color: "#eab308", label: "Fairly difficult" },
  { to: 69.999, color: "var(--color-success)", label: "Standard" },
  { to: 79.999, color: "var(--color-action)", label: "Fairly easy" },
  { to: 89.999, color: "#0284c7", label: "Easy" },
  { to: 100, color: "var(--color-cat-text)", label: "Very easy" },
];

export function ReadabilityAnalyzer() {
  const [text, setText] = useState(SAMPLE);

  const result = useMemo(() => {
    if (text.trim() === "") return { data: null, error: null as string | null };
    try {
      return { data: analyzeReadability(text), error: null as string | null };
    } catch (e) {
      return { data: null, error: (e as Error).message };
    }
  }, [text]);

  const wordCount = useMemo(() => {
    const trimmed = text.trim();
    return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
  }, [text]);

  const data = result.data;
  const report = useMemo(() => {
    if (!data) return "";
    return [
      `Flesch Reading Ease: ${data.fleschReadingEase.toFixed(1)} (higher is easier; most web copy aims for 60 to 70)`,
      `Reading level: ${data.level}`,
      `Flesch–Kincaid grade: ${data.fleschKincaidGrade.toFixed(1)}`,
      `Words: ${data.words}`,
      `Sentences: ${data.sentences}`,
      `Syllables: ${data.syllables}`,
      `Words per sentence: ${data.avgWordsPerSentence.toFixed(1)}`,
      `Syllables per word: ${data.avgSyllablesPerWord.toFixed(2)}`,
      `Long words (3+ syllables): ${data.longWordPct.toFixed(0)}%`,
      "",
      "Suggestions:",
      ...data.suggestions.map((s) => `- ${s}`),
    ].join("\n");
  }, [data]);

  const longWordTone = data
    ? data.longWordPct > 35
      ? "danger"
      : data.longWordPct > 20
        ? "warning"
        : "success"
    : "action";

  const easeTone = data
    ? data.fleschReadingEase >= 60
      ? "wbChipOk"
      : data.fleschReadingEase >= 30
        ? "wbChipWarn"
        : "wbChipBad"
    : "";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Readability actions">
        <div className="wbGroup">
          <span className="wbLabel">Example</span>
          <button type="button" className="wbBtn" onClick={() => setText(SAMPLE)}>
            <Icon name="bookOpen" size={15} /> Load example
          </button>
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Report</span>
          <CopyButton text={report} label="Copy report" />
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => setText("")}
            disabled={text === ""}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">{wordCount.toLocaleString()} words</span>
        {data ? (
          <>
            <span className={`wbChip ${easeTone}`}>
              Reading ease {data.fleschReadingEase.toFixed(1)}
            </span>
            <span className="wbChip">{data.level}</span>
            <span className="wbChip">Grade {data.fleschKincaidGrade.toFixed(1)}</span>
            <span className="wbChip">{data.sentences.toLocaleString()} sentences</span>
          </>
        ) : wordCount > 0 ? (
          <span className="wbChip wbChipWarn">
            {Math.max(0, 10 - wordCount)} more word{10 - wordCount === 1 ? "" : "s"} needed
          </span>
        ) : (
          <span className="wbChip">Waiting for at least 10 words</span>
        )}
      </div>

      {result.error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {result.error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="fileText" size={14} /> Your text
            </span>
            <span className="wbHint">scores need 10 words or more</span>
          </div>
          <div className="wbPaneBody">
            <label htmlFor="read-text" className="sr-only">
              Text to analyse
            </label>
            <textarea
              id="read-text"
              className="wbArea"
              placeholder="Paste a paragraph or article excerpt…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="gauge" size={14} /> Reading ease
            </span>
            <span className="wbHint">0 hard · 100 very easy</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {data ? (
              <>
                <Gauge
                  value={data.fleschReadingEase}
                  min={0}
                  max={100}
                  bands={BANDS}
                  caption={`${data.level} · Flesch–Kincaid grade ${data.fleschKincaidGrade.toFixed(1)}`}
                />
                <MeterBar
                  value={data.longWordPct}
                  tone={longWordTone}
                  label="Long words (3+ syllables)"
                  showValue
                  height={8}
                />
              </>
            ) : (
              <div className="wbEmpty min-h-[260px] justify-center">
                <Icon name="gauge" size={22} />
                <span>
                  {text.trim() === ""
                    ? "Paste at least 10 words to measure readability."
                    : "Add a few more words: scores need at least 10."}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {data && (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              emphasis
              label="Grade level"
              value={data.fleschKincaidGrade.toFixed(1)}
              hint="US school grade that can read it"
            />
            <StatCard label="Words" value={data.words.toLocaleString()} hint="Split on whitespace" />
            <StatCard
              label="Sentences"
              value={data.sentences.toLocaleString()}
              hint="Ends at . ! or ?"
            />
            <StatCard
              label="Syllables"
              value={data.syllables.toLocaleString()}
              hint="Vowel-group estimate"
            />
            <StatCard
              label="Words / sentence"
              value={data.avgWordsPerSentence.toFixed(1)}
              hint="Shorter is easier"
            />
            <StatCard
              label="Syllables / word"
              value={data.avgSyllablesPerWord.toFixed(2)}
              hint="Fewer is easier"
            />
            <StatCard
              label="Long words"
              value={`${data.longWordPct.toFixed(0)}%`}
              hint="Words with 3+ syllables"
            />
            <StatCard
              label="Reading ease"
              value={data.fleschReadingEase.toFixed(1)}
              hint={data.level}
            />
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="bookOpen" size={14} /> Plain-language suggestions
              </span>
              <span className="wbHint">
                {data.suggestions.length} note{data.suggestions.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="wbPaneBody p-3">
              <ul className="list-disc space-y-1 pl-5 text-[0.85rem] leading-relaxed text-ink">
                {data.suggestions.map((suggestion, index) => (
                  <li key={index}>{suggestion}</li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}

      <p className="wbHint">
        Flesch Reading Ease = 206.835 − 1.015 × (words ÷ sentences) − 84.6 × (syllables ÷ words).
        Flesch–Kincaid grade = 0.39 × (words ÷ sentences) + 11.8 × (syllables ÷ words) − 15.59.
        Syllables come from a vowel-group heuristic, so unusual words can be off by one. Everything
        runs in this tab. Nothing is uploaded.
      </p>
    </div>
  );
}
