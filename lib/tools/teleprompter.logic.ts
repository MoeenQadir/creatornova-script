/** Timing for the teleprompter. Speed is set in words per minute, the way people speak. */

export const WPM_MIN = 40;
export const WPM_MAX = 400;
export const WPM_DEFAULT = 150;

export function clampWpm(wpm: number): number {
  if (!Number.isFinite(wpm)) return WPM_DEFAULT;
  return Math.min(WPM_MAX, Math.max(WPM_MIN, Math.round(wpm)));
}

export function countWords(text: string): number {
  const t = text.trim();
  return t === "" ? 0 : t.split(/\s+/).length;
}

/** Seconds to read `words` at `wpm`. */
export function readSeconds(words: number, wpm: number): number {
  return wpm > 0 ? (words / wpm) * 60 : 0;
}

/** How a speaking speed is usually described. */
export function paceName(wpm: number): string {
  if (wpm < 110) return "Slow";
  if (wpm < 160) return "Conversational";
  if (wpm < 190) return "Brisk";
  return "Very fast";
}

/**
 * How far the text has moved after `elapsedSeconds`, in pixels. The text moves
 * at a steady speed so the last line reaches the reading line exactly when the
 * reading time ends.
 */
export function scrollOffset(elapsedSeconds: number, durationSeconds: number, maxOffset: number): number {
  if (!(durationSeconds > 0) || !(maxOffset > 0)) return 0;
  return Math.min(maxOffset, Math.max(0, (elapsedSeconds / durationSeconds) * maxOffset));
}

/** Elapsed time that matches a given offset, used to keep the place when the speed changes. */
export function elapsedForOffset(offset: number, durationSeconds: number, maxOffset: number): number {
  if (!(maxOffset > 0) || !(durationSeconds > 0)) return 0;
  return Math.min(durationSeconds, Math.max(0, (offset / maxOffset) * durationSeconds));
}

export const FONT_MIN = 24;
export const FONT_MAX = 120;
