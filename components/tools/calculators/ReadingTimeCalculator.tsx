"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { READING_SPEEDS, WORDS_PER_PAGE, countText, formatDuration, pagesToWords, readTimeBadge, readingProblem, readingSeconds } from "@/lib/tools/readingtime.logic";
import { CopyButton, SegmentedControl, StatCard } from "../shared/Workbench";
import { NumberField, num } from "../shared/Fields";

type Source = "text" | "words" | "pages";

const SAMPLE =
  "Reading time depends on how many words a text has and how fast the person reading it goes. Most adults read around 240 words a minute when they read silently, which means a 1,200 word article takes about five minutes. Paste your own text here to see the time for your writing, or switch to a word count or a page count if you only know the length.";

const fmt = (n: number) => n.toLocaleString("en-US");

export function ReadingTimeCalculator() {
  const [source, setSource] = useState<Source>("text");
  const [text, setText] = useState("");
  const [wordsInput, setWordsInput] = useState("1200");
  const [pages, setPages] = useState("300");
  const [perPage, setPerPage] = useState(String(WORDS_PER_PAGE));
  const [speed, setSpeed] = useState("average");
  const [custom, setCustom] = useState("250");

  const counts = useMemo(() => countText(text), [text]);
  const words = source === "text" ? counts.words : source === "words" ? Math.max(0, Math.round(num(wordsInput))) : pagesToWords(num(pages), num(perPage));
  const wpm = speed === "custom" ? num(custom) : (READING_SPEEDS.find((s) => s.id === speed)?.wpm ?? 238);
  const problem = readingProblem(words, wpm) ?? (source === "pages" && (num(perPage) < 1 || num(perPage) > 2000) ? "Enter between 1 and 2,000 words per page." : null);
  const seconds = problem ? 0 : readingSeconds(words, wpm);
  const selected = READING_SPEEDS.find((s) => s.id === speed);

  const summary = !problem && words > 0 ? `${fmt(words)} words: ${formatDuration(seconds)} at ${wpm} words per minute (${readTimeBadge(seconds)})` : "";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Reading time options">
        <div className="wbGroup">
          <span className="wbLabel">Length from</span>
          <SegmentedControl<Source>
            ariaLabel="Where the length comes from"
            value={source}
            onChange={setSource}
            options={[
              { value: "text", label: "Pasted text" },
              { value: "words", label: "Word count" },
              { value: "pages", label: "Pages" },
            ]}
          />
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Speed</span>
          <select id="rt-speed" className="input" value={speed} onChange={(e) => setSpeed(e.target.value)} aria-label="Reading speed">
            {READING_SPEEDS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label} ({s.wpm} wpm)
              </option>
            ))}
            <option value="custom">Custom speed</option>
          </select>
          {speed === "custom" && (
            <input id="rt-wpm" className="input w-24 tabular-nums" type="number" min={20} max={2000} aria-label="Words per minute" value={custom} onChange={(e) => setCustom(e.target.value)} />
          )}
        </div>
        <div className="wbGroup">
          <CopyButton text={summary} label="Copy result" />
        </div>
      </div>

      {source === "text" && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="alignLeft" size={14} /> Your text
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="wbBtn" onClick={() => setText(SAMPLE)}>
                Example
              </button>
              <button type="button" className="wbBtn wbBtnDanger" onClick={() => setText("")} disabled={text === ""}>
                Clear
              </button>
            </div>
          </div>
          <div className="wbPaneBody">
            <textarea id="rt-text" className="wbArea" spellCheck={false} aria-label="Text to measure" placeholder="Paste or type your text here" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        </div>
      )}

      {source === "words" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField id="rt-words" label="Number of words" value={wordsInput} onChange={setWordsInput} min={0} step={1} hint="From your word processor or the word counter" />
        </div>
      )}

      {source === "pages" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField id="rt-pages" label="Number of pages" value={pages} onChange={setPages} min={0} step={1} />
          <NumberField id="rt-perpage" label="Words per page" value={perPage} onChange={setPerPage} min={1} step={1} hint="250 suits a typical printed page, a double-spaced manuscript page is about 250 too" />
        </div>
      )}

      {problem && words > 0 && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {problem}
        </p>
      )}
      {problem && words === 0 && source !== "text" && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {problem}
        </p>
      )}

      {!problem && words > 0 ? (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
            <StatCard emphasis label={selected ? (selected.id === "speech" ? "Speaking time" : "Reading time") : "Reading time"} value={formatDuration(seconds)} hint={`${wpm} words per minute`} copyValue={formatDuration(seconds)} />
            <StatCard label="Words" value={fmt(words)} hint={source === "pages" ? `${fmt(num(pages))} pages × ${fmt(num(perPage))}` : source === "text" ? "Counted from your text" : "As entered"} />
            <StatCard label="Blog label" value={readTimeBadge(seconds)} hint="Rounded up to a whole minute" copyValue={readTimeBadge(seconds)} />
            <StatCard label="In hours" value={(seconds / 3600).toFixed(2)} hint="Decimal hours, handy for planning" />
          </div>

          {source === "text" && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Characters" value={fmt(counts.characters)} hint={`${fmt(counts.charactersNoSpaces)} without spaces`} />
              <StatCard label="Sentences" value={fmt(counts.sentences)} hint={counts.sentences ? `${(counts.words / counts.sentences).toFixed(1)} words per sentence` : "—"} />
              <StatCard label="Paragraphs" value={fmt(counts.paragraphs)} hint="Separated by a blank line" />
              <StatCard label="Average word" value={counts.words ? `${(counts.charactersNoSpaces / counts.words).toFixed(1)} letters` : "—"} hint="Characters without spaces ÷ words" />
            </div>
          )}

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="clock" size={14} /> The same text at other speeds
              </span>
            </div>
            <div className="wbScroll overflow-x-auto">
              <table className="wbTable" data-testid="speed-table">
                <thead>
                  <tr>
                    <th scope="col">Speed</th>
                    <th scope="col">Words a minute</th>
                    <th scope="col">Time</th>
                    <th scope="col">Good for</th>
                  </tr>
                </thead>
                <tbody>
                  {READING_SPEEDS.map((s) => (
                    <tr key={s.id} className={s.id === speed ? "font-semibold" : undefined}>
                      <td>{s.label}</td>
                      <td className="tabular-nums">{s.wpm}</td>
                      <td className="whitespace-nowrap tabular-nums">{formatDuration(readingSeconds(words, s.wpm))}</td>
                      <td className="text-muted">{s.hint}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        !problem && (
          <div className="wbEmpty">
            <Icon name="clock" size={22} />
            <span>{source === "text" ? "Paste some text and the reading time appears here." : "Enter a length above to see how long it takes to read."}</span>
          </div>
        )
      )}

      <p className="wbHint">
        Reading time is words divided by words per minute. The default of 238 words a minute is the average for silent reading of non-fiction in a 2019 review of 190 studies, and real people vary a lot, so use your own speed if you know it. Reading aloud is slower, and a relaxed talk or presentation runs at about 125 to 150 words a minute. A word here is anything separated by spaces that contains a letter or a digit, so numbers count and stray punctuation does not. The blog label rounds up, with a minimum of one minute. Pasted text is counted in your browser and never uploaded.
      </p>
    </div>
  );
}
