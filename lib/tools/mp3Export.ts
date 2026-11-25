/**
 * MP3 export for the text-to-speech reader. The WAV made by the speech
 * engine is re-encoded with lamejs (a JavaScript port of LAME, LGPL-3.0),
 * which is only downloaded when someone asks for an MP3. Encoding runs in
 * small batches so the page stays responsive and the job can be cancelled.
 */

/** 64 kbps mono is clear for speech and about 0.5 MB per minute. */
export const MP3_KBPS = 64;

/** Sample rates an MP3 frame can carry. */
const MP3_RATES = new Set([8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000]);

/** Samples handed to the encoder per call (one MPEG-1 frame). */
const FRAME = 1152;

/** Frames encoded between pauses that let the browser repaint. */
const BATCH_FRAMES = 200;

/** Read the 16-bit PCM samples out of a mono WAV file. */
export function wavPcm16(buffer: ArrayBuffer): { samples: Int16Array; sampleRate: number } {
  const view = new DataView(buffer);
  const tag = (at: number) => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
  if (buffer.byteLength < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new Error("This is not a WAV file.");

  let sampleRate = 0;
  let channels = 0;
  let bits = 0;
  let offset = 12;
  while (offset + 8 <= buffer.byteLength) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === "fmt ") {
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bits = view.getUint16(body + 14, true);
    } else if (id === "data") {
      if (channels !== 1 || bits !== 16) throw new Error("Only 16-bit mono WAV audio can be turned into MP3 here.");
      const length = Math.min(size, buffer.byteLength - body) >> 1;
      return { samples: new Int16Array(buffer.slice(body, body + length * 2)), sampleRate };
    }
    offset = body + size + (size & 1);
  }
  throw new Error("The WAV file has no audio data.");
}

/** Rough MP3 size for a duration, used to tell people what to expect. */
export function estimateMp3Bytes(seconds: number, kbps = MP3_KBPS): number {
  return Math.round((seconds * kbps * 1000) / 8);
}

export interface Mp3Options {
  kbps?: number;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
  /** Right channel for stereo output; `samples` is then the left channel. */
  right?: Int16Array;
}

/** Encode 16-bit PCM to an MP3 file: mono, or stereo when `options.right` is given. */
export async function encodeMp3(samples: Int16Array, sampleRate: number, options: Mp3Options = {}): Promise<Blob> {
  if (!MP3_RATES.has(sampleRate)) throw new Error(`MP3 cannot store audio sampled at ${sampleRate} Hz.`);
  const right = options.right;
  if (right && right.length !== samples.length) throw new Error("Both stereo channels must have the same length.");
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const encoder = new Mp3Encoder(right ? 2 : 1, sampleRate, options.kbps ?? MP3_KBPS);
  const parts: Uint8Array[] = [];
  const total = samples.length;
  for (let start = 0, frames = 0; start < total; start += FRAME, frames++) {
    const end = Math.min(total, start + FRAME);
    const out = right ? encoder.encodeBuffer(samples.subarray(start, end), right.subarray(start, end)) : encoder.encodeBuffer(samples.subarray(start, end));
    if (out.length > 0) parts.push(new Uint8Array(out));
    if (frames % BATCH_FRAMES === BATCH_FRAMES - 1) {
      if (options.signal?.aborted) throw new DOMException("MP3 export cancelled.", "AbortError");
      options.onProgress?.(start / total);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  const tail = encoder.flush();
  if (tail.length > 0) parts.push(new Uint8Array(tail));
  options.onProgress?.(1);
  return new Blob(parts as BlobPart[], { type: "audio/mpeg" });
}

/** Turn a WAV blob made by the speech engine into an MP3 blob. */
export async function wavBlobToMp3(wav: Blob, options: Mp3Options = {}): Promise<Blob> {
  const { samples, sampleRate } = wavPcm16(await wav.arrayBuffer());
  return encodeMp3(samples, sampleRate, options);
}
