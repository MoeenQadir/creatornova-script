/** Helpers shared by the audio recorder, the screen recorder and the webcam tester. */

import type { CameraProblem } from "./webcam.logic";

const AUDIO_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
const VIDEO_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];

/** The first recording format the browser says it can write, or null. */
export function pickMimeType(kind: "audio" | "video", isSupported: (mime: string) => boolean): string | null {
  const list = kind === "audio" ? AUDIO_TYPES : VIDEO_TYPES;
  return list.find((m) => isSupported(m)) ?? null;
}

export function extensionFor(mime: string | null | undefined): string {
  const base = (mime ?? "").split(";")[0].trim().toLowerCase();
  if (base.endsWith("/mp4")) return base.startsWith("audio") ? "m4a" : "mp4";
  if (base.endsWith("/ogg")) return "ogg";
  return "webm";
}

/** 65000 -> "1:05", 3725000 -> "1:02:05". */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Loudness from the byte samples an AnalyserNode gives for the waveform,
 * where 128 is silence. Returns 0 to 1 (root mean square, so it follows how
 * loud the sound seems rather than single peaks).
 */
export function rmsLevel(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = (samples[i] - 128) / 128;
    sum += v * v;
  }
  return Math.min(1, Math.sqrt(sum / samples.length));
}

/** Level as decibels below full scale, floored at -60. */
export function levelToDb(level: number): number {
  if (!(level > 0)) return -60;
  return Math.max(-60, 20 * Math.log10(level));
}

/** 2026-11-23 14:05:09 -> "2026-11-23-14-05-09", used in file names. */
export function fileStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}


export const MIC_MESSAGES: Record<CameraProblem, string> = {
  denied: "Microphone access was blocked. Click the icon in the address bar, allow the microphone for this site, and press Start again.",
  "not-found": "No microphone was found. Plug one in or choose a different input, then try again.",
  busy: "The microphone could not be started. Another app or tab may be using it. Close it and try again.",
  unsupported: "This browser cannot record audio from a web page.",
  insecure: "Recording only works on secure (https) pages.",
  other: "The microphone could not be started. Check that it is connected and allowed, then try again.",
};

export const SCREEN_MESSAGES: Record<CameraProblem, string> = {
  denied: "Screen sharing was cancelled or blocked. Press Start, then choose a screen, window or tab and confirm.",
  "not-found": "There was nothing to record. Choose a screen, window or tab when the browser asks.",
  busy: "The screen could not be captured. Close other recording tools and try again.",
  unsupported: "This browser cannot record the screen from a web page. Use a current desktop version of Chrome, Edge or Firefox.",
  insecure: "Screen recording only works on secure (https) pages.",
  other: "The screen could not be captured. Try again, and pick a different window if it keeps failing.",
};
