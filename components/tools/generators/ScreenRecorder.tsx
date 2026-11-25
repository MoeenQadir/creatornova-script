"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { SCREEN_MESSAGES, extensionFor, fileStamp, formatBytes, formatDuration, pickMimeType } from "@/lib/tools/mediarecord.logic";
import { cameraProblem } from "@/lib/tools/webcam.logic";
import { downloadBlob } from "../shared/canvas";
import { SegmentedControl } from "../shared/Workbench";

interface Recording {
  id: number;
  url: string;
  blob: Blob;
  mime: string;
  durationMs: number;
  name: string;
}

type Phase = "idle" | "recording" | "paused";
type Quality = "low" | "standard" | "high";
type WebAudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

const BITRATE: Record<Quality, number> = { low: 1_000_000, standard: 2_500_000, high: 5_000_000 };

/** MediaRecorder files often report an unknown length, which stops the seek bar working. This asks the browser to work it out. */
function fixDuration(video: HTMLVideoElement) {
  if (video.duration !== Infinity) return;
  video.currentTime = 1e101;
  const restore = () => {
    video.removeEventListener("timeupdate", restore);
    video.currentTime = 0;
  };
  video.addEventListener("timeupdate", restore);
}

export function ScreenRecorder() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [size, setSize] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [quality, setQuality] = useState<Quality>("standard");
  const [fps, setFps] = useState("30");
  const [systemAudio, setSystemAudio] = useState(false);
  const [mic, setMic] = useState(false);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [notes, setNotes] = useState<string | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const streams = useRef<MediaStream[]>([]);
  const mixer = useRef<AudioContext | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number | null>(null);
  const segmentStart = useRef(0);
  const accumulated = useRef(0);
  const counter = useRef(0);
  const bytes = useRef(0);
  const urls = useRef<Set<string>>(new Set());

  const supported = typeof window === "undefined" ? true : Boolean(navigator.mediaDevices?.getDisplayMedia) && typeof MediaRecorder !== "undefined";

  function teardown() {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streams.current = [];
    void mixer.current?.close();
    mixer.current = null;
  }

  useEffect(
    () => () => {
      try {
        if (recorder.current && recorder.current.state !== "inactive") {
          recorder.current.onstop = null;
          recorder.current.stop();
        }
      } catch {
        /* already stopped */
      }
      teardown();
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  function tickTimer() {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = window.setInterval(() => setElapsed(accumulated.current + Date.now() - segmentStart.current), 250);
  }

  async function start() {
    setError(null);
    setNotes(null);
    if (!supported) {
      setError(SCREEN_MESSAGES[cameraProblem(undefined, window.isSecureContext, Boolean(navigator.mediaDevices?.getDisplayMedia))]);
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: Number(fps) } },
        audio: systemAudio,
      });
      streams.current = [display];
      const tracks: MediaStreamTrack[] = [...display.getVideoTracks()];
      const sysTracks = display.getAudioTracks();
      if (systemAudio && sysTracks.length === 0) setNotes("The browser did not share any sound from what you picked. Choose a tab and tick the box to share its audio, or record without sound.");

      let micStream: MediaStream | null = null;
      if (mic) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
          streams.current.push(micStream);
        } catch {
          setNotes((n) => n ?? "The microphone was blocked, so this recording has no voice.");
        }
      }
      // Mix the sources into a single audio track when there is more than one.
      const sources = [...(sysTracks.length ? [new MediaStream(sysTracks)] : []), ...(micStream ? [micStream] : [])];
      if (sources.length === 1) {
        tracks.push(...sources[0].getAudioTracks());
      } else if (sources.length > 1) {
        const AC = window.AudioContext ?? (window as WebAudioWindow).webkitAudioContext;
        if (AC) {
          const ctx = new AC();
          mixer.current = ctx;
          const dest = ctx.createMediaStreamDestination();
          sources.forEach((s) => ctx.createMediaStreamSource(s).connect(dest));
          tracks.push(...dest.stream.getAudioTracks());
        }
      }
      const final = new MediaStream(tracks);
      const mime = pickMimeType("video", (m) => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(final, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: BITRATE[quality] });
      recorder.current = rec;
      chunks.current = [];
      bytes.current = 0;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunks.current.push(e.data);
          bytes.current += e.data.size;
          setSize(bytes.current);
        }
      };
      rec.onstop = () => {
        const type = rec.mimeType || mime || "video/webm";
        const blob = new Blob(chunks.current, { type });
        const url = URL.createObjectURL(blob);
        urls.current.add(url);
        counter.current += 1;
        const id = counter.current;
        const ms = accumulated.current;
        setRecordings((list) => [{ id, url, blob, mime: type, durationMs: ms, name: `screen-recording-${fileStamp(new Date())}.${extensionFor(type)}` }, ...list]);
        teardown();
        setPhase("idle");
      };
      // The browser's own "Stop sharing" button ends the video track.
      display.getVideoTracks()[0]?.addEventListener("ended", () => stop());
      accumulated.current = 0;
      segmentStart.current = Date.now();
      setElapsed(0);
      setSize(0);
      rec.start(1000);
      setPhase("recording");
      tickTimer();
    } catch (e) {
      teardown();
      setPhase("idle");
      setError(SCREEN_MESSAGES[cameraProblem((e as DOMException)?.name, window.isSecureContext, true)]);
    }
  }

  function stop() {
    const rec = recorder.current;
    if (!rec || rec.state === "inactive") return;
    if (rec.state === "recording") accumulated.current += Date.now() - segmentStart.current;
    segmentStart.current = 0;
    setElapsed(accumulated.current);
    rec.stop();
  }

  function pause() {
    const rec = recorder.current;
    if (!rec) return;
    if (rec.state === "recording") {
      rec.pause();
      accumulated.current += Date.now() - segmentStart.current;
      segmentStart.current = 0;
      if (timer.current !== null) window.clearInterval(timer.current);
      timer.current = null;
      setElapsed(accumulated.current);
      setPhase("paused");
    } else if (rec.state === "paused") {
      rec.resume();
      segmentStart.current = Date.now();
      tickTimer();
      setPhase("recording");
    }
  }

  function remove(id: number) {
    setRecordings((list) => {
      const gone = list.find((r) => r.id === id);
      if (gone) {
        URL.revokeObjectURL(gone.url);
        urls.current.delete(gone.url);
      }
      return list.filter((r) => r.id !== id);
    });
  }

  const busy = phase !== "idle";

  return (
    <div className="wb">
      <div className="wbPane">
        <div className="wbPaneBody flex flex-col items-center gap-4 p-4">
          <div className="text-center">
            <div className="text-[3rem] font-extrabold leading-none tabular-nums text-ink" data-testid="sr-time" aria-live="off">
              {formatDuration(elapsed)}
            </div>
            <div className="mt-1 text-[0.9rem] font-semibold uppercase tracking-wide text-muted" data-testid="sr-phase">
              {phase === "recording" ? `Recording · ${formatBytes(size)}` : phase === "paused" ? `Paused · ${formatBytes(size)}` : "Ready"}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" className={`wbBtn ${busy ? "wbBtnDanger" : "wbBtnPrimary"}`} onClick={() => (busy ? stop() : void start())} disabled={!supported} data-testid="sr-toggle">
              <Icon name={busy ? "square" : "frame"} size={15} /> {busy ? "Stop and save" : "Start recording"}
            </button>
            <button type="button" className="wbBtn" onClick={pause} disabled={!busy} data-testid="sr-pause">
              {phase === "paused" ? "Resume" : "Pause"}
            </button>
          </div>
          {!supported && (
            <p className="max-w-lg text-center text-[0.85rem] font-semibold text-danger" role="alert">
              {SCREEN_MESSAGES.unsupported}
            </p>
          )}
          {error && (
            <p className="max-w-lg text-center text-[0.85rem] font-semibold text-danger" role="alert" data-testid="sr-error">
              {error}
            </p>
          )}
          {notes && <p className="max-w-lg text-center text-[0.82rem] text-warning">{notes}</p>}
        </div>
      </div>

      <div className="wbBar" role="toolbar" aria-label="Recording options">
        <div className="wbGroup">
          <span className="wbLabel">Quality</span>
          <SegmentedControl<Quality>
            ariaLabel="Video quality"
            value={quality}
            onChange={setQuality}
            options={[
              { value: "low", label: "Small file" },
              { value: "standard", label: "Standard" },
              { value: "high", label: "High" },
            ]}
          />
        </div>
        <div className="wbGroup flex items-center gap-2">
          <label htmlFor="sr-fps" className="wbLabel">
            Frame rate
          </label>
          <select id="sr-fps" className="input" value={fps} onChange={(e) => setFps(e.target.value)} disabled={busy}>
            <option value="15">15 fps</option>
            <option value="30">30 fps</option>
            <option value="60">60 fps</option>
          </select>
        </div>
        <div className="wbGroup flex flex-wrap items-center gap-4">
          <label className="wbSwitch">
            <input type="checkbox" checked={systemAudio} onChange={(e) => setSystemAudio(e.target.checked)} disabled={busy} /> Computer or tab sound
          </label>
          <label className="wbSwitch">
            <input type="checkbox" checked={mic} onChange={(e) => setMic(e.target.checked)} disabled={busy} /> Microphone
          </label>
        </div>
      </div>

      <div className="wbPane" data-testid="sr-list">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">Your recordings</span>
          <span className="wbHint">{recordings.length === 0 ? "None yet" : `${recordings.length} in this tab`}</span>
        </div>
        <div className="wbPaneBody flex flex-col gap-3 p-3">
          {recordings.length === 0 ? (
            <p className="wbEmpty">Recordings appear here when you press Stop. They stay in this tab only until you close or reload it, so download the ones you want to keep.</p>
          ) : (
            recordings.map((r) => (
              <div key={r.id} className="flex flex-col gap-2 rounded-lg border border-line p-3" data-testid="sr-item">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[0.84rem]">
                  <span className="font-semibold text-ink">{r.name}</span>
                  <span className="text-muted tabular-nums">
                    {formatDuration(r.durationMs)} · {formatBytes(r.blob.size)}
                  </span>
                </div>
                <video controls src={r.url} className="max-h-80 w-full rounded-lg bg-black" preload="metadata" onLoadedMetadata={(e) => fixDuration(e.currentTarget)} />
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="wbBtn wbBtnPrimary" onClick={() => downloadBlob(r.blob, r.name)} data-testid="sr-download">
                    <Icon name="upload" size={14} /> Download
                  </button>
                  <button type="button" className="wbBtn" onClick={() => remove(r.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <p className="wbHint">
        When you press Start, your browser shows its own picker where you choose a whole screen, one window or one browser tab. Nothing is captured until you confirm there, and the browser shows a sharing indicator all the time. Pressing the browser&apos;s Stop sharing button ends the recording and saves it. The video is made and kept in this tab&apos;s memory, so nothing is uploaded, and long recordings use a lot of memory, so download and delete them as you go. Sound from a tab or the computer works only in some browsers and only for some sources. The file is WebM on Chrome, Edge and Firefox and MP4 where a browser prefers it.
      </p>
    </div>
  );
}
