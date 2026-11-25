/** First sentence of an outcome, trimmed — used on cards. Lives in its own
 * module so client components (cards inside the lazy tool explorer) don't
 * pull the whole tool registry for one helper. The registry re-exports it. */
export function firstSentence(outcome: string): string {
  const s = outcome.split(/(?<=[.!?])\s/)[0];
  return s.length > 140 ? `${s.slice(0, 137)}…` : s;
}
