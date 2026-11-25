/** Dice notation, pip layouts and totals for the dice roller. */

export interface DiceSpec {
  count: number;
  sides: number;
  modifier: number;
}

export const DICE_MAX_COUNT = 20;
export const DICE_MAX_SIDES = 1000;
export const DICE_MAX_MODIFIER = 10000;

/** Parses notation such as "2d6+3", "d20" or "4d8 - 1". Returns null when it is not valid. */
export function parseDiceNotation(text: string): DiceSpec | null {
  const m = /^\s*(\d{0,2})\s*d\s*(\d{1,4})\s*(?:([+-])\s*(\d{1,5}))?\s*$/i.exec(text);
  if (!m) return null;
  const count = m[1] === "" ? 1 : Number(m[1]);
  const sides = Number(m[2]);
  const modifier = m[3] ? (m[3] === "-" ? -1 : 1) * Number(m[4]) : 0;
  return diceProblem({ count, sides, modifier }) ? null : { count, sides, modifier };
}

export function diceProblem(s: DiceSpec): string | null {
  if (!Number.isInteger(s.count) || s.count < 1 || s.count > DICE_MAX_COUNT) return `Roll between 1 and ${DICE_MAX_COUNT} dice.`;
  if (!Number.isInteger(s.sides) || s.sides < 2 || s.sides > DICE_MAX_SIDES) return `Dice need between 2 and ${DICE_MAX_SIDES} sides.`;
  if (!Number.isInteger(s.modifier) || Math.abs(s.modifier) > DICE_MAX_MODIFIER) return `The modifier must be a whole number up to ${DICE_MAX_MODIFIER}.`;
  return null;
}

export function formatDiceNotation(s: DiceSpec): string {
  const mod = s.modifier === 0 ? "" : s.modifier > 0 ? `+${s.modifier}` : `${s.modifier}`;
  return `${s.count}d${s.sides}${mod}`;
}

export function diceRange(s: DiceSpec): { min: number; max: number; average: number } {
  return { min: s.count + s.modifier, max: s.count * s.sides + s.modifier, average: (s.count * (s.sides + 1)) / 2 + s.modifier };
}

export function diceTotal(rolls: number[], modifier: number): number {
  return rolls.reduce((a, b) => a + b, 0) + modifier;
}

/** Positions (0 to 8, row by row on a 3 × 3 grid) of the pips on a six-sided die face. */
export function pipPositions(face: number): number[] {
  switch (face) {
    case 1: return [4];
    case 2: return [0, 8];
    case 3: return [0, 4, 8];
    case 4: return [0, 2, 6, 8];
    case 5: return [0, 2, 4, 6, 8];
    case 6: return [0, 2, 3, 5, 6, 8];
    default: return [];
  }
}

/** How many ways each total of `count` dice with `sides` sides can happen, for the odds table. */
export function totalOdds(count: number, sides: number): { total: number; ways: number; percent: number }[] {
  if (count < 1 || count > 6 || sides < 2 || sides > 20) return [];
  let ways: number[] = [1];
  for (let d = 0; d < count; d++) {
    const next = new Array(ways.length + sides - 1).fill(0);
    ways.forEach((w, i) => {
      for (let f = 0; f < sides; f++) next[i + f] += w;
    });
    ways = next;
  }
  const all = sides ** count;
  return ways.map((w, i) => ({ total: count + i, ways: w, percent: (w / all) * 100 }));
}
