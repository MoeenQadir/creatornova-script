/**
 * Decision wheel. The winner is chosen first with unbiased crypto randomness,
 * and the animation is then planned to stop on that slice, so the result never
 * depends on the frame rate or on how the spin looks.
 *
 * Angles are in degrees. Slice i starts at i × (360 ÷ n) clockwise from the top
 * of an unrotated wheel. The pointer is fixed at the top, so when the wheel has
 * turned clockwise by `rotation` degrees the pointer sits at angle −rotation on
 * the wheel.
 */
import { cryptoInt, type RandomSource } from "./randompick.logic";

export const WHEEL_MAX_ENTRIES = 40;
export const WHEEL_MAX_LABEL = 60;

/** One entry per non-empty line, trimmed, duplicates kept. */
export function parseWheelEntries(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim().slice(0, WHEEL_MAX_LABEL))
    .filter((l) => l !== "");
}

export function wheelProblem(entries: string[]): string | null {
  if (entries.length < 2) return "Add at least two entries to spin the wheel.";
  if (entries.length > WHEEL_MAX_ENTRIES) return `A wheel can hold up to ${WHEEL_MAX_ENTRIES} entries.`;
  return null;
}

export function sliceAngle(count: number): number {
  return 360 / count;
}

const mod360 = (a: number) => ((a % 360) + 360) % 360;

/** The index of the slice under the pointer once the wheel has turned `rotation` degrees clockwise. */
export function winnerAtRotation(rotation: number, count: number): number {
  const pointer = mod360(-rotation);
  const index = Math.floor(pointer / sliceAngle(count) + 1e-9);
  return Math.min(count - 1, index);
}

/**
 * A total clockwise rotation that stops with the middle part of slice `index`
 * under the pointer. `offset` (0 to 1) places the stop inside the slice, and is
 * kept away from the edges so the pointer never rests on a boundary.
 */
export function rotationForWinner(index: number, count: number, extraSpins: number, offset: number): number {
  const safe = 0.12 + Math.min(1, Math.max(0, offset)) * 0.76;
  const pointer = (index + safe) * sliceAngle(count);
  return Math.max(0, Math.floor(extraSpins)) * 360 + mod360(-pointer);
}

export interface SpinPlan {
  winner: number;
  rotation: number;
}

/** Chooses a winner uniformly and plans a rotation that lands on it. `current` is where the wheel rests now. */
export function planSpin(count: number, current: number, random: RandomSource = cryptoInt): SpinPlan {
  const winner = random(count);
  const offset = random(1000) / 1000;
  const spins = 5 + random(3);
  const target = rotationForWinner(winner, count, spins, offset);
  // Always move forward from the current resting angle.
  const base = Math.ceil(current / 360) * 360;
  return { winner, rotation: base + target };
}
