/**
 * Random number generation — crypto-quality with rejection sampling,
 * unique mode, sort. Injected RNG keeps the math testable.
 */

export interface RandomNumberOptions {
  min: number;
  max: number;
  count: number;
  unique: boolean;
  sort: "none" | "asc" | "desc";
}

export function validateRandomOptions(o: RandomNumberOptions): void {
  if (!Number.isInteger(o.min) || !Number.isInteger(o.max)) {
    throw new Error("Min and max must be whole numbers.");
  }
  if (o.min > o.max) {
    throw new Error("Min cannot exceed max.");
  }
  if (!Number.isInteger(o.count) || o.count < 1 || o.count > 10000) {
    throw new Error("Count must be between 1 and 10,000.");
  }
  if (o.unique && o.max - o.min + 1 < o.count) {
    throw new Error(
      `Range ${o.min}–${o.max} has only ${o.max - o.min + 1} values — fewer than the ${o.count} unique numbers requested.`,
    );
  }
}

/** Rejection sampling over the full 32-bit space — no modulo bias. */
export function defaultRandomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let x = 0;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % maxExclusive;
}

export function randomIntegers(
  options: RandomNumberOptions,
  randomInt: (maxExclusive: number) => number = defaultRandomInt,
): number[] {
  validateRandomOptions(options);
  const span = options.max - options.min + 1;
  const out: number[] = [];

  if (options.unique) {
    const pool = Array.from({ length: span }, (_, i) => options.min + i);
    for (let i = 0; i < options.count; i++) {
      const j = randomInt(pool.length);
      out.push(pool[j]);
      pool[j] = pool[pool.length - 1];
      pool.pop();
    }
  } else {
    for (let i = 0; i < options.count; i++) {
      out.push(options.min + randomInt(span));
    }
  }

  if (options.sort === "asc") out.sort((a, b) => a - b);
  if (options.sort === "desc") out.sort((a, b) => b - a);
  return out;
}
