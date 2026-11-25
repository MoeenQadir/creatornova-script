"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { TAP_RESET_MS, beatSeconds, tapTempo, tapsInWindow, tempoName } from "@/lib/tools/tempo.logic";
import { CopyButton, StatCard } from "../shared/Workbench";

const KEEP = 64;

export function BpmCounter() {
  const [taps, setTaps] = useState<number[]>([]);
  const [pulse, setPulse] = useState(false);
  const pulseTimer = useRef<number | null>(null);
  const tapRef = useRef<() => void>(() => {});

  const bpm = tapTempo(taps);
  const used = taps.length > 0 ? tapsInWindow(taps) : 0;
  const rounded = bpm === null ? null : Math.round(bpm);

  function tap() {
    const now = performance.now();
    setTaps((t) => [...t, now].slice(-KEEP));
    setPulse(true);
    if (pulseTimer.current !== null) window.clearTimeout(pulseTimer.current);
    pulseTimer.current = window.setTimeout(() => setPulse(false), 90);
  }

  useEffect(() => {
    tapRef.current = tap;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.repeat || e.code !== "Space" || (t && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(t.tagName))) return;
      e.preventDefault();
      tapRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (pulseTimer.current !== null) window.clearTimeout(pulseTimer.current);
    };
  }, []);

  const text = bpm === null ? "" : `${bpm} BPM`;

  return (
    <div className="wb">
      <div className="wbPane">
        <div className="wbPaneBody flex flex-col items-center gap-4 p-4">
          <div className="text-center">
            <div className="text-[3.4rem] font-extrabold leading-none tabular-nums text-ink" data-testid="bpm-value" aria-live="polite">
              {bpm === null ? "--" : bpm.toFixed(1)}
            </div>
            <div className="mt-1 text-[0.9rem] font-semibold uppercase tracking-wide text-muted" data-testid="bpm-name">
              {rounded === null ? "BPM · tap twice to start" : `BPM · about ${rounded} · ${tempoName(bpm ?? rounded)}`}
            </div>
          </div>

          <button
            type="button"
            onClick={tap}
            data-testid="bpm-tap"
            aria-label="Tap to the beat"
            className={`flex h-36 w-full max-w-md select-none items-center justify-center rounded-2xl border-2 text-[1.15rem] font-bold transition-colors ${pulse ? "border-action bg-action text-white" : "border-line bg-white text-ink"}`}
          >
            <span className="inline-flex items-center gap-2">
              <Icon name="activity" size={20} /> Tap here, or press the space bar
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" className="wbBtn" onClick={() => setTaps([])} disabled={taps.length === 0} data-testid="bpm-reset">
              Reset
            </button>
            {text && <CopyButton text={text} label="Copy BPM" />}
          </div>
          <p className="text-[0.82rem] text-muted" aria-live="polite" data-testid="bpm-status">
            {taps.length === 0
              ? "Tap along with the music. The first tap only starts the clock."
              : taps.length === 1
                ? "One tap so far. Tap again to get a tempo."
                : `${taps.length} ${taps.length === 1 ? "tap" : "taps"} counted, ${used} used for the average.`}
          </p>
        </div>
      </div>

      {bpm !== null && (
        <div className="wbGrid grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="bpm-stats">
          <StatCard label="Rounded" value={`${rounded}`} hint="BPM" copyValue={`${rounded}`} emphasis />
          <StatCard label="Half time" value={(bpm / 2).toFixed(1)} hint="BPM" copyValue={(bpm / 2).toFixed(1)} />
          <StatCard label="Double time" value={(bpm * 2).toFixed(1)} hint="BPM" copyValue={(bpm * 2).toFixed(1)} />
          <StatCard label="Per beat" value={`${Math.round(beatSeconds(bpm) * 1000)} ms`} hint="between beats" copyValue={`${Math.round(beatSeconds(bpm) * 1000)}`} />
        </div>
      )}

      <p className="wbHint">
        The tool averages the gaps between your last eight taps, so a steady rhythm settles after four or five taps. A pause longer than {TAP_RESET_MS / 1000} seconds starts a fresh count, and Reset clears everything. The first tap only starts the clock, which is why you need two taps for a number. Nothing is recorded or uploaded, and the result is worked out in your browser.
      </p>
    </div>
  );
}
