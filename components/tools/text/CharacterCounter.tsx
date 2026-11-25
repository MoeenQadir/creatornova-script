"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { countCharacters } from "@/lib/tools/charcount.logic";
import {
  CopyButton,
  MeterBar,
  SegmentedControl,
  SliderField,
  StatCard,
} from "../shared/Workbench";

const LIMITS = ["160", "280", "500", "1000", "3000"];

/** Minutes → "1 min 12 s" without ever showing a bare "0 min". */
function formatDuration(minutes: number): string {
  if (minutes <= 0) return "0 s";
  const totalSeconds = Math.round(minutes * 60);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs} s`;
  return secs === 0 ? `${mins} min` : `${mins} min ${secs} s`;
}

export function CharacterCounter() {
  const [text, setText] = useState("");
  const [limit, setLimit] = useState(280);

  const stats = useMemo(() => countCharacters(text), [text]);

  const sentences = useMemo(() => {
    if (stats.words === 0) return 0;
    const found = text.split(/[.!?]+/).filter((s) => s.trim() !== "").length;
    return Math.max(1, found);
  }, [text, stats.words]);

  const paragraphs = useMemo(() => {
    if (text.trim() === "") return 0;
    const found = text.split(/\n\s*\n/).filter((p) => p.trim() !== "").length;
    return Math.max(1, found);
  }, [text]);

  const readingMinutes = stats.words / 200;
  const speakingMinutes = stats.words / 130;
  const usedPct = limit > 0 ? (stats.characters / limit) * 100 : 0;
  const remaining = limit - stats.characters;
  const over = remaining < 0;
  const tone = over ? "danger" : usedPct >= 85 ? "warning" : "success";

  const summary = useMemo(
    () =>
      [
        `Characters: ${stats.characters.toLocaleString()}`,
        `Characters without spaces: ${stats.charactersNoSpaces.toLocaleString()}`,
        `Words: ${stats.words.toLocaleString()}`,
        `Sentences: ${sentences.toLocaleString()}`,
        `Paragraphs: ${paragraphs.toLocaleString()}`,
        `Lines: ${stats.lines.toLocaleString()}`,
        `Reading time: ${formatDuration(readingMinutes)}`,
        `Speaking time: ${formatDuration(speakingMinutes)}`,
      ].join("\n"),
    [stats, sentences, paragraphs, readingMinutes, speakingMinutes],
  );

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Character counter actions">
        <div className="wbGroup">
          <span className="wbLabel">Limit</span>
          <SegmentedControl
            options={LIMITS.map((l) => ({ value: l, label: l }))}
            value={String(limit)}
            onChange={(value) => setLimit(Number(value))}
            ariaLabel="Character limit preset"
          />
        </div>
        <div className="wbGroup">
          <CopyButton text={stats.characters === 0 ? "" : summary} label="Copy counts" />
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
        <span className="wbChip">{stats.characters.toLocaleString()} characters</span>
        <span className="wbChip">{stats.words.toLocaleString()} words</span>
        <span className="wbChip">
          {stats.characters.toLocaleString()} / {limit.toLocaleString()} used
        </span>
        {stats.characters > 0 && (
          <span className={`wbChip ${over ? "wbChipBad" : usedPct >= 85 ? "wbChipWarn" : "wbChipOk"}`}>
            {over
              ? `${Math.abs(remaining).toLocaleString()} over the limit`
              : `${remaining.toLocaleString()} characters left`}
          </span>
        )}
        <span className="wbChip">{stats.lines.toLocaleString()} lines</span>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="hash" size={14} /> Your text
            </span>
            <span className="wbHint">counts update live</span>
          </div>
          <div className="wbPaneBody">
            <label htmlFor="cc-text" className="sr-only">
              Your text
            </label>
            <textarea
              id="cc-text"
              className="wbArea"
              placeholder="Type or paste your text here — counts update as you type."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="gauge" size={14} /> Limit and pace
            </span>
            <span className="wbHint">{limit.toLocaleString()} char limit</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            <SliderField
              id="cc-limit"
              label="Character limit"
              value={limit}
              min={50}
              max={5000}
              step={10}
              onChange={setLimit}
              format={(v) => `${v.toLocaleString()} chars`}
              hint="Pick the limit your platform enforces. The meter fills as you approach it."
            />

            <MeterBar
              value={usedPct}
              tone={tone}
              label={
                over
                  ? `Over by ${Math.abs(remaining).toLocaleString()} characters`
                  : `${remaining.toLocaleString()} characters remaining`
              }
              showValue
              height={12}
            />

            {stats.words === 0 ? (
              <div className="wbEmpty py-6">
                <Icon name="clock" size={20} />
                <span>Type or paste text to see reading and speaking time.</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <StatCard
                  label="Reading time"
                  value={formatDuration(readingMinutes)}
                  hint="at 200 words per minute"
                />
                <StatCard
                  label="Speaking time"
                  value={formatDuration(speakingMinutes)}
                  hint="at 130 words per minute"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          emphasis
          label="Characters"
          value={stats.characters.toLocaleString()}
          hint="Including spaces and line breaks"
          copyValue={String(stats.characters)}
        />
        <StatCard
          label="Without spaces"
          value={stats.charactersNoSpaces.toLocaleString()}
          hint="Whitespace stripped"
        />
        <StatCard
          label="Words"
          value={stats.words.toLocaleString()}
          hint="Split on whitespace"
        />
        <StatCard label="Sentences" value={sentences.toLocaleString()} hint="Ends at . ! or ?" />
        <StatCard
          label="Paragraphs"
          value={paragraphs.toLocaleString()}
          hint="Separated by blank lines"
        />
        <StatCard label="Lines" value={stats.lines.toLocaleString()} hint="Split on newlines" />
      </div>

      <p className="wbHint">
        Everything is counted in this tab. Nothing is uploaded. Reading and speaking times are
        estimates at 200 and 130 words per minute. A trailing newline counts as one more line.
      </p>
    </div>
  );
}
