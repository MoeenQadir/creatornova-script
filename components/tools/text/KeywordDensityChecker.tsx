"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { analyzeDensity, densityNote } from "@/lib/tools/keyworddensity.logic";
import { CopyButton, SegmentedControl, StatCard, type SegOption } from "../shared/Workbench";

type Size = "1" | "2" | "3";

const SIZES: SegOption<Size>[] = [
  { value: "1", label: "Single words" },
  { value: "2", label: "2-word phrases" },
  { value: "3", label: "3-word phrases" },
];

const SAMPLE =
  "Fast online tools should respect your privacy. A good online tool opens quickly, works in the browser and never asks you to upload files. Privacy-first tools keep your files on your device, so online tools can be both fast and private.";

export function KeywordDensityChecker() {
  const [text, setText] = useState(SAMPLE);
  const [size, setSize] = useState<Size>("1");
  const [ignoreStop, setIgnoreStop] = useState(true);
  const [minCount, setMinCount] = useState(2);

  const result = useMemo(
    () => analyzeDensity(text, { size: Number(size) as 1 | 2 | 3, ignoreStopWords: ignoreStop, minCount, limit: 50 }),
    [text, size, ignoreStop, minCount],
  );

  const csv = useMemo(
    () => ["phrase,count,density_percent", ...result.rows.map((r) => `"${r.phrase.replace(/"/g, '""')}",${r.count},${r.density}`)].join("\n"),
    [result],
  );

  const top = result.rows[0];

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Keyword density options">
        <div className="wbGroup">
          <span className="wbLabel">Count</span>
          <SegmentedControl options={SIZES} value={size} onChange={setSize} ariaLabel="Phrase length" />
        </div>
        <div className="wbGroup">
          <label className="flex items-center gap-1.5 text-[0.85rem] font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-[var(--color-action)]" checked={ignoreStop} onChange={(e) => setIgnoreStop(e.target.checked)} />
            Ignore common English words
          </label>
        </div>
        <div className="wbGroup">
          <label htmlFor="kd-min" className="wbLabel">Minimum count</label>
          <input id="kd-min" className="input w-20" type="number" min={1} max={50} value={minCount} onChange={(e) => setMinCount(Math.max(1, Number(e.target.value) || 1))} />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setText(SAMPLE)}>
            <Icon name="flask" size={15} /> Example
          </button>
          <CopyButton text={csv} label="Copy CSV" />
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setText("")} disabled={text === ""}>
            Clear
          </button>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="fileText" size={14} /> Your text
            </span>
            <span className="wbHint">paste an article, product page or meta text</span>
          </div>
          <textarea className="wbArea" aria-label="Text to analyse" spellCheck={false} placeholder="Paste the text you want to analyse…" value={text} onChange={(e) => setText(e.target.value)} />
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="chart" size={14} /> Most used
            </span>
            <span className="wbHint">{result.rows.length} shown</span>
          </div>
          <div className="wbScroll max-h-[22rem]">
            {result.rows.length === 0 ? (
              <div className="wbEmpty">
                <Icon name="search" size={22} />
                <span>{text.trim() === "" ? "Paste some text to see which words and phrases it repeats." : "Nothing repeats that often. Lower the minimum count."}</span>
              </div>
            ) : (
              <table className="wbTable">
                <thead>
                  <tr>
                    <th>{size === "1" ? "Word" : "Phrase"}</th>
                    <th>Count</th>
                    <th>Density</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr key={r.phrase}>
                      <td className="font-semibold">{r.phrase}</td>
                      <td className="tabular-nums">{r.count}</td>
                      <td className="tabular-nums" title={densityNote(r.density)}>
                        <span className="mr-2 inline-block h-1.5 rounded-full bg-action/70 align-middle" style={{ width: `${Math.min(60, r.density * 8)}px` }} />
                        {r.density}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <StatCard label="Total words" value={result.totalWords.toLocaleString()} />
        <StatCard label="Unique words" value={result.uniqueWords.toLocaleString()} hint={result.totalWords ? `${Math.round((result.uniqueWords / result.totalWords) * 100)}% of all words` : undefined} />
        <StatCard emphasis label="Top term" value={top ? top.phrase : "—"} hint={top ? `${top.count}× · ${top.density}% — ${densityNote(top.density)}` : undefined} />
      </div>

      <p className="wbHint">
        Density = times a term appears ÷ total words × 100. There is no magic percentage that search engines reward. Use this to spot accidental repetition and to check that your main topic actually appears. Runs entirely in your browser.
      </p>
    </div>
  );
}
