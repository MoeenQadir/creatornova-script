"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { FREQ_MAX, FREQ_MIN, NOTE_NAMES, TONE_PRESETS, WAVEFORMS, frequencyProblem, frequencyToPosition, nearestNote, noteFrequency, positionToFrequency, volumeToGain, type Waveform } from "@/lib/tools/tone.logic";
import { SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

type WebAudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

const WAVE_LABELS: Record<Waveform, string> = { sine: "Sine", square: "Square", sawtooth: "Sawtooth", triangle: "Triangle" };
const FADE_S = 0.04;

export function ToneGenerator() {
  const [freqText, setFreqText] = useState("440");
  const [frequency, setFrequency] = useState(440);
  const [wave, setWave] = useState<Waveform>("sine");
  const [volume, setVolume] = useState(20);
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState(9);
  const [octave, setOctave] = useState(4);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<AudioContext | null>(null);
  const nodes = useRef<{ osc: OscillatorNode; gain: GainNode } | null>(null);
  const live = useRef({ frequency, wave, volume });

  useEffect(() => {
    live.current = { frequency, wave, volume };
    const n = nodes.current;
    const audio = audioRef.current;
    if (!n || !audio) return;
    n.osc.type = wave;
    n.osc.frequency.setTargetAtTime(frequency, audio.currentTime, 0.015);
    n.gain.gain.setTargetAtTime(volumeToGain(volume), audio.currentTime, 0.015);
  }, [frequency, wave, volume]);

  useEffect(
    () => () => {
      try {
        nodes.current?.osc.stop();
      } catch {
        /* already stopped */
      }
      void audioRef.current?.close();
    },
    [],
  );

  function setFreq(f: number) {
    const rounded = Math.round(f * 100) / 100;
    setFrequency(rounded);
    setFreqText(String(rounded));
    setError(frequencyProblem(rounded));
  }

  function commit(text: string) {
    setFreqText(text);
    const n = Number(text);
    const problem = text.trim() === "" ? "Enter a frequency in hertz." : frequencyProblem(n);
    setError(problem);
    if (!problem) setFrequency(n);
  }

  async function start() {
    // The box can hold a value the tone cannot use, so check what is typed, not the last good value.
    const problem = freqText.trim() === "" ? "Enter a frequency in hertz." : frequencyProblem(Number(freqText));
    if (problem) {
      setError(problem);
      return;
    }
    const AC = window.AudioContext ?? (window as WebAudioWindow).webkitAudioContext;
    if (!AC) {
      setError("This browser does not support Web Audio, so it cannot play a tone.");
      return;
    }
    try {
      const audio = audioRef.current ?? new AC();
      audioRef.current = audio;
      await audio.resume();
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const { wave: w, frequency: f, volume: v } = live.current;
      osc.type = w;
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0, audio.currentTime);
      gain.gain.linearRampToValueAtTime(volumeToGain(v), audio.currentTime + FADE_S);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start();
      nodes.current = { osc, gain };
      setError(null);
      setPlaying(true);
    } catch {
      setError("The browser would not start audio. Click the page once and try again.");
    }
  }

  function stop() {
    const n = nodes.current;
    const audio = audioRef.current;
    if (n && audio) {
      n.gain.gain.cancelScheduledValues(audio.currentTime);
      n.gain.gain.setValueAtTime(n.gain.gain.value, audio.currentTime);
      n.gain.gain.linearRampToValueAtTime(0, audio.currentTime + FADE_S);
      n.osc.stop(audio.currentTime + FADE_S + 0.01);
    }
    nodes.current = null;
    setPlaying(false);
  }

  const near = nearestNote(frequency);
  const valid = !frequencyProblem(frequency);

  return (
    <div className="wb">
      <div className="wbPane">
        <div className="wbPaneBody flex flex-col items-center gap-4 p-4">
          <div className="text-center">
            <div className="text-[3rem] font-extrabold leading-none tabular-nums text-ink" data-testid="tone-freq">
              {valid ? frequency.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—"} <span className="text-[1.4rem] text-muted">Hz</span>
            </div>
            <div className="mt-1 text-[0.9rem] font-semibold text-muted" data-testid="tone-note">
              {near && valid ? `${near.name}${near.octave}${near.cents === 0 ? "" : ` ${near.cents > 0 ? "+" : "−"}${Math.abs(near.cents)} cents`}` : ""}
            </div>
          </div>
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => (playing ? stop() : void start())} aria-pressed={playing} data-testid="tone-toggle">
            <Icon name={playing ? "close" : "zap"} size={15} /> {playing ? "Stop the tone" : "Play the tone"}
          </button>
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
            <span className="wbPaneTitle">
              <Icon name="zap" size={14} /> Frequency
            </span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="tone-hz" className="text-[0.82rem] font-semibold text-ink">
                Frequency in hertz
              </label>
              <input id="tone-hz" className="input tabular-nums" type="number" inputMode="decimal" min={FREQ_MIN} max={FREQ_MAX} step="any" value={freqText} onChange={(e) => commit(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="tone-slider" className="text-[0.82rem] font-semibold text-ink">
                Pitch slider (each octave gets equal room)
              </label>
              <input
                id="tone-slider"
                type="range"
                min={0}
                max={1000}
                step={1}
                value={Math.round(frequencyToPosition(Math.min(FREQ_MAX, Math.max(FREQ_MIN, frequency))) * 1000)}
                onChange={(e) => setFreq(positionToFrequency(Number(e.target.value) / 1000))}
                className="accent-[var(--color-action)]"
              />
              <div className="flex justify-between text-[0.72rem] text-muted">
                <span>{FREQ_MIN} Hz</span>
                <span>{FREQ_MAX.toLocaleString("en-US")} Hz</span>
              </div>
            </div>
            <div className="wbChips">
              {TONE_PRESETS.map((p) => (
                <button key={p.label} type="button" className="wbChip" title={p.hint} onClick={() => setFreq(p.frequency)}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="wbPane min-w-0">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">Sound</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="flex flex-col gap-1">
              <span className="text-[0.82rem] font-semibold text-ink">Waveform</span>
              <SegmentedControl<Waveform> ariaLabel="Waveform" value={wave} onChange={setWave} options={WAVEFORMS.map((w) => ({ value: w, label: WAVE_LABELS[w] }))} />
            </div>
            <SliderField id="tone-volume" label="Volume" value={volume} min={0} max={100} step={1} onChange={setVolume} format={(v) => `${v}%`} hint="Start low and turn up slowly. Loud pure tones can hurt your ears and your speakers." />
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="tone-note" className="text-[0.82rem] font-semibold text-ink">
                  Note
                </label>
                <select id="tone-note" className="input" value={note} onChange={(e) => { const n = Number(e.target.value); setNote(n); setFreq(noteFrequency(n, octave)); }}>
                  {NOTE_NAMES.map((n, i) => (
                    <option key={n} value={i}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="tone-octave" className="text-[0.82rem] font-semibold text-ink">
                  Octave
                </label>
                <select id="tone-octave" className="input" value={octave} onChange={(e) => { const o = Number(e.target.value); setOctave(o); setFreq(noteFrequency(note, o)); }}>
                  {Array.from({ length: 10 }, (_, i) => i).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {near && valid && (
        <div className="grid gap-2 sm:grid-cols-3">
          <StatCard emphasis label="Nearest note" value={`${near.name}${near.octave}`} hint={`${near.frequency.toFixed(2)} Hz${near.cents === 0 ? ", exactly in tune" : `, ${Math.abs(near.cents)} cents ${near.cents > 0 ? "sharp" : "flat"}`}`} />
          <StatCard label="Wavelength in air" value={`${(343 / frequency).toFixed(frequency > 1000 ? 3 : 2)} m`} hint="Speed of sound 343 m/s at 20 °C" />
          <StatCard label="Period" value={`${(1000 / frequency).toFixed(frequency > 1000 ? 4 : 3)} ms`} hint="Time for one wave" />
        </div>
      )}

      <p className="wbHint">
        The tone is made by your browser&apos;s Web Audio oscillator and fades in and out over a few milliseconds so it does not click. Notes use equal temperament with A4 at 440 Hz, so each semitone is a factor of 2^(1/12). Sine is the purest, square and sawtooth have strong overtones, and triangle sits between. Many speakers and headphones cannot play below about 40 Hz or above 16 kHz, and hearing above about 15 kHz fades with age, so silence at the extremes does not mean the tool is broken. Play test tones quietly. Nothing is uploaded.
      </p>
    </div>
  );
}
