/**
 * Unix timestamp conversion — pure functions. A timestamp is seconds (10
 * digits) or milliseconds (13 digits) since 1970-01-01T00:00:00Z.
 */

export type TimestampUnit = "seconds" | "milliseconds";

/** Heuristic: values >= 1e11 are milliseconds (1e11 s would be year 5138). */
export function detectTimestampUnit(value: number): TimestampUnit {
  return Math.abs(value) >= 100_000_000_000 ? "milliseconds" : "seconds";
}

export function timestampToMs(value: number, unit?: TimestampUnit): number {
  const u = unit ?? detectTimestampUnit(value);
  return u === "seconds" ? value * 1000 : value;
}

export function timestampToDate(value: number, unit?: TimestampUnit): Date {
  if (!Number.isFinite(value)) {
    throw new Error("Enter a finite number as the timestamp.");
  }
  const d = new Date(timestampToMs(value, unit));
  if (Number.isNaN(d.getTime())) {
    throw new Error("That timestamp is out of range for a date.");
  }
  return d;
}

/** Seconds or milliseconds since the Unix epoch for a date. */
export function dateToTimestamp(date: Date, unit: TimestampUnit = "seconds"): number {
  if (Number.isNaN(date.getTime())) {
    throw new Error("Enter a valid date and time.");
  }
  const ms = date.getTime();
  return unit === "seconds" ? Math.floor(ms / 1000) : ms;
}

export function formatIso(value: number, unit?: TimestampUnit): string {
  return timestampToDate(value, unit).toISOString();
}

export function formatLocal(
  value: number,
  unit: TimestampUnit | undefined,
  timeZone: string | undefined,
): string {
  const d = timestampToDate(value, unit);
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "full",
    timeStyle: "long",
    timeZone,
  }).format(d);
}

export function currentTimestamp(unit: TimestampUnit = "seconds"): number {
  return unit === "seconds" ? Math.floor(Date.now() / 1000) : Date.now();
}

/** Human relative time, e.g. "3 hours ago" / "in 2 days" / "just now". */
export function relativeTime(fromMs: number, nowMs: number = Date.now()): string {
  const diffSeconds = Math.round((nowMs - fromMs) / 1000);
  const abs = Math.abs(diffSeconds);
  const suffix = diffSeconds >= 0 ? "ago" : "";
  const prefix = diffSeconds < 0 ? "in " : "";
  const unit = (n: number, word: string) =>
    `${prefix}${n} ${word}${n === 1 ? "" : "s"}${suffix ? ` ${suffix}` : ""}`;
  if (abs < 5) return "just now";
  if (abs < 60) return unit(abs, "second");
  const minutes = Math.floor(abs / 60);
  if (minutes < 60) return unit(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return unit(hours, "hour");
  const days = Math.floor(hours / 24);
  if (days < 30) return unit(days, "day");
  const months = Math.floor(days / 30);
  if (months < 12) return unit(months, "month");
  return unit(Math.floor(months / 12), "year");
}
