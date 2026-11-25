/**
 * Random picker — coin, dice, list picker and shuffle.
 *
 * Uses crypto.getRandomValues with rejection sampling, so every outcome is
 * exactly equally likely (a plain `% n` would slightly favour low values).
 */

export type RandomSource = (maxExclusive: number) => number;

/** Unbiased integer in [0, maxExclusive) from crypto randomness. */
export const cryptoInt: RandomSource = (maxExclusive) => {
  if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > 2 ** 32) {
    throw new Error("Range must be a whole number between 1 and 4,294,967,296.");
  }
  if (maxExclusive === 1) return 0;
  const limit = Math.floor(2 ** 32 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let v: number;
  do {
    crypto.getRandomValues(buf);
    v = buf[0];
  } while (v >= limit);
  return v % maxExclusive;
};

export function flipCoins(count: number, random: RandomSource = cryptoInt): Array<"Heads" | "Tails"> {
  if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error("Flip between 1 and 1000 coins.");
  return Array.from({ length: count }, () => (random(2) === 0 ? "Heads" : "Tails"));
}

export const DICE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;

export function rollDice(count: number, sides: number, random: RandomSource = cryptoInt): number[] {
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new Error("Roll between 1 and 100 dice.");
  if (!Number.isInteger(sides) || sides < 2 || sides > 1000) throw new Error("Dice need between 2 and 1000 sides.");
  return Array.from({ length: count }, () => random(sides) + 1);
}

/** One entry per non-empty line (or comma-separated item when there is a single line). */
export function parseList(text: string): string[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 1 && lines[0].includes(",")) {
    return lines[0].split(",").map((s) => s.trim()).filter(Boolean);
  }
  return lines;
}

/** Picks `count` entries; unique picks never repeat an entry. */
export function pickFromList(
  items: string[],
  count: number,
  unique: boolean,
  random: RandomSource = cryptoInt,
): string[] {
  if (items.length === 0) throw new Error("Add at least one entry to pick from.");
  if (!Number.isInteger(count) || count < 1) throw new Error("Pick at least one entry.");
  if (unique && count > items.length) throw new Error(`You asked for ${count} unique picks but the list has only ${items.length} entries.`);
  if (!unique) return Array.from({ length: count }, () => items[random(items.length)]);
  const pool = [...items];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const idx = random(pool.length);
    out.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return out;
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(items: T[], random: RandomSource = cryptoInt): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Splits shuffled entries into `groups` teams as evenly as possible. */
export function makeTeams(items: string[], groups: number, random: RandomSource = cryptoInt): string[][] {
  if (!Number.isInteger(groups) || groups < 2) throw new Error("Make at least two teams.");
  if (items.length < groups) throw new Error(`You need at least ${groups} entries to make ${groups} teams.`);
  const teams: string[][] = Array.from({ length: groups }, () => []);
  shuffle(items, random).forEach((item, i) => teams[i % groups].push(item));
  return teams;
}
