/**
 * Typing speed test — scoring and passages.
 *
 * WPM uses the standard convention: one "word" is five characters
 * (including spaces), so results are comparable across passages.
 */

export const PASSAGES: string[] = [
  "A good tool does one job clearly. It opens quickly, explains its limits, and gets out of the way once the result is ready to download.",
  "Privacy is easier to promise when nothing leaves your device. The browser reads the file, does the work locally, and forgets everything when you close the tab.",
  "Typing quickly is mostly about rhythm. Keep your eyes on the text, let your fingers find the keys, and accept that a steady pace beats a fast, messy one.",
  "Small habits add up over a long project: name files clearly, save early, keep a backup, and write down the decisions that future you will otherwise forget.",
  "The morning train was quiet except for the soft hum of the engine and the occasional rustle of a newspaper turning over in somebody's hands.",
  "Numbers tell a story only when you know where they came from. Check the source, read the footnote, and ask what was left out before you trust a chart.",
  "When the build finally passed, the whole team breathed out. Nothing dramatic had happened, but a long week of careful fixes had quietly paid off.",
  "Good documentation answers the question you have right now, not the one the author imagined. Short examples beat long explanations almost every time.",
];

export interface TypingStats {
  grossWpm: number;
  netWpm: number;
  accuracy: number; // 0-100
  correctChars: number;
  incorrectChars: number;
  typedChars: number;
  elapsedSeconds: number;
  complete: boolean;
}

/**
 * Compares typed text to the target position by position.
 * Net WPM subtracts one word per uncorrected error per minute.
 */
export function scoreTyping(target: string, typed: string, elapsedMs: number): TypingStats {
  const limit = Math.min(typed.length, target.length);
  let correct = 0;
  for (let i = 0; i < limit; i++) if (typed[i] === target[i]) correct++;
  const incorrect = typed.length - correct;
  const minutes = Math.max(elapsedMs, 1) / 60000;
  const gross = typed.length / 5 / minutes;
  const net = Math.max(0, gross - incorrect / minutes);
  const accuracy = typed.length === 0 ? 100 : (correct / typed.length) * 100;
  return {
    grossWpm: Math.round(gross),
    netWpm: Math.round(net),
    accuracy: Math.round(accuracy * 10) / 10,
    correctChars: correct,
    incorrectChars: incorrect,
    typedChars: typed.length,
    elapsedSeconds: Math.round((elapsedMs / 1000) * 10) / 10,
    complete: typed.length >= target.length,
  };
}

/** Rough bands, for orientation only. */
export function speedBand(netWpm: number): string {
  if (netWpm < 20) return "Beginner";
  if (netWpm < 40) return "Average";
  if (netWpm < 60) return "Above average";
  if (netWpm < 80) return "Fast";
  return "Expert";
}
