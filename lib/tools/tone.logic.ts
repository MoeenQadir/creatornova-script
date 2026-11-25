/** Note names, frequencies and tuning maths for the tone generator. */

export const FREQ_MIN = 20;
export const FREQ_MAX = 20000;
export const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] as const;

/** Frequency of a note in equal temperament. `semitone` is 0 for C, 9 for A. A4 is the reference. */
export function noteFrequency(semitone: number, octave: number, a4 = 440): number {
  const midi = 12 * (octave + 1) + semitone;
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export interface NearestNote {
  name: string;
  octave: number;
  frequency: number;
  /** How far the input is from the note, in cents (-50 to 50). */
  cents: number;
}

export function nearestNote(frequency: number, a4 = 440): NearestNote | null {
  if (!(frequency > 0) || !(a4 > 0)) return null;
  const midiExact = 69 + 12 * Math.log2(frequency / a4);
  const midi = Math.round(midiExact);
  const semitone = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return {
    name: NOTE_NAMES[semitone],
    octave,
    frequency: a4 * Math.pow(2, (midi - 69) / 12),
    cents: Math.round((midiExact - midi) * 100),
  };
}

export function frequencyProblem(frequency: number): string | null {
  if (!Number.isFinite(frequency) || frequency < FREQ_MIN || frequency > FREQ_MAX) {
    return `Enter a frequency between ${FREQ_MIN} Hz and ${FREQ_MAX.toLocaleString("en-US")} Hz, the range of human hearing.`;
  }
  return null;
}

/** Slider position (0 to 1) on a logarithmic scale, so every octave gets the same room. */
export function frequencyToPosition(frequency: number): number {
  return (Math.log(frequency) - Math.log(FREQ_MIN)) / (Math.log(FREQ_MAX) - Math.log(FREQ_MIN));
}
export function positionToFrequency(position: number): number {
  const p = Math.min(1, Math.max(0, position));
  return Math.exp(Math.log(FREQ_MIN) + p * (Math.log(FREQ_MAX) - Math.log(FREQ_MIN)));
}

export const WAVEFORMS = ["sine", "square", "sawtooth", "triangle"] as const;
export type Waveform = (typeof WAVEFORMS)[number];

export interface TonePreset {
  label: string;
  frequency: number;
  hint: string;
}

export const TONE_PRESETS: TonePreset[] = [
  { label: "A4 (440 Hz)", frequency: 440, hint: "Concert pitch used to tune orchestras" },
  { label: "Middle C", frequency: 261.63, hint: "C4 on a piano" },
  { label: "1 kHz", frequency: 1000, hint: "The standard test tone" },
  { label: "50 Hz", frequency: 50, hint: "Deep bass, tests a subwoofer" },
  { label: "100 Hz", frequency: 100, hint: "Low bass" },
  { label: "10 kHz", frequency: 10000, hint: "High treble, many adults hear little above about 15 kHz" },
];

/** Linear gain for a volume slider (0 to 100), squared so the control feels even to the ear. */
export function volumeToGain(volume: number): number {
  const v = Math.min(100, Math.max(0, volume)) / 100;
  return v * v;
}
