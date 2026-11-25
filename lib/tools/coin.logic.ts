/** Tally and streak maths for the coin flipper. */
export type Side = "Heads" | "Tails";

export interface CoinStats {
  total: number;
  heads: number;
  tails: number;
  headsPercent: number;
  tailsPercent: number;
  /** The longest run of the same side so far. */
  longest: { side: Side; length: number } | null;
  /** The run the latest flips are in. */
  current: { side: Side; length: number } | null;
}

export function coinStats(flips: Side[]): CoinStats {
  const heads = flips.filter((f) => f === "Heads").length;
  const total = flips.length;
  let longest: CoinStats["longest"] = null;
  let run: { side: Side; length: number } | null = null;
  for (const f of flips) {
    run = run && run.side === f ? { side: f, length: run.length + 1 } : { side: f, length: 1 };
    if (!longest || run.length > longest.length) longest = { ...run };
  }
  return {
    total,
    heads,
    tails: total - heads,
    headsPercent: total === 0 ? 0 : (heads / total) * 100,
    tailsPercent: total === 0 ? 0 : ((total - heads) / total) * 100,
    longest,
    current: run,
  };
}

/** The coin angle (degrees around the vertical axis) that shows `side`, always turning forward from `current`. */
export function coinAngle(current: number, side: Side, extraTurns = 5): number {
  const base = Math.floor(current / 360) * 360 + extraTurns * 360;
  return base + (side === "Heads" ? 0 : 180);
}
