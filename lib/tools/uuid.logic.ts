/**
 * UUID v4 generation — crypto.randomUUID when available, a rejection-sampled
 * fallback otherwise. An injectable byte source keeps it testable.
 */

export function uuidFromBytes(random: (maxExclusive: number) => number): string {
  const hex = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < 32; i++) {
    // Version nibble at position 12, variant nibble at position 16.
    if (i === 12) out += "4";
    else if (i === 16) out += hex[8 + (random(4) | 0)];
    else out += hex[random(16) | 0];
    if (i === 7 || i === 11 || i === 15 || i === 19) out += "-";
  }
  return out;
}

export function defaultRandom(maxExclusive: number): number {
  const buf = new Uint16Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % maxExclusive;
}

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return uuidFromBytes(defaultRandom);
}

export function generateUuids(count: number): string[] {
  if (!Number.isInteger(count) || count < 1 || count > 1000) {
    throw new Error("Generate between 1 and 1,000 UUIDs.");
  }
  return Array.from({ length: count }, () => generateUuid());
}

/** Loose format check for the display layer. */
export function isUuidV4(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
    value,
  );
}

/* ------------------------------------------------------------ version 7 */

function hexOf(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return `${out.slice(0, 8)}-${out.slice(8, 12)}-${out.slice(12, 16)}-${out.slice(16, 20)}-${out.slice(20)}`;
}

/**
 * Version 7 UUIDs (RFC 9562): a 48-bit Unix millisecond timestamp, then
 * random bits, so they sort by creation time, which keeps database indexes
 * compact. Inside one millisecond the 12-bit rand_a field counts up, so a
 * batch made in the same instant still sorts in creation order.
 */
export function generateUuidsV7(
  count: number,
  now: () => number = Date.now,
  fill: (bytes: Uint8Array) => void = (b) => crypto.getRandomValues(b),
): string[] {
  if (!Number.isInteger(count) || count < 1 || count > 1000) {
    throw new Error("Generate between 1 and 1,000 UUIDs.");
  }
  const out: string[] = [];
  let lastMs = -1;
  let counter = 0;
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(16);
    fill(bytes);
    let ms = Math.max(now(), lastMs);
    if (ms === lastMs) {
      counter++;
      if (counter > 0xfff) {
        ms = lastMs + 1;
        counter = bytes[6] & 0x07;
      }
    } else {
      // Start low in the 12-bit space so there is room to count up.
      counter = ((bytes[6] & 0x07) << 8) | bytes[7];
    }
    lastMs = ms;
    let t = ms;
    for (let b = 5; b >= 0; b--) {
      bytes[b] = t % 256;
      t = Math.floor(t / 256);
    }
    bytes[6] = 0x70 | ((counter >> 8) & 0x0f);
    bytes[7] = counter & 0xff;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    out.push(hexOf(bytes));
  }
  return out;
}

/* ------------------------------------------------------------ inspecting */

export interface UuidInfo {
  valid: boolean;
  version?: number;
  variant?: "RFC 9562" | "NCS (old)" | "Microsoft (old)" | "reserved";
  /** Creation time for versions 1, 6 and 7. */
  time?: Date;
  normalized?: string;
  special?: "nil" | "max";
}

/** Reads a pasted UUID (any case, with or without hyphens or braces) and reports its version, variant and time. */
export function inspectUuid(text: string): UuidInfo {
  const hex = text.trim().replace(/^urn:uuid:/i, "").replace(/[{}\s-]/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return { valid: false };
  const normalized = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  if (/^0+$/.test(hex)) return { valid: true, normalized, special: "nil" };
  if (/^f+$/.test(hex)) return { valid: true, normalized, special: "max" };
  const version = parseInt(hex[12], 16);
  const v = parseInt(hex[16], 16);
  const variant = v < 8 ? "NCS (old)" : v < 12 ? "RFC 9562" : v < 14 ? "Microsoft (old)" : "reserved";
  const info: UuidInfo = { valid: true, version, variant, normalized };
  if (variant === "RFC 9562") {
    if (version === 7) info.time = new Date(parseInt(hex.slice(0, 12), 16));
    if (version === 1 || version === 6) {
      // 60-bit count of 100 ns intervals since 15 October 1582.
      const ticks =
        version === 1
          ? BigInt(`0x${hex.slice(13, 16)}${hex.slice(8, 12)}${hex.slice(0, 8)}`)
          : BigInt(`0x${hex.slice(0, 12)}${hex.slice(13, 16)}`);
      const ms = Number((ticks - BigInt("122192928000000000")) / BigInt(10000));
      info.time = new Date(ms);
    }
  }
  return info;
}

export type UuidListFormat = "lines" | "json" | "sql" | "csv";

/** Joins UUIDs for pasting into code: one per line, a JSON array, an SQL IN list or comma separated. */
export function formatUuidList(values: string[], format: UuidListFormat): string {
  if (format === "json") return JSON.stringify(values, null, 2);
  if (format === "sql") return `(${values.map((v) => `'${v}'`).join(", ")})`;
  if (format === "csv") return values.join(",");
  return values.join("\n");
}
