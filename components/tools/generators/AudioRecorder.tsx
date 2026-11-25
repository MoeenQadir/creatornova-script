"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { MIC_MESSAGES, extensionFor, fileStamp, formatBytes, formatDuration, levelToDb, pickMimeType, rmsLevel } from "@/lib/tools/mediarecord.logic";
import { cameraProblem } from "@/lib/tools/webcam.logic";
import { downloadBlob } from "../shared/canvas";
import { MeterBar } from "../shared/Workbench";

interface Recording {
  id: number;
  url: string;
  blob: Blob;
  mime: string;
  durationMs: number;
  name: string;
}

type Phase = "idle" | "recording" | "paused";
type WebAudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

export function AudioRecorder() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [echo, setEcho] = useState(true);
  const [noise, setNoise] = useState(true);
  const [recordings, setRecordings] = useState<Recording[]>([]);

  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const audio = useRef<AudioContext | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const raf = useRef<number | null>(null);
  const timer = useRef<number | null>(null);
  const segmentStart = useRef(0);
  const accumulated = useRef(0);
  const counter = useRef(0);
  const urls = useRef<Set<string>>(new Set());

  const supported = typeof window === "undefined" ? true : Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";

  function teardown() {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    if (timer.current !== null) window.clearInterval(timer.current);
    raf.current = null;
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    void audio.current?.close();
    audio.current = null;
    analyser.current = null;
    setLevel(0);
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

  function watchLevel() {
    const node = analyser.current;
    if (!node) return;
    const data = new Uint8Array(node.fftSize);
    const loop = () => {
      node.getByteTimeDomainData(data);
      setLevel(rmsLevel(data));
      raf.current = requestAnimationFrame(loop);
    };
    loop();
  }

  async function start() {
    setError(null);
    if (!supported) {
      setError(MIC_MESSAGES[cameraProblem(undefined, window.isSecureContext, Boolean(navigator.mediaDevices?.getUserMedia))]);
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: echo, noiseSuppression: noise, autoGainControl: true },
      });
      stream.current = media;
      try {
        setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput"));
      } catch {
        /* the list is a convenience */
      }
      const mime = pickMimeType("audio", (m) => MediaRecorder.isTypeSupported(m));
      const rec = mime ? new MediaRecorder(media, { mimeType: mime }) : new MediaRecorder(media);
      recorder.current = rec;
      chunks.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.current.push(e.data);
      };
      rec.onstop = () => {
        const type = rec.mimeType || mime || "audio/webm";
        const blob = new Blob(chunks.current, { type });
        const url = URL.createObjectURL(blob);
        urls.current.add(url);
        const ms = accumulated.current;
        counter.current += 1;
        const id = counter.current;
        setRecordings((list) => [{ id, url, blob, mime: type, durationMs: ms, name: `recording-${fileStamp(new Date())}.${extensionFor(type)}` }, ...list]);
        teardown();
        setPhase("idle");
      };
      // Level meter.
      const AC = window.AudioContext ?? (window as WebAudioWindow).webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        audio.current = ctx;
        const src = ctx.createMediaStreamSource(media);
        const node = ctx.createAnalyser();
        node.fftSize = 1024;
        src.connect(node);
        analyser.current = node;
        watchLevel();
      }
      accumulated.current = 0;
      segmentStart.current = Date.now();
      setElapsed(0);
      rec.start(250);
      setPhase("recording");
      timer.current = window.setInterval(() => setElapsed(accumulated.current + Date.now() - segmentStart.current), 200);
    } catch (e) {
      teardown();
      setPhase("idle");
      setError(MIC_MESSAGES[cameraProblem((e as DOMException)?.name, window.isSecureContext, true)]);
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
      timer.current = window.setInterval(() => setElapsed(accumulated.current + Date.now() - segmentStart.current), 200);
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
  const db = levelToDb(level);
  const tone = level > 0.9 ? "danger" : level > 0.6 ? "warning" : "success";

  return (
    <div className="wb">
      <div className="wbPane">
        <div className="wbPaneBody flex flex-col items-center gap-4 p-4">
          <div className="text-center">
            <div className="text-[3rem] font-extrabold leading-none tabular-nums text-ink" data-testid="rec-time" aria-live="off">
              {formatDuration(elapsed)}
            </div>
            <div className="mt-1 text-[0.9rem] font-semibold uppercase tracking-wide text-muted" data-testid="rec-phase">
              {phase === "recording" ? "Recording" : phase === "paused" ? "Paused" : "Ready"}
            </div>
          </div>

          <div className="w-full max-w-md" data-testid="rec-level" aria-label="Microphone level">
            <MeterBar value={Math.min(100, level * 140)} tone={tone} label="Level" showValue={false} />
            <p className="mt-1 text-[0.74rem] text-muted tabular-nums">{busy ? (db <= -60 ? "Silence" : `${Math.round(db)} dB`) : "Press Start to see the level"}</p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" className={`wbBtn ${busy ? "wbBtnDanger" : "wbBtnPrimary"}`} onClick={() => (busy ? stop() : void start())} data-testid="rec-toggle" disabled={!supported}>
              <Icon name={busy ? "square" : "activity"} size={15} /> {busy ? "Stop and save" : "Start recording"}
            </button>
            <button type="button" className="wbBtn" onClick={pause} disabled={!busy} data-testid="rec-pause">
              {phase === "paused" ? "Resume" : "Pause"}
            </button>
          </div>
          {!supported && (
            <p className="text-[0.85rem] font-semibold text-danger" role="alert">
              {MIC_MESSAGES.unsupported}
            </p>
          )}
          {error && (
            <p className="text-[0.85rem] font-semibold text-danger" role="alert" data-testid="rec-error">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="wbBar" role="toolbar" aria-label="Recording options">
        <div className="wbGroup flex flex-wrap items-center gap-2">
          <label htmlFor="rec-device" className="wbLabel">
            Microphone
          </label>
          <select id="rec-device" className="input max-w-[16rem]" value={deviceId} onChange={(e) => setDeviceId(e.target.value)} disabled={busy}>
            <option value="">Default microphone</option>
            {devices.map((d, i) => (
              <option key={d.deviceId || i} value={d.deviceId}>
                {d.label || `Microphone ${i + 1}`}
              </option>
            ))}
          </select>
        </div>
        <div className="wbGroup flex flex-wrap items-center gap-4">
          <label className="wbSwitch">
            <input type="checkbox" checked={echo} onChange={(e) => setEcho(e.target.checked)} disabled={busy} /> Echo cancellation
          </label>
          <label className="wbSwitch">
            <input type="checkbox" checked={noise} onChange={(e) => setNoise(e.target.checked)} disabled={busy} /> Noise suppression
          </label>
        </div>
      </div>

      <div className="wbPane" data-testid="rec-list">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">Your recordings</span>
          <span className="wbHint">{recordings.length === 0 ? "None yet" : `${recordings.length} in this tab`}</span>
        </div>
        <div className="wbPaneBody flex flex-col gap-3 p-3">
          {recordings.length === 0 ? (
            <p className="wbEmpty">Recordings appear here when you press Stop. They stay in this tab only until you close or reload it, so download the ones you want to keep.</p>
          ) : (
            recordings.map((r) => (
              <div key={r.id} className="flex flex-col gap-2 rounded-lg border border-line p-3" data-testid="rec-item">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[0.84rem]">
                  <span className="font-semibold text-ink">{r.name}</span>
                  <span className="text-muted tabular-nums">
                    {formatDuration(r.durationMs)} · {formatBytes(r.blob.size)}
                  </span>
                </div>
                <audio controls src={r.url} className="w-full" preload="metadata" />
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="wbBtn wbBtnPrimary" onClick={() => downloadBlob(r.blob, r.name)} data-testid="rec-download">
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
        Your browser asks for permission before it opens the microphone, and the microphone light goes off as soon as you press Stop. Audio is recorded and kept in this tab&apos;s memory, so nothing is uploaded. The file format is whatever your browser can write, usually WebM with Opus on Chrome, Edge and Firefox, and MP4 on Safari. Echo cancellation and noise suppression help with voice. Turn them off for music or when you want the raw sound.
      </p>
    </div>
  );
}
