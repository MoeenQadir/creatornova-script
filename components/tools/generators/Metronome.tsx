"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { BPM_MAX, BPM_MIN, SIGNATURES, SUBDIVISIONS, beatSeconds, clampBpm, clickAt, tapTempo, tapsInWindow, tempoName, type ClickKind } from "@/lib/tools/tempo.logic";
import { volumeToGain } from "@/lib/tools/tone.logic";
import { SegmentedControl, SliderField } from "../shared/Workbench";

const TICK_MS = 25;
const AHEAD_S = 0.15;
const START_DELAY_S = 0.08;
const FREQ: Record<ClickKind, number> = { accent: 1568, beat: 1047, sub: 784 };

type WebAudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

function playClick(audio: AudioContext, time: number, kind: ClickKind, volume: number) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.value = FREQ[kind];
  const peak = Math.max(0.0002, volumeToGain(volume) * (kind === "sub" ? 0.5 : 1));
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(peak, time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(time);
  osc.stop(time + 0.07);
}

export function Metronome() {
  const [bpm, setBpm] = useState(120);
  const [bpmText, setBpmText] = useState("120");
  const [beats, setBeats] = useState(4);
  const [sub, setSub] = useState(1);
  const [volume, setVolume] = useState(70);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState<{ beat: number; kind: ClickKind } | null>(null);
  const [count, setCount] = useState(0);
  const [taps, setTaps] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<AudioContext | null>(null);
  const interval = useRef<number | null>(null);
  const timeouts = useRef<Set<number>>(new Set());
  const next = useRef({ n: 0, time: 0 });
  const live = useRef({ bpm, beats, sub, volume });

  useEffect(() => {
    live.current = { bpm, beats, sub, volume };
  });
  useEffect(() => {
    setBpmText(String(bpm));
  }, [bpm]);
  useEffect(() => {
    // A new bar length or subdivision restarts the bar so the accent lands on beat one.
    next.current.n = 0;
  }, [beats, sub]);

  function tick() {
    const audio = audioRef.current;
    if (!audio) return;
    const { bpm: b, beats: bar, sub: s, volume: v } = live.current;
    while (next.current.time < audio.currentTime + AHEAD_S) {
      const c = clickAt(next.current.n, b, bar, s);
      playClick(audio, next.current.time, c.kind, v);
      const delay = Math.max(0, (next.current.time - audio.currentTime) * 1000);
      const id = window.setTimeout(() => {
        timeouts.current.delete(id);
        setCurrent({ beat: c.beat, kind: c.kind });
        if (c.sub === 0) setCount((x) => x + 1);
      }, delay);
      timeouts.current.add(id);
      next.current.n += 1;
      next.current.time += beatSeconds(b) / s;
    }
  }

  function halt() {
    if (interval.current !== null) window.clearInterval(interval.current);
    interval.current = null;
    timeouts.current.forEach((id) => window.clearTimeout(id));
    timeouts.current.clear();
    setPlaying(false);
    setCurrent(null);
  }

  async function start() {
    setError(null);
    const AC = window.AudioContext ?? (window as WebAudioWindow).webkitAudioContext;
    if (!AC) {
      setError("This browser does not support Web Audio, so the metronome cannot make a sound.");
      return;
    }
    try {
      const audio = audioRef.current ?? new AC();
      audioRef.current = audio;
      await audio.resume();
      next.current = { n: 0, time: audio.currentTime + START_DELAY_S };
      setCount(0);
      setPlaying(true);
      tick();
      interval.current = window.setInterval(tick, TICK_MS);
    } catch {
      setError("The browser would not start audio. Click the page once and try again.");
    }
  }

  const toggle = () => (playing ? halt() : void start());
  const toggleRef = useRef(toggle);
  useEffect(() => {
    toggleRef.current = toggle;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.code !== "Space" || (t && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(t.tagName))) return;
      e.preventDefault();
      toggleRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(
    () => () => {
      if (interval.current !== null) window.clearInterval(interval.current);
      timeouts.current.forEach((id) => window.clearTimeout(id));
      void audioRef.current?.close();
    },
    [],
  );

  function commitBpm(text: string) {
    const n = Number(text);
    setBpm(Number.isFinite(n) && text.trim() !== "" ? clampBpm(n) : bpm);
    if (!(Number.isFinite(n) && text.trim() !== "")) setBpmText(String(bpm));
  }

  function tap() {
    const now = performance.now();
    setTaps((t) => {
      const list = [...t.filter((x) => now - x < 10000), now].slice(-12);
      const estimate = tapTempo(list);
      if (estimate !== null) setBpm(clampBpm(estimate));
      return list;
    });
  }

  const sig = SIGNATURES.find((s) => s.beats === beats);

  return (
    <div className="wb">
      <div className="wbPane">
        <div className="wbPaneBody flex flex-col items-center gap-4 p-4">
          <div className="text-center">
            <div className="text-[3.4rem] font-extrabold leading-none tabular-nums text-ink" data-testid="metronome-bpm" aria-live="off">
              {bpm}
            </div>
            <div className="mt-1 text-[0.9rem] font-semibold uppercase tracking-wide text-muted">
              BPM · {tempoName(bpm)}
              {sig ? ` · ${sig.beats}/${sig.unit}` : ""}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Tempo">
            {[-5, -1].map((d) => (
              <button key={d} type="button" className="wbBtn" onClick={() => setBpm((b) => clampBpm(b + d))} aria-label={`Slower by ${-d}`}>
                {d}
              </button>
            ))}
            <input
              id="mt-bpm"
              className="input w-24 text-center tabular-nums"
              type="number"
              min={BPM_MIN}
              max={BPM_MAX}
              step={1}
              aria-label="Beats per minute"
              value={bpmText}
              onChange={(e) => setBpmText(e.target.value)}
              onBlur={(e) => commitBpm(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && commitBpm((e.target as HTMLInputElement).value)}
            />
            {[1, 5].map((d) => (
              <button key={d} type="button" className="wbBtn" onClick={() => setBpm((b) => clampBpm(b + d))} aria-label={`Faster by ${d}`}>
                +{d}
              </button>
            ))}
          </div>

          <div className="w-full max-w-xl">
            <SliderField id="mt-slider" label="Tempo" value={Math.round(bpm)} min={BPM_MIN} max={BPM_MAX} step={1} onChange={(v) => setBpm(v)} format={(v) => `${v} BPM`} />
          </div>

          <div className="flex min-h-[36px] flex-wrap items-center justify-center gap-2" role="group" aria-label="Beats in the bar" data-testid="beat-dots">
            {Array.from({ length: beats }, (_, i) => {
              const on = playing && current?.beat === i;
              return (
                <span
                  key={i}
                  className={`h-7 w-7 rounded-full border-2 transition-colors ${i === 0 ? "border-action" : "border-line"} ${on ? (i === 0 ? "bg-action" : "bg-ink") : "bg-white"}`}
                  data-on={on ? "1" : "0"}
                  aria-hidden="true"
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" className="wbBtn wbBtnPrimary" onClick={toggle} aria-pressed={playing} data-testid="metronome-toggle">
              <Icon name={playing ? "close" : "activity"} size={15} /> {playing ? "Stop" : "Start"}
            </button>
            <button type="button" className="wbBtn" onClick={tap} data-testid="metronome-tap">
              Tap tempo
            </button>
            {taps.length > 0 && (
              <button type="button" className="wbBtn" onClick={() => setTaps([])}>
                Reset taps
              </button>
            )}
          </div>
          <p className="text-[0.82rem] text-muted" aria-live="polite">
            {playing ? `Playing. ${count} ${count === 1 ? "beat" : "beats"} so far.` : taps.length > 1 ? `Tap tempo from ${tapsInWindow(taps)} taps.` : "Press Start, or press the space bar."}
          </p>
          {error && (
            <p className="text-[0.85rem] font-semibold text-danger" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="wbBar" role="toolbar" aria-label="Metronome options">
        <div className="wbGroup flex flex-wrap items-center gap-2">
          <label htmlFor="mt-beats" className="wbLabel">
            Time signature
          </label>
          <select id="mt-beats" className="input" value={beats} onChange={(e) => setBeats(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((b) => {
              const s = SIGNATURES.find((x) => x.beats === b);
              return (
                <option key={b} value={b}>
                  {b} {b === 1 ? "beat" : "beats"}
                  {s ? ` (${s.beats}/${s.unit})` : ""}
                </option>
              );
            })}
          </select>
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Clicks per beat</span>
          <SegmentedControl<string> ariaLabel="Subdivision" value={String(sub)} onChange={(v) => setSub(Number(v))} options={SUBDIVISIONS.map((s) => ({ value: String(s.value), label: s.label }))} />
        </div>
        <div className="wbGroup w-full max-w-xs">
          <SliderField id="mt-volume" label="Volume" value={volume} min={0} max={100} step={1} onChange={setVolume} format={(v) => `${v}%`} />
        </div>
      </div>

      <p className="wbHint">
        The first beat of each bar has a higher click, other beats a lower one, and the in-between clicks of eighth notes, triplets or sixteenths are softer. Clicks are scheduled ahead on the audio clock, which keeps the tempo steady even when the page is busy, but browsers slow down timers in background tabs, so keep this tab in front while you play. Tap tempo averages your last taps, and a pause of more than two and a half seconds starts a new count. Sound is made in your browser with Web Audio and nothing is uploaded.
      </p>
    </div>
  );
}
