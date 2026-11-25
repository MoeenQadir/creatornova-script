"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { MAX_FREQ_CHARS, frequencyToCsv, wordFrequency, type FreqOptions } from "@/lib/tools/wordfreq.logic";
import { downloadBlob } from "../shared/canvas";
import { CopyButton, DualPane, SegmentedControl, StatCard } from "../shared/Workbench";

const SAMPLE = `The quick brown fox jumps over the lazy dog. The dog was not amused, so the dog barked at the fox. The fox, being quick, ran away into the forest, and the forest was quiet again.`;

const PHRASES: { value: "1" | "2" | "3"; label: string }[] = [
  { value: "1", label: "Words" },
  { value: "2", label: "2-word phrases" },
  { value: "3", label: "3-word phrases" },
];

export function WordFrequencyCounter() {
  const [text, setText] = useState(SAMPLE);
  const [phrase, setPhrase] = useState<"1" | "2" | "3">("1");
  const [ignoreCase, setIgnoreCase] = useState(true);
  const [skipStop, setSkipStop] = useState(false);
  const [skipNumbers, setSkipNumbers] = useState(false);
  const [minLength, setMinLength] = useState("1");
  const [minCount, setMinCount] = useState("1");
  const [limit, setLimit] = useState("50");

  const tooLong = text.length > MAX_FREQ_CHARS;
  const options: FreqOptions = useMemo(
    () => ({
      ignoreCase,
      minLength: Math.max(1, Math.floor(Number(minLength) || 1)),
      skipStopWords: skipStop,
      skipNumbers,
      phraseLength: Number(phrase) as 1 | 2 | 3,
      minCount: Math.max(1, Math.floor(Number(minCount) || 1)),
      limit: Number(limit),
    }),
    [ignoreCase, minLength, skipStop, skipNumbers, phrase, minCount, limit],
  );
  const result = useMemo(() => (tooLong ? null : wordFrequency(text, options)), [text, options, tooLong]);
  const csv = result ? frequencyToCsv(result.rows) : "";
  const top = result && result.rows.length > 0 ? result.rows[0].count : 1;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Word frequency options">
        <div className="wbGroup">
          <SegmentedControl ariaLabel="What to count" value={phrase} onChange={setPhrase} options={PHRASES} />
        </div>
        <div className="wbGroup">
          <label className="wbSwitch">
            <input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} /> Ignore case
          </label>
          <label className="wbSwitch">
            <input type="checkbox" checked={skipStop} onChange={(e) => setSkipStop(e.target.checked)} /> Skip common words
          </label>
          <label className="wbSwitch">
            <input type="checkbox" checked={skipNumbers} onChange={(e) => setSkipNumbers(e.target.checked)} /> Skip numbers
          </label>
        </div>
        <div className="wbGroup">
          <label htmlFor="wf-minlen" className="wbLabel">
            Min length
          </label>
          <input id="wf-minlen" className="input w-16 tabular-nums" type="number" min={1} max={30} value={minLength} onChange={(e) => setMinLength(e.target.value)} disabled={phrase !== "1"} />
          <label htmlFor="wf-mincount" className="wbLabel">
            Min uses
          </label>
          <input id="wf-mincount" className="input w-16 tabular-nums" type="number" min={1} value={minCount} onChange={(e) => setMinCount(e.target.value)} />
          <label htmlFor="wf-limit" className="wbLabel">
            Show top
          </label>
          <select id="wf-limit" className="input" value={limit} onChange={(e) => setLimit(e.target.value)}>
            {["10", "25", "50", "100", "250", "500", "1000"].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setText(SAMPLE)}>
            <Icon name="fileText" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setText("")} disabled={text === ""}>
            Clear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite">
        <StatCard label="Total words" value={result ? result.totalWords.toLocaleString("en-US") : "—"} emphasis />
        <StatCard label="Different words" value={result ? result.uniqueWords.toLocaleString("en-US") : "—"} hint={result && result.totalWords > 0 ? `${((result.uniqueWords / result.totalWords) * 100).toFixed(1)}% of all words` : undefined} />
        <StatCard label="Average word length" value={result ? result.averageLength.toFixed(1) : "—"} hint="letters and digits" />
        <StatCard label={phrase === "1" ? "Words listed" : "Phrases listed"} value={result ? result.rows.length.toLocaleString("en-US") : "—"} hint={result && result.matchingTerms > result.rows.length ? `of ${result.matchingTerms.toLocaleString("en-US")} that match` : undefined} />
      </div>

      {tooLong && (
        <p className="text-[0.85rem] font-semibold text-danger" role="alert">
          The text is over 2 million characters. Split it into smaller parts.
        </p>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="type" size={14} /> Your text
          </>
        }
        leftActions={<span className="wbHint">{text.length.toLocaleString("en-US")} characters</span>}
        rightTitle={
          <>
            <Icon name="sort" size={14} /> Most used
          </>
        }
        rightActions={
          <div className="flex items-center gap-2">
            <CopyButton text={csv} label="Copy CSV" />
            <button type="button" className="wbBtn" onClick={() => downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "word-frequency.csv")} disabled={!result || result.rows.length === 0}>
              <Icon name="hardDrive" size={15} /> Download
            </button>
          </div>
        }
        left={<textarea id="wf-input" className="wbArea" rows={14} spellCheck={false} aria-label="Text to analyse" placeholder="Paste or type your text here…" value={text} onChange={(e) => setText(e.target.value)} />}
        right={
          result && result.rows.length > 0 ? (
            <div className="wbScroll max-h-[26rem] overflow-auto">
              <table className="wbTable">
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">{phrase === "1" ? "Word" : "Phrase"}</th>
                    <th scope="col">Uses</th>
                    <th scope="col">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr key={r.term}>
                      <td className="tabular-nums text-muted">{r.rank}</td>
                      <td className="font-semibold break-words">{r.term}</td>
                      <td className="tabular-nums">{r.count.toLocaleString("en-US")}</td>
                      <td className="min-w-[7rem]">
                        <div className="flex items-center gap-2">
                          <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
                            <span className="block h-full rounded-full bg-action" style={{ width: `${Math.max(2, (r.count / top) * 100)}%` }} />
                          </span>
                          <span className="w-12 text-right text-[0.78rem] tabular-nums text-muted">{r.percent.toFixed(1)}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="wbEmpty">
              <Icon name="sort" size={22} />
              <span>{text.trim() === "" ? "Paste some text to see which words it uses most." : "Nothing matches these settings. Try lowering Min length or Min uses."}</span>
            </div>
          )
        }
      />

      <p className="wbHint">
        Words are runs of letters and digits, with apostrophes kept inside words (don&apos;t counts as one word). Hyphenated words count as two. The list of common words is English only, so skip it for other languages. Phrases are counted as overlapping runs of neighbouring words, so &ldquo;red car red car&rdquo; has two uses of &ldquo;red car&rdquo;. Nothing is uploaded.
      </p>
    </div>
  );
}
