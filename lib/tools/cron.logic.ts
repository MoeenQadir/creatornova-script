/**
 * Cron expression parsing — 5-field cron (minute hour day-of-month month
 * day-of-week) plus @macros. Pure functions; next-run search steps minute
 * by minute and is capped so a pathological expression cannot loop forever.
 */

export interface CronFields {
  minute: number[];
  hour: number[];
  dom: number[];
  month: number[];
  dow: number[];
}

const MACROS: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

const MONTH_NAMES: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

const DOW_NAMES: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
};

const RANGES: Array<{ min: number; max: number; names?: Record<string, number> }> = [
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  { min: 1, max: 12, names: MONTH_NAMES },
  { min: 0, max: 6, names: DOW_NAMES },
];

const FIELD_NAMES = ["minute", "hour", "day of month", "month", "day of week"];

function parseValue(
  token: string,
  fieldIndex: number,
): number {
  const { min, max, names } = RANGES[fieldIndex];
  const lower = token.toLowerCase();
  if (names && lower in names) return names[lower];
  const n = Number(token);
  if (!Number.isInteger(n)) {
    throw new Error(`"${token}" is not a valid ${FIELD_NAMES[fieldIndex]} value.`);
  }
  if (n < min || n > max) {
    throw new Error(
      `${FIELD_NAMES[fieldIndex]} value ${n} is out of range (${min}–${max}).`,
    );
  }
  // Day-of-week 7 is Sunday in cron.
  if (fieldIndex === 4 && n === 7) return 0;
  return n;
}

function parseField(field: string, fieldIndex: number): number[] {
  const { min, max } = RANGES[fieldIndex];
  const values = new Set<number>();
  if (field === "*" || field === "?") {
    for (let v = min; v <= max; v++) values.add(v);
    return [...values];
  }
  for (const part of field.split(",")) {
    if (part === "") {
      throw new Error(`Empty value in the ${FIELD_NAMES[fieldIndex]} field.`);
    }
    const [rangePart, stepPart] = part.split("/");
    let step = 1;
    if (stepPart !== undefined) {
      step = Number(stepPart);
      if (!Number.isInteger(step) || step < 1) {
        throw new Error(`Step "${stepPart}" must be a positive whole number.`);
      }
    }
    let from = min;
    let to = max;
    if (rangePart === "*") {
      // whole range with step
    } else if (rangePart.includes("-")) {
      const [a, b] = rangePart.split("-");
      from = parseValue(a, fieldIndex);
      to = parseValue(b, fieldIndex);
      if (from > to) {
        throw new Error(
          `Range ${rangePart} is reversed in the ${FIELD_NAMES[fieldIndex]} field.`,
        );
      }
    } else {
      const v = parseValue(rangePart, fieldIndex);
      if (stepPart === undefined) {
        values.add(v);
        continue;
      }
      from = v;
      to = max;
    }
    for (let v = from; v <= to; v += step) values.add(v);
  }
  return [...values].sort((a, b) => a - b);
}

export function parseCron(expression: string): CronFields {
  const trimmed = expression.trim();
  const expanded = MACROS[trimmed.toLowerCase()] ?? trimmed;
  const fields = expanded.split(/\s+/);
  if (fields.length !== 5) {
    throw new Error(
      "A cron expression needs exactly 5 fields: minute, hour, day of month, month, day of week.",
    );
  }
  const [minute, hour, dom, month, dow] = fields.map((f, i) => parseField(f, i));
  return { minute, hour, dom, month, dow };
}

/** True when a field was written as * (or ?) — used for the dom/dow OR rule. */
function isWildcard(field: string): boolean {
  return field === "*" || field === "?";
}

function matches(date: Date, cron: CronFields, rawFields: string[]): boolean {
  if (!cron.minute.includes(date.getMinutes())) return false;
  if (!cron.hour.includes(date.getHours())) return false;
  if (!cron.month.includes(date.getMonth() + 1)) return false;
  const domMatch = cron.dom.includes(date.getDate());
  const dowMatch = cron.dow.includes(date.getDay());
  const domWild = isWildcard(rawFields[2]);
  const dowWild = isWildcard(rawFields[4]);
  // Standard cron: if both dom and dow are restricted, either may match.
  if (!domWild && !dowWild) return domMatch || dowMatch;
  if (!domWild) return domMatch;
  if (!dowWild) return dowMatch;
  return true;
}

/** Next `count` run times after `from` (exclusive), searching at most ~5 years. */
export function nextRuns(
  expression: string,
  from: Date,
  count = 5,
): Date[] {
  if (!Number.isInteger(count) || count < 1 || count > 20) {
    throw new Error("Ask for between 1 and 20 upcoming runs.");
  }
  const cron = parseCron(expression);
  const rawFields = (MACROS[expression.trim().toLowerCase()] ?? expression.trim()).split(/\s+/);
  const runs: Date[] = [];
  const cursor = new Date(from.getTime());
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);
  const limit = new Date(from.getTime() + 5 * 366 * 24 * 60 * 60 * 1000);
  while (runs.length < count && cursor <= limit) {
    if (matches(cursor, cron, rawFields)) runs.push(new Date(cursor));
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  if (runs.length < count) {
    throw new Error("No runs found in the next 5 years — check the expression (for example, 31 February never occurs).");
  }
  return runs;
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function listLabel(values: number[], labels: string[] | null, min: number, max: number): string {
  if (values.length === max - min + 1) return "every";
  if (labels) return values.map((v) => labels[v - min]).join(", ");
  return values.join(", ");
}

/** Plain-English explanation of a cron expression. */
export function describeCron(expression: string): string {
  const cron = parseCron(expression);
  const rawFields = (MACROS[expression.trim().toLowerCase()] ?? expression.trim()).split(/\s+/);
  const allWild = rawFields.every((f) => f === "*" || f === "?");
  if (allWild) return "Every minute of every day.";
  const parts: string[] = [];
  const minuteStep =
    cron.minute.length > 1 && cron.minute[1] - cron.minute[0] === cron.minute[2] - cron.minute[1]
      ? cron.minute[1] - cron.minute[0]
      : null;
  if (cron.minute.length === 1 && cron.hour.length === 1) {
    const hh = String(cron.hour[0]).padStart(2, "0");
    const mm = String(cron.minute[0]).padStart(2, "0");
    parts.push(`At ${hh}:${mm}`);
  } else if (cron.hour.length === 24 && minuteStep !== null && cron.minute[0] === 0) {
    parts.push(`Every ${minuteStep} minutes`);
  } else if (cron.hour.length === 24 && cron.minute.length === 1) {
    parts.push(`At ${cron.minute[0]} minutes past every hour`);
  } else if (cron.minute.length === 1 && cron.hour.length > 1) {
    parts.push(`At ${cron.minute[0]} minutes past the hour, at ${cron.hour.join(", ")}:00`);
  } else {
    parts.push("At the specified minutes and hours");
  }
  const domWild = isWildcard(rawFields[2]);
  const dowWild = isWildcard(rawFields[4]);
  const monthWild = isWildcard(rawFields[3]);
  if (!domWild) parts.push(`on day ${listLabel(cron.dom, null, 1, 31)} of the month`);
  if (!dowWild) parts.push(`on ${listLabel(cron.dow, DOW_LABELS, 0, 6)}`);
  if (!monthWild) parts.push(`in ${listLabel(cron.month, MONTH_LABELS, 1, 12)}`);
  return `${parts.join(", ")}.`;
}
