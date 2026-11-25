import { describe, expect, it } from "vitest";
import {
  applyFades,
  clampSelection,
  clipSeconds,
  encodeWavClip,
  estimateBytes,
  floatToInt16,
  formatClock,
  outputName,
  parseClock,
  peaks,
  sampleClip,
  sliceClip,
  toMono,
  type Clip,
} from "@/lib/tools/audioEdit";
import { encodeMp3, wavPcm16 } from "@/lib/tools/mp3Export";

const ramp = (n: number, v = 1) => Float32Array.from({ length: n }, () => v);

describe("audio trimmer and video to MP3: editing helpers", () => {
  it("reads and writes clock times, and keeps a selection in order inside the clip", () => {
    expect(formatClock(65.25)).toBe("1:05.3");
    expect(formatClock(3725)).toBe("1:02:05.0");
    expect(formatClock(0)).toBe("0:00.0");
    expect(parseClock("1:05.3")).toBe(65.3);
    expect(parseClock(" 90 ")).toBe(90);
    expect(parseClock("1:02:05")).toBe(3725);
    expect(parseClock("2,5")).toBe(2.5);
    expect(parseClock("1:75")).toBeNull();
    expect(parseClock("abc")).toBeNull();

    expect(clampSelection(6, 2, 8)).toEqual({ start: 2, end: 6 });
    expect(clampSelection(-3, 99, 8)).toEqual({ start: 0, end: 8 });
    expect(clampSelection(5, 5, 8)).toEqual({ start: 5, end: 5.1 });
    expect(clampSelection(8, 8, 8)).toEqual({ start: 7.9, end: 8 });
  });

  it("cuts the exact samples, fades both ends without overlap and mixes to mono", () => {
    const clip: Clip = { sampleRate: 10, channels: [Float32Array.from({ length: 100 }, (_, i) => i), ramp(100, 0.5)] };
    expect(clipSeconds(clip)).toBe(10);
    const part = sliceClip(clip, 2, 6);
    expect(part.channels[0].length).toBe(40);
    expect(part.channels[0][0]).toBe(20);
    expect(part.channels[0][39]).toBe(59);
    expect(clip.channels[0][20]).toBe(20); // the source is not changed

    const faded = applyFades({ sampleRate: 10, channels: [ramp(40)] }, 1, 1);
    expect(faded.channels[0][0]).toBe(0);
    expect(faded.channels[0][5]).toBeCloseTo(0.5);
    expect(faded.channels[0][20]).toBe(1);
    expect(faded.channels[0][39]).toBe(0);
    const capped = applyFades({ sampleRate: 10, channels: [ramp(10)] }, 5, 5);
    expect(capped.channels[0][4]).toBeCloseTo(0.8); // fades are cut to half the clip each

    const mono = toMono({ sampleRate: 10, channels: [ramp(4, 1), ramp(4, 0)] });
    expect(mono.channels.length).toBe(1);
    expect(Array.from(mono.channels[0])).toEqual([0.5, 0.5, 0.5, 0.5]);
  });

  it("writes an interleaved stereo WAV the MP3 helper can read back, and estimates sizes", () => {
    const clip: Clip = { sampleRate: 8000, channels: [Float32Array.from([0, 1, -1]), Float32Array.from([0.5, -0.5, 0])] };
    const wav = encodeWavClip(clip);
    expect(wav.length).toBe(44 + 3 * 2 * 2);
    const view = new DataView(wav.buffer);
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(28, true)).toBe(8000 * 4);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(16384);
    expect(view.getInt16(48, true)).toBe(32767);
    expect(view.getInt16(50, true)).toBe(-16384);
    expect(() => wavPcm16(wav.buffer as ArrayBuffer)).toThrow(/16-bit mono/);
    expect(Array.from(floatToInt16(Float32Array.from([2, -2])))).toEqual([32767, -32768]);

    expect(estimateBytes(4, "mp3", 2, 192)).toBe(96000);
    expect(estimateBytes(4, "wav", 2, 192)).toBe(705644);
    expect(estimateBytes(180, "mp3", 2, 128)).toBe(2880000);
    expect(outputName("Interview final.m4a", "trimmed", "mp3")).toBe("Interview final-trimmed.mp3");
    expect(outputName("clip.mov", "", "mp3")).toBe("clip.mp3");
    expect(outputName(".wav", "x", "wav")).toBe("audio-x.wav");
  });

  it("draws peaks and encodes the trimmed stereo sample to an MP3 of the expected size", async () => {
    const sample = sampleClip(8);
    expect(sample.channels.length).toBe(2);
    expect(clipSeconds(sample)).toBe(8);
    const wave = peaks(sample, 80);
    expect(wave.length).toBe(80);
    expect(Math.max(...wave)).toBeGreaterThan(0.3);
    expect(Math.max(...wave)).toBeLessThanOrEqual(1);

    const part = applyFades(sliceClip(sample, 2, 6), 0, 0.5);
    const [left, right] = part.channels.map(floatToInt16);
    const mp3 = new Uint8Array(await (await encodeMp3(left, part.sampleRate, { kbps: 192, right })).arrayBuffer());
    expect(mp3[0]).toBe(0xff);
    expect(mp3[1] & 0xe0).toBe(0xe0);
    // MPEG-1 stereo frame header: channel mode bits are not 11 (mono).
    expect((mp3[3] >> 6) & 3).not.toBe(3);
    expect(mp3.length).toBeGreaterThan(96000 * 0.95);
    expect(mp3.length).toBeLessThan(96000 * 1.1);
    await expect(encodeMp3(left, 44100, { right: right.subarray(1) })).rejects.toThrow(/same length/);
  });
});
