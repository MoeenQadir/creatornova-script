"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { NOISE_COLORS, TIMER_MINUTES, fillNoise, formatClock, makeLoopable, newNoiseState, positionToCutoff, remainingSeconds, timerLabel, type NoiseColor } from "@/lib/tools/noise.logic";
import { volumeToGain } from "@/lib/tools/tone.logic";
import { SegmentedControl, SliderField } from "../shared/Workbench";

type WebAudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

const BUFFER_SECONDS = 10;
const LOOP_FADE_S = 1;
const CROSSFADE_S = 0.12;
const FADE_OUT_S = 3;

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

function makeBuffer(audio: AudioContext, color: NoiseColor): AudioBuffer {
  const length = Math.floor(audio.sampleRate * BUFFER_SECONDS);
  const fade = Math.floor(audio.sampleRate * LOOP_FADE_S);
  const buffer = audio.createBuffer(2, length, audio.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(length + fade);
    fillNoise(color, raw, newNoiseState());
    buffer.getChannelData(ch).set(makeLoopable(raw, fade));
  }
  return buffer;
}

export function NoiseGenerator() {
  const [color, setColor] = useState<NoiseColor>("pink");
  const [volume, setVolume] = useState(40);
  const [tone, setTone] = useState(1000);
  const [minutes, setMinutes] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<AudioContext | null>(null);
  const master = useRef<GainNode | null>(null);
  const filter = useRef<BiquadFilterNode | null>(null);
  const voice = useRef<Voice | null>(null);
  const started = useRef(0);
  const ticker = useRef<number | null>(null);
  const fading = useRef(false);
  const live = useRef({ volume, tone, color, minutes });

  useEffect(() => {
    live.current = { volume, tone, color, minutes };
    const audio = audioRef.current;
    if (audio && master.current && !fading.current) master.current.gain.setTargetAtTime(volumeToGain(volume), audio.currentTime, 0.03);
    if (audio && filter.current) filter.current.frequency.setTargetAtTime(positionToCutoff(tone / 1000), audio.currentTime, 0.03);
  }, [volume, tone, color, minutes]);

  function startVoice(audio: AudioContext, c: NoiseColor) {
    const old = voice.current;
    if (old) {
      old.gain.gain.cancelScheduledValues(audio.currentTime);
      old.gain.gain.setValueAtTime(old.gain.gain.value, audio.currentTime);
      old.gain.gain.linearRampToValueAtTime(0, audio.currentTime + CROSSFADE_S);
      old.source.stop(audio.currentTime + CROSSFADE_S + 0.02);
    }
    const source = audio.createBufferSource();
    source.buffer = makeBuffer(audio, c);
    source.loop = true;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, audio.currentTime);
    gain.gain.linearRampToValueAtTime(1, audio.currentTime + CROSSFADE_S);
    source.connect(gain);
    gain.connect(filter.current as BiquadFilterNode);
    source.start();
    voice.current = { source, gain };
  }

  // A new color while playing crossfades to the new sound.
  useEffect(() => {
    const audio = audioRef.current;
    if (audio && playing && !fading.current) startVoice(audio, color);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [color]);

  function clearTicker() {
    if (ticker.current !== null) window.clearInterval(ticker.current);
    ticker.current = null;
  }

  function halt() {
    clearTicker();
    const audio = audioRef.current;
    const v = voice.current;
    if (audio && v) {
      v.gain.gain.cancelScheduledValues(audio.currentTime);
      v.gain.gain.setValueAtTime(v.gain.gain.value, audio.currentTime);
      v.gain.gain.linearRampToValueAtTime(0, audio.currentTime + 0.1);
      v.source.stop(audio.currentTime + 0.12);
    }
    voice.current = null;
    fading.current = false;
    setPlaying(false);
    setLeft(null);
  }

  async function start() {
    setError(null);
    const AC = window.AudioContext ?? (window as WebAudioWindow).webkitAudioContext;
    if (!AC) {
      setError("This browser does not support Web Audio, so it cannot make sound.");
      return;
    }
    try {
      let audio = audioRef.current;
      if (!audio) {
        audio = new AC();
        audioRef.current = audio;
        const m = audio.createGain();
        const f = audio.createBiquadFilter();
        f.type = "lowpass";
        f.Q.value = 0.707;
        f.connect(m);
        m.connect(audio.destination);
        master.current = m;
        filter.current = f;
      }
      await audio.resume();
      fading.current = false;
      const { volume: v, tone: t, color: c, minutes: mins } = live.current;
      master.current!.gain.cancelScheduledValues(audio.currentTime);
      master.current!.gain.setValueAtTime(volumeToGain(v), audio.currentTime);
      filter.current!.frequency.setValueAtTime(positionToCutoff(t / 1000), audio.currentTime);
      voice.current = null;
      startVoice(audio, c);
      started.current = Date.now();
      setPlaying(true);
      setLeft(mins > 0 ? mins * 60 : null);
      clearTicker();
      ticker.current = window.setInterval(() => {
        const m = live.current.minutes;
        if (m <= 0) {
          setLeft(null);
          return;
        }
        const remaining = remainingSeconds(started.current, m, Date.now());
        setLeft(remaining);
        if (remaining <= 0 && !fading.current) {
          // Fade out gently, then stop.
          fading.current = true;
          const a = audioRef.current;
          if (a && master.current) {
            master.current.gain.cancelScheduledValues(a.currentTime);
            master.current.gain.setValueAtTime(master.current.gain.value, a.currentTime);
            master.current.gain.linearRampToValueAtTime(0, a.currentTime + FADE_OUT_S);
          }
          window.setTimeout(halt, FADE_OUT_S * 1000 + 100);
        }
      }, 500);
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
      if (ticker.current !== null) window.clearInterval(ticker.current);
      try {
        voice.current?.source.stop();
      } catch {
        /* already stopped */
      }
      void audioRef.current?.close();
    },
    [],
  );

  const info = NOISE_COLORS.find((n) => n.id === color) ?? NOISE_COLORS[1];
  const cutoff = positionToCutoff(tone / 1000);

  return (
    <div className="wb">
      <div className="wbPane">
        <div className="wbPaneBody flex flex-col items-center gap-4 p-4">
          <SegmentedControl<NoiseColor> ariaLabel="Noise color" value={color} onChange={setColor} options={NOISE_COLORS.map((n) => ({ value: n.id, label: `${n.label} noise` }))} />
          <p className="max-w-md text-center text-[0.9rem] text-muted" data-testid="noise-hint">
            {info.hint}
          </p>
          <button type="button" className="wbBtn wbBtnPrimary" onClick={toggle} aria-pressed={playing} data-testid="noise-toggle">
            <Icon name={playing ? "close" : "droplet"} size={15} /> {playing ? "Stop the noise" : "Play the noise"}
          </button>
          <p className="min-h-[1.2rem] text-[0.84rem] text-muted" aria-live="polite" data-testid="noise-status">
            {playing ? (left !== null ? `Playing ${info.label.toLowerCase()} noise. Stops in ${formatClock(left)}.` : `Playing ${info.label.toLowerCase()} noise.`) : "Press Play, or press the space bar."}
          </p>
          {error && (
            <p className="text-[0.85rem] font-semibold text-danger" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane min-w-0">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">Sound</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <SliderField id="noise-volume" label="Volume" value={volume} min={0} max={100} step={1} onChange={setVolume} format={(v) => `${v}%`} hint="Keep it low enough to talk over. Steady noise at a high volume can harm hearing." />
            <SliderField
              id="noise-tone"
              label="Brightness"
              value={tone}
              min={0}
              max={1000}
              step={1}
              onChange={setTone}
              format={() => (cutoff >= 20000 ? "Full" : `Cuts above ${cutoff.toLocaleString("en-US")} Hz`)}
              hint="Slide left to remove the high hiss and make the sound softer and duller."
            />
          </div>
        </div>
        <div className="wbPane min-w-0">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">Sleep timer</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <label htmlFor="noise-timer" className="text-[0.82rem] font-semibold text-ink">
              Stop after
            </label>
            <select id="noise-timer" className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {TIMER_MINUTES.map((m) => (
                <option key={m} value={m}>
                  {timerLabel(m)}
                </option>
              ))}
            </select>
            <p className="text-[0.74rem] leading-snug text-muted">The sound fades out over three seconds when the time is up. Changing the timer while playing applies to the time since you pressed Play.</p>
          </div>
        </div>
      </div>

      <p className="wbHint">
        The noise is made on your device in real time, in stereo, with a different random signal in each ear for a wider sound, and the ten second loop is blended at its join so there is no click. White noise has the same energy at every pitch, pink noise loses 3 dB for every octave you go up, and brown noise loses 6 dB, so each is deeper than the last. Keep this tab open while it plays, because browsers may pause audio in background tabs. Nothing is recorded or uploaded.
      </p>
    </div>
  );
}
