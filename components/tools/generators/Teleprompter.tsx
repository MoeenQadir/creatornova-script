"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { formatClock } from "@/lib/tools/noise.logic";
import { FONT_MAX, FONT_MIN, WPM_DEFAULT, WPM_MAX, WPM_MIN, clampWpm, countWords, elapsedForOffset, paceName, readSeconds, scrollOffset } from "@/lib/tools/teleprompter.logic";
import { SliderField } from "../shared/Workbench";

const SAMPLE =
  "Welcome, and thank you for joining me today. In the next few minutes I want to show you three simple ideas that make any talk easier to follow.\n\nFirst, start with the point. Tell people what you are about to say before you say it. Second, keep your sentences short and speak them slowly. A pause feels longer to you than it does to the audience. Third, look up. Read a line, glance at the camera, and then carry on.\n\nA teleprompter keeps your words in front of you so your eyes stay close to the lens. Set the speed to match how you really talk, and the text will move at your pace. If you fall behind, slow it down. If you run ahead, speed it up. That is all there is to it. Thank you, and let us begin.";

const BAND = 0.3;

export function Teleprompter() {
  const [script, setScript] = useState(SAMPLE);
  const [wpm, setWpm] = useState(WPM_DEFAULT);
  const [font, setFont] = useState(52);
  const [mirror, setMirror] = useState(false);
  const [countdown, setCountdown] = useState(true);
  const [running, setRunning] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const [vh, setVh] = useState(360);
  const [full, setFull] = useState(false);

  const viewport = useRef<HTMLDivElement | null>(null);
  const inner = useRef<HTMLDivElement | null>(null);
  const text = useRef<HTMLDivElement | null>(null);
  const raf = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const last = useRef(0);
  const liveWpm = useRef(wpm);
  const lastShown = useRef(0);
  const countTimer = useRef<number | null>(null);

  const words = countWords(script);
  const duration = readSeconds(words, wpm);

  function maxOffset() {
    return text.current?.offsetHeight ?? 0;
  }

  function apply(offset: number) {
    if (inner.current) inner.current.style.transform = `translateY(${-offset}px)`;
  }

  function cancelLoop() {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
  }

  function loop(now: number) {
    const dt = Math.min(0.25, (now - last.current) / 1000);
    last.current = now;
    elapsedRef.current += dt;
    const total = readSeconds(countWords(text.current?.textContent ?? ""), liveWpm.current);
    const off = scrollOffset(elapsedRef.current, total, maxOffset());
    apply(off);
    if (now - lastShown.current > 250) {
      lastShown.current = now;
      setElapsed(Math.min(elapsedRef.current, total));
    }
    if (elapsedRef.current >= total) {
      setElapsed(total);
      setRunning(false);
      setDone(true);
      raf.current = null;
      return;
    }
    raf.current = requestAnimationFrame(loop);
  }

  function begin() {
    cancelLoop();
    last.current = performance.now();
    setRunning(true);
    setDone(false);
    raf.current = requestAnimationFrame(loop);
  }

  function clearCountdown() {
    if (countTimer.current !== null) window.clearInterval(countTimer.current);
    countTimer.current = null;
    setCount(null);
  }

  function start() {
    if (words === 0) return;
    if (done || elapsedRef.current >= readSeconds(words, wpm)) restart(false);
    if (countdown && elapsedRef.current === 0) {
      let n = 3;
      setCount(n);
      countTimer.current = window.setInterval(() => {
        n -= 1;
        if (n <= 0) {
          clearCountdown();
          begin();
        } else {
          setCount(n);
        }
      }, 1000);
    } else {
      begin();
    }
  }

  function pause() {
    cancelLoop();
    clearCountdown();
    setRunning(false);
  }

  function restart(keepRunning = false) {
    cancelLoop();
    clearCountdown();
    elapsedRef.current = 0;
    apply(0);
    setElapsed(0);
    setDone(false);
    setRunning(false);
    if (keepRunning) begin();
  }

  const busy = running || count !== null;
  const toggle = () => (busy ? pause() : start());
  const toggleRef = useRef(toggle);
  const changeRef = useRef<(d: number) => void>(() => {});
  useEffect(() => {
    toggleRef.current = toggle;
    changeRef.current = (d: number) => changeSpeed(clampWpm(liveWpm.current + d));
  });

  // Keep the place in the script when the speed changes.
  function changeSpeed(next: number) {
    const w = clampWpm(next);
    const max = maxOffset();
    const total = readSeconds(words, w);
    const offset = scrollOffset(elapsedRef.current, readSeconds(words, liveWpm.current), max);
    elapsedRef.current = elapsedForOffset(offset, total, max);
    liveWpm.current = w;
    setWpm(w);
    setElapsed(elapsedRef.current);
  }

  useEffect(() => {
    liveWpm.current = wpm;
  }, [wpm]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
      if (typing) return;
      // A focused button already turns the space bar into a click, so leave that to the browser.
      if (e.code === "Space") {
        if (t && t.tagName === "BUTTON") return;
        e.preventDefault();
        toggleRef.current();
      } else if (e.code === "ArrowUp") {
        e.preventDefault();
        changeRef.current(5);
      } else if (e.code === "ArrowDown") {
        e.preventDefault();
        changeRef.current(-5);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === viewport.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    const el = viewport.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setVh(el.clientHeight));
    ro.observe(el);
    setVh(el.clientHeight);
    return () => ro.disconnect();
  }, []);

  // Editing the text or size changes the length, so start again from the top.
  useEffect(() => {
    if (!running && count === null) {
      elapsedRef.current = 0;
      apply(0);
      setElapsed(0);
      setDone(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, font]);

  useEffect(
    () => () => {
      cancelLoop();
      if (countTimer.current !== null) window.clearInterval(countTimer.current);
    },
    [],
  );

  function fullscreen() {
    const el = viewport.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  }

  const remaining = Math.max(0, duration - elapsed);
  const bandY = Math.round(vh * BAND);

  return (
    <div className="wb">
      <div className="wbGrid">
        <div className="wbPane min-w-0">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="fileText" size={14} /> Your script
            </span>
            <div className="flex items-center gap-2">
              <button type="button" className="wbBtn" onClick={() => setScript(SAMPLE)}>
                Sample
              </button>
              <button type="button" className="wbBtn" onClick={() => setScript("")} disabled={script === ""}>
                Clear
              </button>
            </div>
          </div>
          <div className="wbPaneBody flex flex-col gap-2 p-3">
            <label htmlFor="tp-script" className="sr-only">
              Script
            </label>
            <textarea id="tp-script" className="wbArea min-h-[16rem]" value={script} onChange={(e) => setScript(e.target.value)} placeholder="Paste or type what you want to read." spellCheck />
            <p className="text-[0.82rem] text-muted tabular-nums" data-testid="tp-estimate">
              {words === 0 ? "No words yet." : `${words.toLocaleString("en-US")} words, about ${formatClock(duration)} at ${wpm} words a minute (${paceName(wpm).toLowerCase()}).`}
            </p>
          </div>
        </div>

        <div className="wbPane min-w-0">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">Preview</span>
            <span className="wbHint tabular-nums" data-testid="tp-status">
              {count !== null ? `Starting in ${count}` : done ? "Finished" : `${formatClock(elapsed)} of ${formatClock(duration)}`}
            </span>
          </div>
          <div className="wbPaneBody p-3">
            <div
              ref={viewport}
              className="relative overflow-hidden rounded-lg bg-black text-white"
              style={{ transform: mirror ? "scaleX(-1)" : undefined, height: full ? "100vh" : "22rem" }}
              data-testid="tp-viewport"
              aria-label="Teleprompter preview"
            >
              <div ref={inner} data-testid="tp-inner" style={{ paddingTop: bandY, paddingBottom: Math.max(0, vh - bandY), willChange: "transform" }}>
                <div ref={text} className="whitespace-pre-wrap px-6 text-center font-semibold leading-snug" style={{ fontSize: font }}>
                  {script || " "}
                </div>
              </div>
              <div className="pointer-events-none absolute inset-x-0 border-y-2 border-action/70 bg-action/10" style={{ top: bandY - 4, height: Math.round(font * 1.35) + 8 }} aria-hidden="true" />
              {count !== null && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-[6rem] font-extrabold" data-testid="tp-count">{count}</div>}
            </div>
          </div>
        </div>
      </div>

      <div className="wbBar" role="toolbar" aria-label="Teleprompter controls">
        <div className="wbGroup flex flex-wrap items-center gap-2">
          <button type="button" className={`wbBtn ${busy ? "wbBtnDanger" : "wbBtnPrimary"}`} onClick={toggle} aria-pressed={busy} disabled={words === 0} data-testid="tp-toggle">
            <Icon name={busy ? "close" : "activity"} size={15} /> {busy ? "Pause" : elapsed > 0 && !done ? "Resume" : "Start"}
          </button>
          <button type="button" className="wbBtn" onClick={() => restart(false)} data-testid="tp-restart">
            Restart
          </button>
          <button type="button" className="wbBtn" onClick={fullscreen}>
            Full screen
          </button>
        </div>
        <div className="wbGroup flex flex-wrap items-center gap-4">
          <label className="wbSwitch">
            <input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /> Mirror text
          </label>
          <label className="wbSwitch">
            <input type="checkbox" checked={countdown} onChange={(e) => setCountdown(e.target.checked)} /> 3 second countdown
          </label>
        </div>
      </div>

      <div className="wbGrid">
        <SliderField id="tp-speed" label="Speed" value={wpm} min={WPM_MIN} max={WPM_MAX} step={5} onChange={changeSpeed} format={(v) => `${v} words a minute`} hint="Most people speak at 130 to 160. Use the up and down arrow keys to change it while reading." />
        <SliderField id="tp-font" label="Text size" value={font} min={FONT_MIN} max={FONT_MAX} step={2} onChange={setFont} format={(v) => `${v} px`} />
      </div>

      <p className="wbHint">
        The text moves at a steady speed, worked out from the number of words and your speed in words a minute, so the last line reaches the reading line at the end of the time shown. The highlighted band is the reading line. Press the space bar to start and pause, and the up and down arrow keys to change the speed without losing your place. Turn on Mirror text if you read the script off a glass reflector in front of a camera lens. Your script stays in this browser tab and is never uploaded or saved.
      </p>
    </div>
  );
}
