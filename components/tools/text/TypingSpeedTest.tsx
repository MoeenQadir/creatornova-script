"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { PASSAGES, scoreTyping, speedBand } from "@/lib/tools/typingtest.logic";
import { StatCard } from "../shared/Workbench";

export function TypingSpeedTest() {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const target = PASSAGES[index];
  const done = finishedAt !== null;

  useEffect(() => {
    if (startedAt === null || done) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [startedAt, done]);

  function onChange(value: string) {
    if (done) return;
    const next = value.slice(0, target.length);
    const t = Date.now();
    if (startedAt === null && next.length > 0) {
      setStartedAt(t);
      setNow(t);
    }
    setTyped(next);
    if (next.length >= target.length) setFinishedAt(t);
  }

  function restart(newIndex?: number) {
    setTyped("");
    setStartedAt(null);
    setFinishedAt(null);
    setNow(0);
    if (newIndex !== undefined) setIndex(newIndex);
    window.setTimeout(() => areaRef.current?.focus(), 0);
  }

  function newPassage() {
    let next = Math.floor(Math.random() * PASSAGES.length);
    if (next === index) next = (next + 1) % PASSAGES.length;
    restart(next);
  }

  const elapsed = startedAt === null ? 0 : (finishedAt ?? Math.max(now, startedAt)) - startedAt;
  const stats = scoreTyping(target, typed, elapsed);
  const live = startedAt !== null && elapsed > 1500;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Typing test actions">
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={newPassage}>
            <Icon name="swap" size={15} /> New passage
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => restart()} disabled={typed === "" && !done}>
            Restart
          </button>
        </div>
        <div className="wbGroup">
          <span className="wbHint">The clock starts with your first key and stops when you finish the passage.</span>
        </div>
      </div>

      <div
        className="wbPane"
        onClick={() => areaRef.current?.focus()}
        role="presentation"
      >
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="type" size={14} /> Type this
          </span>
          <span className="wbHint">{typed.length} / {target.length} characters</span>
        </div>
        <p className="wbPaneBody select-none p-4 font-mono text-[1.05rem] leading-8" aria-label="Passage to type">
          {[...target].map((ch, i) => {
            let cls = "text-muted";
            if (i < typed.length) cls = typed[i] === ch ? "text-ink" : "rounded bg-danger/15 text-danger";
            const isCursor = i === typed.length && !done;
            return (
              <span key={i} className={`${cls} ${isCursor ? "border-b-2 border-action" : ""}`}>
                {ch}
              </span>
            );
          })}
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="typing-input" className="text-[0.82rem] font-semibold text-ink">
          {done ? "Finished. See your result below" : "Start typing here"}
        </label>
        <textarea
          id="typing-input"
          ref={areaRef}
          className="wbArea min-h-[7rem] font-mono"
          value={typed}
          disabled={done}
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => e.preventDefault()}
          placeholder="Click here and start typing the passage above…"
        />
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
        <StatCard emphasis label="Speed (net)" value={live || done ? `${stats.netWpm} WPM` : "—"} hint={done ? speedBand(stats.netWpm) : "after errors are subtracted"} />
        <StatCard label="Raw speed" value={live || done ? `${stats.grossWpm} WPM` : "—"} hint="all characters typed" />
        <StatCard label="Accuracy" value={typed === "" ? "—" : `${stats.accuracy}%`} hint={`${stats.incorrectChars} wrong character${stats.incorrectChars === 1 ? "" : "s"}`} />
        <StatCard label="Time" value={startedAt === null ? "—" : `${stats.elapsedSeconds}s`} />
      </div>

      {done && (
        <div className="wbPane">
          <div className="wbPaneBody flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-[0.95rem]">
              <strong>{stats.netWpm} WPM</strong> at <strong>{stats.accuracy}%</strong> accuracy — {speedBand(stats.netWpm).toLowerCase()}. Errors are not corrected automatically, so they count against your net speed.
            </p>
            <button type="button" className="wbBtn wbBtnPrimary" onClick={newPassage}>
              Try another passage
            </button>
          </div>
        </div>
      )}

      <p className="wbHint">
        One word is five characters, spaces included (the standard WPM convention). Net speed subtracts uncorrected errors. Passages are original text written for this tool, and nothing you type is stored or sent anywhere.
      </p>
    </div>
  );
}
