"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { keywordDensity, PLATFORM_LIMITS, sentenceStats, smsInfo, speakingMinutes, wordStats } from "@/lib/tools/wordcount.logic";
import { CopyButton, MeterBar, SegmentedControl, StatCard } from "../shared/Workbench";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const DRAFT_KEY = "tn-word-counter-draft";

/**
 * Word Counter — full text analytics: live stats, keyword and 2-word
 * phrase density, sentence-rhythm chart with the longest sentence, and
 * .txt / .md / .docx file input. Everything runs in the browser.
 */
export function WordCounter() {
  const [text, setText] = useState("");
  const [excludeStopwords, setExcludeStopwords] = useState(true);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [restored, setRestored] = useState(false);
  const loadedDraft = useRef(false);

  // Keep the text in this browser so a refresh or a closed tab does not lose it.
  useEffect(() => {
    try {
      const draft = localStorage.getItem(DRAFT_KEY);
      if (draft) {
        setText(draft);
        setRestored(true);
      }
    } catch {
      // Storage blocked: nothing to restore.
    }
    loadedDraft.current = true;
  }, []);
  useEffect(() => {
    if (!loadedDraft.current) return;
    const t = window.setTimeout(() => {
      try {
        if (text) localStorage.setItem(DRAFT_KEY, text.slice(0, 500_000));
        else localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Storage full or blocked: the counter still works.
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [text]);

  const stats = useMemo(() => wordStats(text), [text]);
  const density = useMemo(() => keywordDensity(text, { excludeStopwords, topN: 12 }), [text, excludeStopwords]);
  const sentences = useMemo(() => sentenceStats(text), [text]);
  const speak = useMemo(() => speakingMinutes(stats.words), [stats.words]);
  const sms = useMemo(() => smsInfo(text), [text]);
  const maxBucket = Math.max(1, ...sentences.buckets.map((b) => b.count));
  const longestWords = (sentences.longest.match(/\S+/g) ?? []).length;

  const summary = useMemo(
    () =>
      [
        `Words: ${stats.words}`,
        `Characters: ${stats.characters}`,
        `Characters (no spaces): ${stats.charactersNoSpaces}`,
        `Sentences: ${stats.sentences}`,
        `Paragraphs: ${stats.paragraphs}`,
        `Reading time: ${stats.readingMinutes} min`,
        `Speaking time: ${speak} min`,
      ].join("\n"),
    [stats, speak],
  );

  async function onFile(file: File) {
    setFileError(null);
    if (file.size > MAX_FILE_BYTES) {
      setFileError("That file is larger than 5 MB.");
      return;
    }
    const name = file.name.toLowerCase();
    try {
      if (name.endsWith(".docx")) {
        const mammoth = await import("mammoth");
        const result = await (
          mammoth as unknown as {
            extractRawText: (o: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
          }
        ).extractRawText({ arrayBuffer: await file.arrayBuffer() });
        setText(result.value);
        setFileName(file.name);
        return;
      }
      if (name.endsWith(".txt") || name.endsWith(".md") || file.type.startsWith("text/")) {
        setText(await file.text());
        setFileName(file.name);
        return;
      }
      setFileError("Supported: .txt, .md and .docx files.");
    } catch {
      setFileError("Could not read that file.");
    }
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Word counter actions">
        <div className="wbGroup">
          <span className="wbLabel">Source</span>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.md,.docx,text/plain"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
              e.currentTarget.value = "";
            }}
          />
          <button type="button" className="wbBtn" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={15} /> Load file
          </button>
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Keyword density</span>
          <SegmentedControl
            options={[
              { value: "skip", label: "Skip common words", hint: "Ignore a short list of English stopwords." },
              { value: "all", label: "Include all words", hint: "Count every word, including the and of." },
            ]}
            value={excludeStopwords ? "skip" : "all"}
            onChange={(v) => setExcludeStopwords(v === "skip")}
            ariaLabel="Common words in keyword density"
          />
        </div>
        <div className="wbGroup">
          <CopyButton text={stats.words === 0 ? "" : summary} label="Copy statistics" />
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setText("");
              setFileName(null);
              setFileError(null);
              setRestored(false);
            }}
            disabled={text.length === 0 && fileName === null}
          >
            <Icon name="eraser" size={15} /> Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">{stats.words.toLocaleString()} words</span>
        <span className="wbChip">{stats.characters.toLocaleString()} characters</span>
        <span className="wbChip">{stats.charactersNoSpaces.toLocaleString()} without spaces</span>
        <span className="wbChip">{stats.sentences.toLocaleString()} sentences</span>
        <span className="wbChip">{stats.paragraphs.toLocaleString()} paragraphs</span>
        {stats.words > 0 ? (
          <span className="wbChip wbChipOk">
            {stats.readingMinutes} min read · {speak} min spoken
          </span>
        ) : (
          <span className="wbChip wbChipWarn">Paste text or load a file to start</span>
        )}
        {fileName && <span className="wbChip">Loaded: {fileName}</span>}
        {restored && !fileName && text && <span className="wbChip">Restored from your last visit</span>}
      </div>

      {fileError && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {fileError}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="alignLeft" size={14} /> Your text
            </span>
            <span className="wbHint">statistics update as you type</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="wc-text" className="text-[0.82rem] font-semibold text-ink">
                Your text
              </label>
              <textarea
                id="wc-text"
                className="textarea min-h-[260px]"
                rows={10}
                placeholder="Type or paste your text here — statistics update as you type."
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
            <p className="wbHint">
              Load a .txt, .md or .docx file up to 5 MB, or paste text. Files are read in this tab
              and are not uploaded. Your text is kept in this browser until you press Clear.
            </p>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="clock" size={14} /> Pace and sentences
            </span>
            <span className="wbHint">reading and speaking time</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="grid grid-cols-2 gap-2">
              <StatCard
                label="Reading time"
                value={`${stats.readingMinutes} min`}
                hint="whole minutes at 200 words/min"
              />
              <StatCard
                label="Speaking time"
                value={`${speak} min`}
                hint="whole minutes at 150 words/min"
              />
              <StatCard
                label="Average sentence"
                value={`${sentences.average} words`}
                hint="Across every sentence found"
              />
              <StatCard
                label="Longest sentence"
                value={longestWords > 0 ? `${longestWords} words` : "—"}
                hint="Word count of the longest one"
              />
            </div>
            <p className="wbHint">
              Times are whole minutes, rounded up, so a short note still reads as 1 min. The longest
              sentence is quoted in the sentence-length panel once there are at least three
              sentences.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5" role="status" aria-live="polite">
        <StatCard
          emphasis
          label="Words"
          value={stats.words.toLocaleString()}
          hint="Split on whitespace"
          copyValue={String(stats.words)}
        />
        <StatCard
          label="Characters"
          value={stats.characters.toLocaleString()}
          hint="Including spaces and line breaks"
        />
        <StatCard
          label="Without spaces"
          value={stats.charactersNoSpaces.toLocaleString()}
          hint="All whitespace removed"
        />
        <StatCard
          label="Sentences"
          value={stats.sentences.toLocaleString()}
          hint="Split on . ! or ?"
        />
        <StatCard
          label="Paragraphs"
          value={stats.paragraphs.toLocaleString()}
          hint="Separated by blank lines"
        />
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="ruler" size={14} /> Will it fit?
          </span>
          <span className="wbHint">length limits on popular sites</span>
        </div>
        <div className="wbPaneBody grid gap-x-6 gap-y-3 p-3 sm:grid-cols-2">
          {PLATFORM_LIMITS.map((limit) => {
            const used = limit.unit === "words" ? stats.words : stats.characters;
            const pct = (used / limit.max) * 100;
            const over = used - limit.max;
            return (
              <div key={limit.label} title={limit.note}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-[0.78rem]">
                  <span className="font-semibold text-ink">{limit.label}</span>
                  <span className={`tabular-nums ${over > 0 ? "font-semibold text-danger" : "text-muted"}`}>
                    {used.toLocaleString()} / {limit.max.toLocaleString()}
                    {limit.unit === "words" ? " words" : ""}
                    {over > 0 ? ` (${over.toLocaleString()} over)` : ""}
                  </span>
                </div>
                <MeterBar
                  value={pct}
                  height={6}
                  tone={pct > 100 ? "danger" : pct > 90 ? "warning" : "success"}
                  ariaLabel={`${limit.label}: ${used} of ${limit.max} ${limit.unit}`}
                />
              </div>
            );
          })}
          <div className="rounded-lg border border-line bg-canvas p-2.5 text-[0.8rem] text-ink sm:col-span-2" role="status">
            <span className="font-semibold">SMS: </span>
            {sms.parts === 0
              ? "an empty text."
              : `${sms.parts} message${sms.parts > 1 ? "s" : ""}, ${sms.remaining} characters left in the last one. `}
            {sms.encoding === "Unicode"
              ? "Urdu, emoji or special characters make every message hold only 70 characters (67 when split)."
              : "Plain English letters fit 160 characters per message (153 when split)."}
          </div>
        </div>
      </div>

      {stats.words > 20 && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="sort" size={14} /> Keyword density
            </span>
            <span className="wbHint">
              {excludeStopwords ? "common words ignored" : "every word counted"}
            </span>
          </div>
          <div className="wbScroll overflow-x-auto">
            <table className="wbTable">
              <thead>
                <tr>
                  <th scope="col">Keyword or phrase</th>
                  <th scope="col" className="text-right">
                    Uses
                  </th>
                  <th scope="col" className="text-right">
                    Density
                  </th>
                </tr>
              </thead>
              <tbody>
                {density.map((row) => (
                  <tr key={row.phrase}>
                    <td>{row.phrase}</td>
                    <td className="num">{row.count}</td>
                    <td className="num">{row.density.toFixed(1)}%</td>
                  </tr>
                ))}
                {density.length === 0 && (
                  <tr>
                    <td colSpan={3}>No word repeats enough to show yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line px-3 py-2">
            <p className="wbHint">
              Density is the share of all single words, so a two-word phrase can show more than
              100%. Phrases are counted from adjacent word pairs.
            </p>
          </div>
        </div>
      )}

      {sentences.lengths.length > 2 && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="activity" size={14} /> Sentence lengths
            </span>
            <span className="wbHint">{sentences.lengths.length} sentences measured</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {sentences.buckets.map((b) => (
                <StatCard
                  key={b.label}
                  label={`${b.label} words`}
                  value={b.count}
                  hint={<MeterBar value={(b.count / maxBucket) * 100} height={6} />}
                />
              ))}
            </div>
            <p className="wbHint">
              Average sentence: {sentences.average} words.
              {sentences.longest
                ? ` Longest (${longestWords} words): "${sentences.longest.slice(0, 140)}${
                    sentences.longest.length > 140 ? "…" : ""
                  }"`
                : ""}
            </p>
          </div>
        </div>
      )}

      <p className="wbHint">
        All counting runs in this tab. Reading and speaking times are whole-minute estimates at 200
        and 150 words per minute. Sentences split on . ! and ?, paragraphs on blank lines, and
        keyword density uses a short English stopword list.
      </p>
    </div>
  );
}
