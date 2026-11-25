/**
 * Noise generation for the noise generator. White noise has equal energy at
 * every frequency, pink noise loses 3 dB per octave and brown noise loses
 * 6 dB per octave, so each one sounds progressively deeper and softer.
 */

export type NoiseColor = "white" | "pink" | "brown";

export interface NoiseInfo {
  id: NoiseColor;
  label: string;
  hint: string;
}

export const NOISE_COLORS: NoiseInfo[] = [
  { id: "white", label: "White", hint: "Bright and hissy, like static or a fan. Good for masking sudden sounds." },
  { id: "pink", label: "Pink", hint: "Softer than white, like steady rain or wind. A popular choice for sleep and focus." },
  { id: "brown", label: "Brown", hint: "Deep and rumbling, like a waterfall or distant thunder." },
];

/** Filter memory carried from one block to the next so the sound has no seams. */
export interface NoiseState {
  b0: number;
  b1: number;
  b2: number;
  b3: number;
  b4: number;
  b5: number;
  b6: number;
  brown: number;
}

export function newNoiseState(): NoiseState {
  return { b0: 0, b1: 0, b2: 0, b3: 0, b4: 0, b5: 0, b6: 0, brown: 0 };
}

const clamp = (x: number) => (x > 1 ? 1 : x < -1 ? -1 : x);

/**
 * Fills `out` with noise between -1 and 1. Pink noise uses Paul Kellet's
 * economy filter and brown noise is a leaky running sum of white noise, with
 * gains chosen so the three sound about equally loud.
 */
export function fillNoise(color: NoiseColor, out: Float32Array, state: NoiseState, random: () => number = Math.random): void {
  const s = state;
  for (let i = 0; i < out.length; i++) {
    const white = random() * 2 - 1;
    if (color === "white") {
      out[i] = white * 0.5;
    } else if (color === "pink") {
      s.b0 = 0.99886 * s.b0 + white * 0.0555179;
      s.b1 = 0.99332 * s.b1 + white * 0.0750759;
      s.b2 = 0.969 * s.b2 + white * 0.153852;
      s.b3 = 0.8665 * s.b3 + white * 0.3104856;
      s.b4 = 0.55 * s.b4 + white * 0.5329522;
      s.b5 = -0.7616 * s.b5 - white * 0.016898;
      const pink = s.b0 + s.b1 + s.b2 + s.b3 + s.b4 + s.b5 + s.b6 + white * 0.5362;
      s.b6 = white * 0.115926;
      out[i] = clamp(pink * 0.11);
    } else {
      s.brown = (s.brown + 0.02 * white) / 1.02;
      out[i] = clamp(s.brown * 3.5);
    }
  }
}

/**
 * Makes a loop with no click where it repeats. `raw` holds `length + fade`
 * samples of continuous noise. The first `fade` samples of the loop are an
 * equal-power blend into the extra samples at the end, so the last sample is
 * followed by the sample that comes right after it in the raw noise.
 */
export function makeLoopable(raw: Float32Array, fade: number): Float32Array {
  const length = raw.length - fade;
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    if (i < fade) {
      const t = (i / fade) * (Math.PI / 2);
      out[i] = raw[length + i] * Math.cos(t) + raw[i] * Math.sin(t);
    } else {
      out[i] = raw[i];
    }
  }
  return out;
}

/**
 * How jagged a signal is: the average jump between neighbouring samples
 * divided by the average size of a sample. Bright noise scores higher.
 */
export function roughness(samples: Float32Array): number {
  if (samples.length < 2) return 0;
  let diff = 0;
  let size = 0;
  for (let i = 1; i < samples.length; i++) {
    diff += Math.abs(samples[i] - samples[i - 1]);
    size += Math.abs(samples[i]);
  }
  return size === 0 ? 0 : diff / size;
}

export const TIMER_MINUTES = [0, 15, 30, 45, 60, 90, 120, 480] as const;

export function timerLabel(minutes: number): string {
  if (minutes === 0) return "No timer";
  if (minutes < 60) return `${minutes} minutes`;
  const h = minutes / 60;
  return `${h} ${h === 1 ? "hour" : "hours"}`;
}

/** Seconds left on a sleep timer, never below zero. */
export function remainingSeconds(startedMs: number, minutes: number, nowMs: number): number {
  return Math.max(0, Math.ceil((startedMs + minutes * 60000 - nowMs) / 1000));
}

/** 75 -> "1:15", 3725 -> "1:02:05". */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}

export const CUTOFF_MIN = 200;
export const CUTOFF_MAX = 20000;

/** Slider position 0 to 1 -> low-pass cutoff in hertz on a log scale. */
export function positionToCutoff(position: number): number {
  const p = Math.min(1, Math.max(0, position));
  return Math.round(CUTOFF_MIN * Math.pow(CUTOFF_MAX / CUTOFF_MIN, p));
}

export function cutoffToPosition(cutoff: number): number {
  const c = Math.min(CUTOFF_MAX, Math.max(CUTOFF_MIN, cutoff));
  return Math.log(c / CUTOFF_MIN) / Math.log(CUTOFF_MAX / CUTOFF_MIN);
}
