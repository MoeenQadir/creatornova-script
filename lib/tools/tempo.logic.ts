/** Tempo maths shared by the metronome and the BPM counter. */

export const BPM_MIN = 20;
export const BPM_MAX = 300;

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return 120;
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm * 10) / 10));
}

export interface TempoName {
  name: string;
  from: number;
  to: number;
}

export const TEMPO_NAMES: TempoName[] = [
  { name: "Grave", from: 20, to: 39 },
  { name: "Largo", from: 40, to: 59 },
  { name: "Adagio", from: 60, to: 75 },
  { name: "Andante", from: 76, to: 107 },
  { name: "Moderato", from: 108, to: 119 },
  { name: "Allegro", from: 120, to: 155 },
  { name: "Vivace", from: 156, to: 175 },
  { name: "Presto", from: 176, to: 199 },
  { name: "Prestissimo", from: 200, to: BPM_MAX },
];

export function tempoName(bpm: number): string {
  const r = Math.round(bpm);
  return TEMPO_NAMES.find((t) => r >= t.from && r <= t.to)?.name ?? (r < BPM_MIN ? "Grave" : "Prestissimo");
}

/** Seconds between two beats. */
export function beatSeconds(bpm: number): number {
  return 60 / bpm;
}

/** Beats per bar and the note that gets the beat. */
export interface TimeSignature {
  beats: number;
  unit: 2 | 4 | 8;
}

export const SIGNATURES: TimeSignature[] = [
  { beats: 2, unit: 4 },
  { beats: 3, unit: 4 },
  { beats: 4, unit: 4 },
  { beats: 5, unit: 4 },
  { beats: 6, unit: 8 },
  { beats: 7, unit: 8 },
];

export const SUBDIVISIONS = [
  { value: 1, label: "Quarter notes" },
  { value: 2, label: "Eighth notes" },
  { value: 3, label: "Triplets" },
  { value: 4, label: "Sixteenth notes" },
] as const;

export type ClickKind = "accent" | "beat" | "sub";

export interface Click {
  /** Seconds after the start. */
  time: number;
  kind: ClickKind;
  /** 0-based beat within the bar. */
  beat: number;
  /** 0-based subdivision within the beat. */
  sub: number;
}

/**
 * The click at position `n` (0 for the very first one). Beat 1 of every bar
 * is the accent, other beats are plain and in-between clicks are soft.
 */
export function clickAt(n: number, bpm: number, beatsPerBar: number, subdivision: number): Click {
  const perBeat = Math.max(1, subdivision);
  const beatIndex = Math.floor(n / perBeat);
  const sub = n % perBeat;
  const beat = beatIndex % beatsPerBar;
  return {
    time: (n * beatSeconds(bpm)) / perBeat,
    kind: sub !== 0 ? "sub" : beat === 0 ? "accent" : "beat",
    beat,
    sub,
  };
}

export const TAP_RESET_MS = 2500;
export const TAP_WINDOW = 8;

/**
 * BPM from tap times in milliseconds. Taps before a pause longer than
 * `TAP_RESET_MS` are dropped, and only the last `TAP_WINDOW` taps are used.
 * Needs at least two taps.
 */
export function tapTempo(taps: number[]): number | null {
  let start = 0;
  for (let i = 1; i < taps.length; i++) if (taps[i] - taps[i - 1] > TAP_RESET_MS) start = i;
  const recent = taps.slice(start).slice(-TAP_WINDOW);
  if (recent.length < 2) return null;
  const avg = (recent[recent.length - 1] - recent[0]) / (recent.length - 1);
  if (!(avg > 0)) return null;
  return Math.round((60000 / avg) * 10) / 10;
}

/** Number of taps that count toward the current estimate. */
export function tapsInWindow(taps: number[]): number {
  let start = 0;
  for (let i = 1; i < taps.length; i++) if (taps[i] - taps[i - 1] > TAP_RESET_MS) start = i;
  return Math.min(TAP_WINDOW, taps.length - start);
}
