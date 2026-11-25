/**
 * Pure helpers for the Audio Trimmer and Video to MP3 tools. Decoding is
 * done by the browser (Web Audio); everything here works on plain sample
 * arrays so it can be unit tested without a browser.
 */

/** Decoded audio: one Float32Array per channel (1 or 2), all the same length. */
export interface Clip {
  channels: Float32Array[];
  sampleRate: number;
}

/** Rate every file is decoded to. 44.1 kHz is CD quality and an MP3 rate. */
export const DECODE_RATE = 44100;

export type AudioFormat = "mp3" | "wav";
export type ChannelMode = "keep" | "mono";
export const MP3_BITRATES = [128, 192, 320] as const;
export type Mp3Bitrate = (typeof MP3_BITRATES)[number];

/** Shortest selection the trimmer allows, in seconds. */
export const MIN_SELECTION = 0.1;

export function clipSeconds(clip: Clip): number {
  return clip.channels.length === 0 ? 0 : clip.channels[0].length / clip.sampleRate;
}

/**
 * Keeps a start/end pair inside the clip, in order, and at least
 * MIN_SELECTION apart (unless the clip itself is shorter).
 */
export function clampSelection(start: number, end: number, duration: number): { start: number; end: number } {
  const d = Math.max(0, Number.isFinite(duration) ? duration : 0);
  let a = Math.min(Math.max(0, Number.isFinite(start) ? start : 0), d);
  let b = Math.min(Math.max(0, Number.isFinite(end) ? end : d), d);
  if (b < a) [a, b] = [b, a];
  const gap = Math.min(MIN_SELECTION, d);
  if (b - a < gap) {
    b = Math.min(d, a + gap);
    a = Math.max(0, b - gap);
  }
  return { start: round3(a), end: round3(b) };
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Copies the samples between two times (seconds) into a new clip. */
export function sliceClip(clip: Clip, start: number, end: number): Clip {
  const length = clip.channels[0]?.length ?? 0;
  const from = Math.max(0, Math.min(length, Math.round(start * clip.sampleRate)));
  const to = Math.max(from, Math.min(length, Math.round(end * clip.sampleRate)));
  return { sampleRate: clip.sampleRate, channels: clip.channels.map((c) => c.slice(from, to)) };
}

/** Linear fade in and fade out, in place. Fades longer than half the clip are shortened. */
export function applyFades(clip: Clip, fadeIn: number, fadeOut: number): Clip {
  const length = clip.channels[0]?.length ?? 0;
  const half = Math.floor(length / 2);
  const inLen = Math.min(half, Math.max(0, Math.round(fadeIn * clip.sampleRate)));
  const outLen = Math.min(half, Math.max(0, Math.round(fadeOut * clip.sampleRate)));
  for (const ch of clip.channels) {
    for (let i = 0; i < inLen; i++) ch[i] *= i / inLen;
    for (let i = 0; i < outLen; i++) ch[length - 1 - i] *= i / outLen;
  }
  return clip;
}

/** Averages all channels into one. A mono clip is returned unchanged. */
export function toMono(clip: Clip): Clip {
  if (clip.channels.length <= 1) return clip;
  const length = clip.channels[0].length;
  const out = new Float32Array(length);
  const n = clip.channels.length;
  for (const ch of clip.channels) for (let i = 0; i < length; i++) out[i] += ch[i] / n;
  return { sampleRate: clip.sampleRate, channels: [out] };
}

/** Keeps at most two channels (surround files keep front left and right). */
export function limitToStereo(clip: Clip): Clip {
  return clip.channels.length <= 2 ? clip : { sampleRate: clip.sampleRate, channels: clip.channels.slice(0, 2) };
}

/** Float samples (−1 to 1) to 16-bit integers, clipped. */
export function floatToInt16(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

/** 16-bit PCM WAV file (mono or interleaved stereo). */
export function encodeWavClip(clip: Clip): Uint8Array {
  const channels = clip.channels.length;
  const length = clip.channels[0]?.length ?? 0;
  const dataBytes = length * channels * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);
  const tag = (at: number, s: string) => {
    for (let i = 0; i < 4; i++) view.setUint8(at + i, s.charCodeAt(i));
  };
  tag(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, clip.sampleRate, true);
  view.setUint32(28, clip.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, dataBytes, true);
  const ints = clip.channels.map(floatToInt16);
  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < channels; c++) {
      view.setInt16(offset, ints[c][i], true);
      offset += 2;
    }
  }
  return new Uint8Array(buf);
}

/**
 * Loudest absolute sample in each of `buckets` equal slices, across all
 * channels. Used to draw the waveform.
 */
export function peaks(clip: Clip, buckets: number): Float32Array {
  const n = Math.max(1, Math.floor(buckets));
  const out = new Float32Array(n);
  const length = clip.channels[0]?.length ?? 0;
  if (length === 0) return out;
  for (let b = 0; b < n; b++) {
    const from = Math.floor((b * length) / n);
    const to = Math.max(from + 1, Math.floor(((b + 1) * length) / n));
    let max = 0;
    for (const ch of clip.channels) {
      for (let i = from; i < to && i < length; i++) {
        const v = Math.abs(ch[i]);
        if (v > max) max = v;
      }
    }
    out[b] = Math.min(1, max);
  }
  return out;
}

/** 65.25 → "1:05.3"; 3725 → "1:02:05.0". */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const tenths = Math.round(total * 10);
  const h = Math.floor(tenths / 36000);
  const m = Math.floor((tenths % 36000) / 600);
  const s = (tenths % 600) / 10;
  const sec = s.toFixed(1).padStart(4, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Reads "65", "65.5", "1:05", "1:05.3" or "1:02:05". Returns null for anything else. */
export function parseClock(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$|^\d+:\d{1,2}(\.\d+)?$|^\d+:\d{1,2}:\d{1,2}(\.\d+)?$/.test(t)) return null;
  const parts = t.split(":").map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return null;
  return round3(parts.reduce((acc, p) => acc * 60 + p, 0));
}

/** "Interview final.m4a" + "trimmed" + "mp3" → "Interview final-trimmed.mp3". */
export function outputName(original: string, suffix: string, ext: string): string {
  const base = original.replace(/\.[^./\\]+$/, "").replace(/[\\/:*?"<>|]+/g, "-").trim() || "audio";
  return `${base}${suffix ? `-${suffix}` : ""}.${ext}`;
}

/** Expected file size in bytes for the chosen output. */
export function estimateBytes(seconds: number, format: AudioFormat, channels: number, kbps: number, sampleRate = DECODE_RATE): number {
  const s = Math.max(0, seconds);
  if (format === "wav") return Math.round(44 + s * sampleRate * channels * 2);
  return Math.round((s * kbps * 1000) / 8);
}

/** A short stereo melody to try the tools without a file: notes left, chords right. */
export function sampleClip(seconds = 8, sampleRate = DECODE_RATE): Clip {
  const length = Math.round(seconds * sampleRate);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const notes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 261.63];
  const step = seconds / notes.length;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const k = Math.min(notes.length - 1, Math.floor(t / step));
    const local = t - k * step;
    const env = Math.min(1, local / 0.02) * Math.exp(-local * 2.2);
    left[i] = 0.45 * env * Math.sin(2 * Math.PI * notes[k] * t);
    right[i] = 0.3 * env * (Math.sin(2 * Math.PI * notes[k] * t) + 0.5 * Math.sin(2 * Math.PI * notes[k] * 1.5 * t));
  }
  return { sampleRate, channels: [left, right] };
}
