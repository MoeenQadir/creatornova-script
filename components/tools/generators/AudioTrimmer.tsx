"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  MIN_SELECTION,
  applyFades,
  clampSelection,
  clipSeconds,
  formatClock,
  outputName,
  parseClock,
  peaks,
  sampleClip,
  sliceClip,
  toMono,
  type Clip,
} from "@/lib/tools/audioEdit";
import { decodeAudioFile, previewClip } from "@/lib/tools/audioDecode";
import { FileUpload } from "../shared/FileUpload";
import { SliderField } from "../shared/Workbench";
import { AudioOutputPanel } from "./AudioOutputPanel";

const ACCEPT = "audio/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm,.weba,.mp4";
const MAX_BYTES = 300 * 1024 * 1024;
const WAVE_W = 1200;
const WAVE_H = 160;
const BUCKETS = 600;

/** The built-in sample: an 8 second stereo melody, trimmed to 2.0 to 6.0 s. */
export const TRIM_EXAMPLE = { seconds: 8, start: 2, end: 6, fadeOut: 0.5 };

function cssVar(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export function AudioTrimmer() {
  const [clip, setClip] = useState<Clip | null>(null);
  const [sourceName, setSourceName] = useState("audio");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [startText, setStartText] = useState("0:00.0");
  const [endText, setEndText] = useState("0:00.0");
  const [fadeIn, setFadeIn] = useState(0);
  const [fadeOut, setFadeOut] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState<number | null>(null);

  const canvas = useRef<HTMLCanvasElement | null>(null);
  const player = useRef<ReturnType<typeof previewClip>>(null);
  const raf = useRef<number | null>(null);

  const duration = clip ? clipSeconds(clip) : 0;
  const selection = Math.max(0, end - start);
  const wave = useMemo(() => (clip ? peaks(clip, BUCKETS) : null), [clip]);

  const stopPreview = useCallback(() => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
    player.current?.stop();
    player.current = null;
    setPlaying(false);
    setPlayhead(null);
  }, []);

  useEffect(() => () => stopPreview(), [stopPreview]);

  function setRange(a: number, b: number, total = duration) {
    const r = clampSelection(a, b, total);
    setStart(r.start);
    setEnd(r.end);
    setStartText(formatClock(r.start));
    setEndText(formatClock(r.end));
    const longest = Math.max(0, (r.end - r.start) / 2);
    setFadeIn((f) => Math.min(f, longest));
    setFadeOut((f) => Math.min(f, longest));
  }

  function load(next: Clip, name: string) {
    stopPreview();
    setClip(next);
    setSourceName(name);
    setFadeIn(0);
    setFadeOut(0);
    setRange(0, clipSeconds(next), clipSeconds(next));
  }

  async function onFile(file: File) {
    setError(null);
    setLoading(true);
    stopPreview();
    try {
      load(await decodeAudioFile(file), file.name);
    } catch (e) {
      setClip(null);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function loadSample() {
    setError(null);
    const c = sampleClip(TRIM_EXAMPLE.seconds);
    load(c, "sample.wav");
    setRange(TRIM_EXAMPLE.start, TRIM_EXAMPLE.end, TRIM_EXAMPLE.seconds);
    setFadeOut(TRIM_EXAMPLE.fadeOut);
  }

  // Draw the waveform, the selection and the playhead.
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const action = cssVar("--color-action", "#2563eb");
    const muted = cssVar("--color-line-strong", "#9aa4b2");
    ctx.clearRect(0, 0, WAVE_W, WAVE_H);
    if (!wave || duration <= 0) return;
    const mid = WAVE_H / 2;
    const barW = WAVE_W / wave.length;
    const selFrom = (start / duration) * WAVE_W;
    const selTo = (end / duration) * WAVE_W;
    ctx.fillStyle = action;
    ctx.globalAlpha = 0.1;
    ctx.fillRect(selFrom, 0, selTo - selFrom, WAVE_H);
    ctx.globalAlpha = 1;
    for (let i = 0; i < wave.length; i++) {
      const x = i * barW;
      const h = Math.max(1, wave[i] * (WAVE_H - 8));
      ctx.fillStyle = x + barW >= selFrom && x <= selTo ? action : muted;
      ctx.fillRect(x, mid - h / 2, Math.max(1, barW - 0.6), h);
    }
    ctx.fillStyle = action;
    ctx.fillRect(selFrom - 1.5, 0, 3, WAVE_H);
    ctx.fillRect(selTo - 1.5, 0, 3, WAVE_H);
    if (playhead !== null) {
      ctx.fillStyle = cssVar("--color-danger", "#dc2626");
      ctx.fillRect((playhead / duration) * WAVE_W - 1, 0, 2, WAVE_H);
    }
  }, [wave, duration, start, end, playhead]);

  function onWaveClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!clip || duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const t = ((e.clientX - rect.left) / rect.width) * duration;
    // Move whichever handle is closer to the click.
    if (Math.abs(t - start) <= Math.abs(t - end)) setRange(t, end);
    else setRange(start, t);
  }

  function togglePreview() {
    if (playing) {
      stopPreview();
      return;
    }
    if (!clip) return;
    const part = applyFades(sliceClip(clip, start, end), fadeIn, fadeOut);
    const p = previewClip(part, 0, selection, () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      raf.current = null;
      player.current = null;
      setPlaying(false);
      setPlayhead(null);
    });
    if (!p) {
      setError("This browser cannot play audio from the page.");
      return;
    }
    player.current = p;
    setPlaying(true);
    const tick = () => {
      const cur = player.current;
      if (!cur) return;
      setPlayhead(Math.min(end, start + (cur.context.currentTime - cur.startedAt)));
      raf.current = requestAnimationFrame(tick);
    };
    tick();
  }

  function commitText(which: "start" | "end") {
    const text = which === "start" ? startText : endText;
    const v = parseClock(text);
    if (v === null) {
      setStartText(formatClock(start));
      setEndText(formatClock(end));
      return;
    }
    if (which === "start") setRange(v, end);
    else setRange(start, v);
  }

  const makeClip = useCallback(
    (mono: boolean) => {
      if (!clip) throw new Error("Choose an audio file first.");
      const part = applyFades(sliceClip(clip, start, end), fadeIn, fadeOut);
      return mono ? toMono(part) : part;
    },
    [clip, start, end, fadeIn, fadeOut],
  );

  const maxFade = Math.max(0, Math.min(10, Math.floor((selection / 2) * 10) / 10));
  const step = duration > 600 ? 0.1 : 0.01;

  return (
    <div className="wb">
      <div className="wbPane">
        <div className="wbPaneBody flex flex-col gap-3 p-3">
          <FileUpload
            id="trim-file"
            accept={ACCEPT}
            label="Audio file"
            hint="MP3, WAV, M4A, AAC, OGG, Opus, FLAC or WebM, up to 300 MB. A video file works too: its sound is used."
            dropLabel="Choose or drop an audio file"
            maxSizeBytes={MAX_BYTES}
            onFile={(f) => void onFile(f)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="wbBtn" onClick={loadSample} data-testid="trim-sample">
              <Icon name="music" size={14} /> Try the sample sound
            </button>
            {loading && (
              <span className="text-[0.85rem] text-muted" role="status" data-testid="trim-loading">
                Reading the audio…
              </span>
            )}
          </div>
          {error && (
            <p className="text-[0.85rem] font-semibold text-danger" role="alert" data-testid="trim-error">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="wbPane" data-testid="trim-editor">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">{clip ? sourceName : "Waveform"}</span>
          <span className="wbHint tabular-nums" data-testid="trim-info">
            {clip ? `${formatClock(duration)} · ${clip.channels.length === 1 ? "mono" : "stereo"}` : "No audio yet"}
          </span>
        </div>
        <div className="wbPaneBody flex flex-col gap-4 p-3">
          <canvas
            ref={canvas}
            width={WAVE_W}
            height={WAVE_H}
            onClick={onWaveClick}
            className={`h-[120px] w-full rounded-lg border border-line bg-[var(--color-canvas)] sm:h-[160px] ${clip ? "cursor-pointer" : ""}`}
            role="img"
            aria-label={clip ? `Waveform. Selected ${formatClock(start)} to ${formatClock(end)}. Click to move the nearest edge.` : "Waveform appears after you choose a file"}
            data-testid="trim-wave"
          />
          {!clip && <p className="wbEmpty">Choose a file or try the sample sound. The waveform appears here, and you can click it to move the start or end.</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="trim-start-text" className="wbLabel">
                Start
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="trim-start-text"
                  className="input w-28 tabular-nums"
                  value={startText}
                  onChange={(e) => setStartText(e.target.value)}
                  onBlur={() => commitText("start")}
                  onKeyDown={(e) => e.key === "Enter" && commitText("start")}
                  disabled={!clip}
                  inputMode="decimal"
                  data-testid="trim-start"
                />
                <input
                  type="range"
                  aria-label="Start position"
                  min={0}
                  max={duration || 1}
                  step={step}
                  value={start}
                  onChange={(e) => setRange(Number(e.target.value), Math.max(end, Number(e.target.value) + MIN_SELECTION))}
                  disabled={!clip}
                  className="flex-1 accent-[var(--color-action)]"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="trim-end-text" className="wbLabel">
                End
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="trim-end-text"
                  className="input w-28 tabular-nums"
                  value={endText}
                  onChange={(e) => setEndText(e.target.value)}
                  onBlur={() => commitText("end")}
                  onKeyDown={(e) => e.key === "Enter" && commitText("end")}
                  disabled={!clip}
                  inputMode="decimal"
                  data-testid="trim-end"
                />
                <input
                  type="range"
                  aria-label="End position"
                  min={0}
                  max={duration || 1}
                  step={step}
                  value={end}
                  onChange={(e) => setRange(Math.min(start, Number(e.target.value) - MIN_SELECTION), Number(e.target.value))}
                  disabled={!clip}
                  className="flex-1 accent-[var(--color-action)]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={`wbBtn ${playing ? "wbBtnDanger" : ""}`} onClick={togglePreview} disabled={!clip} data-testid="trim-play">
              <Icon name={playing ? "square" : "activity"} size={14} /> {playing ? "Stop" : "Play selection"}
            </button>
            <button type="button" className="wbBtn" onClick={() => setRange(0, duration)} disabled={!clip}>
              Select all
            </button>
            <span className="text-[0.85rem] text-muted tabular-nums" data-testid="trim-length">
              {clip ? `Selection: ${formatClock(selection)} (${selection.toFixed(1)} s)` : ""}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <SliderField
              id="trim-fade-in"
              label="Fade in"
              value={Math.min(fadeIn, maxFade)}
              min={0}
              max={maxFade || 0.1}
              step={0.1}
              onChange={setFadeIn}
              format={(v) => `${v.toFixed(1)} s`}
              disabled={!clip || maxFade === 0}
            />
            <SliderField
              id="trim-fade-out"
              label="Fade out"
              value={Math.min(fadeOut, maxFade)}
              min={0}
              max={maxFade || 0.1}
              step={0.1}
              onChange={setFadeOut}
              format={(v) => `${v.toFixed(1)} s`}
              disabled={!clip || maxFade === 0}
            />
          </div>
        </div>
      </div>

      <AudioOutputPanel
        idPrefix="trim"
        seconds={clip ? selection : 0}
        channels={clip?.channels.length ?? 1}
        disabled={!clip || selection <= 0}
        makeClip={makeClip}
        fileName={(ext) => outputName(sourceName, "trimmed", ext)}
        actionLabel="Trim and save"
      />

      <p className="wbHint">
        The file is decoded by your browser and cut on this device, so nothing is uploaded. Every file is read at 44.1 kHz, the CD rate, and saved as MP3 (128, 192 or 320 kbps) or uncompressed 16-bit WAV. Re-saving an MP3 as MP3 loses a little quality each time, so keep the highest setting for music, or save WAV if you will edit it again.
      </p>
    </div>
  );
}
