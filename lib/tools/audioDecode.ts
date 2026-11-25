/**
 * Browser-only helpers shared by the Audio Trimmer and Video to MP3 tools:
 * decode any audio or video file the browser can read, and write the
 * result as MP3 or WAV. Nothing leaves the tab.
 */

import { DECODE_RATE, encodeWavClip, floatToInt16, sliceClip, type AudioFormat, type Clip } from "./audioEdit";
import { encodeMp3 } from "./mp3Export";

type OfflineCtor = typeof OfflineAudioContext;

/** Decodes the audio track of a file at 44.1 kHz. Throws a readable error when the browser cannot. */
export async function decodeAudioFile(file: Blob): Promise<Clip> {
  const Ctor: OfflineCtor | undefined =
    typeof window === "undefined"
      ? undefined
      : window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: OfflineCtor }).webkitOfflineAudioContext;
  if (!Ctor) throw new Error("This browser cannot decode audio. Try a current version of Chrome, Edge, Firefox or Safari.");
  const data = await file.arrayBuffer();
  const ctx = new Ctor(2, 1, DECODE_RATE);
  let buffer: AudioBuffer;
  try {
    buffer = await ctx.decodeAudioData(data);
  } catch {
    throw new Error(
      "Your browser could not read any audio in this file. It may have no sound track, or use a format this browser does not play. MP3, WAV, M4A, AAC and MP4 work everywhere; OGG, Opus and WebM work in Chrome, Edge and Firefox.",
    );
  }
  if (buffer.length === 0) throw new Error("This file has no audio in it.");
  const channels: Float32Array[] = [];
  for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++) channels.push(buffer.getChannelData(c));
  return { channels, sampleRate: buffer.sampleRate };
}

export interface ExportOptions {
  format: AudioFormat;
  kbps: number;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/** Writes a clip as an MP3 (mono or stereo) or a 16-bit WAV. */
export async function exportClip(clip: Clip, options: ExportOptions): Promise<Blob> {
  if (options.format === "wav") {
    options.onProgress?.(1);
    return new Blob([encodeWavClip(clip).buffer as ArrayBuffer], { type: "audio/wav" });
  }
  const [left, right] = clip.channels.map(floatToInt16);
  return encodeMp3(left, clip.sampleRate, { kbps: options.kbps, right, onProgress: options.onProgress, signal: options.signal });
}

/** Plays part of a clip through the speakers. `startedAt` is on the context clock, for a playhead. */
export function previewClip(
  clip: Clip,
  start: number,
  end: number,
  onEnded: () => void,
): { stop: () => void; context: AudioContext; startedAt: number } | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  const part = sliceClip(clip, start, end);
  const length = part.channels[0]?.length ?? 0;
  if (length === 0) return null;
  const context = new Ctor();
  const buffer = context.createBuffer(part.channels.length, length, part.sampleRate);
  part.channels.forEach((ch, i) => buffer.getChannelData(i).set(ch));
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    void context.close();
    onEnded();
  };
  source.onended = finish;
  const startedAt = context.currentTime;
  source.start();
  return {
    context,
    startedAt,
    stop: () => {
      try {
        source.onended = null;
        source.stop();
      } catch {
        /* already stopped */
      }
      finish();
    },
  };
}
