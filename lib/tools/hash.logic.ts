/**
 * Hashing for the hash generator. SHA digests and SHA HMACs come from the
 * browser's WebCrypto engine; MD5 (which WebCrypto does not offer) is a small
 * incremental implementation here, so files can be read in chunks. Nothing
 * leaves the device.
 */

export const HASH_ALGORITHMS = ["MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const;

export type HashAlgorithm = (typeof HASH_ALGORITHMS)[number];

export const HASH_BITS: Record<HashAlgorithm, number> = {
  MD5: 128,
  "SHA-1": 160,
  "SHA-256": 256,
  "SHA-384": 384,
  "SHA-512": 512,
};

/** MD5 and SHA-1 have known collisions: fine for checksums, not for security. */
export const LEGACY_HASHES: readonly HashAlgorithm[] = ["MD5", "SHA-1"];

export function isHashAlgorithm(value: string): value is HashAlgorithm {
  return (HASH_ALGORITHMS as readonly string[]).includes(value);
}

/* ------------------------------------------------------------------ MD5 */

const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4,
  11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);

/** Incremental MD5 (RFC 1321): call update() with chunks, then digest() once. */
export class Md5 {
  private state = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
  private buffer = new Uint8Array(64);
  private buffered = 0;
  private length = 0;
  private words = new Int32Array(16);

  update(bytes: Uint8Array): this {
    let i = 0;
    this.length += bytes.length;
    if (this.buffered > 0) {
      const take = Math.min(64 - this.buffered, bytes.length);
      this.buffer.set(bytes.subarray(0, take), this.buffered);
      this.buffered += take;
      i = take;
      if (this.buffered < 64) return this;
      this.block(this.buffer, 0);
      this.buffered = 0;
    }
    for (; i + 64 <= bytes.length; i += 64) this.block(bytes, i);
    if (i < bytes.length) {
      this.buffer.set(bytes.subarray(i), 0);
      this.buffered = bytes.length - i;
    }
    return this;
  }

  digest(): Uint8Array {
    const bits = this.length * 8;
    const pad = new Uint8Array((this.buffered < 56 ? 56 : 120) - this.buffered + 8);
    pad[0] = 0x80;
    const n = pad.length;
    // Length in bits, little-endian 64-bit (split so it stays exact past 2^32).
    const lo = bits >>> 0;
    const hi = Math.floor(bits / 2 ** 32) >>> 0;
    for (let b = 0; b < 4; b++) {
      pad[n - 8 + b] = (lo >>> (8 * b)) & 0xff;
      pad[n - 4 + b] = (hi >>> (8 * b)) & 0xff;
    }
    const length = this.length;
    this.update(pad);
    this.length = length;
    const out = new Uint8Array(16);
    this.state.forEach((v, w) => {
      for (let b = 0; b < 4; b++) out[w * 4 + b] = (v >>> (8 * b)) & 0xff;
    });
    return out;
  }

  private block(src: Uint8Array, off: number) {
    const w = this.words;
    for (let j = 0; j < 16; j++) {
      const p = off + j * 4;
      w[j] = src[p] | (src[p + 1] << 8) | (src[p + 2] << 16) | (src[p + 3] << 24);
    }
    let [a, b, c, d] = this.state;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      const tmp = d;
      d = c;
      c = b;
      const x = (a + f + K[i] + w[g]) | 0;
      b = (b + ((x << S[i]) | (x >>> (32 - S[i])))) | 0;
      a = tmp;
    }
    this.state[0] = (this.state[0] + a) | 0;
    this.state[1] = (this.state[1] + b) | 0;
    this.state[2] = (this.state[2] + c) | 0;
    this.state[3] = (this.state[3] + d) | 0;
  }
}

export function md5(bytes: Uint8Array): Uint8Array {
  return new Md5().update(bytes).digest();
}

/* --------------------------------------------------------------- digests */

const utf8 = (text: string) => new TextEncoder().encode(text);

/** Raw digest of bytes. */
export async function digestBytes(bytes: Uint8Array, algorithm: HashAlgorithm): Promise<Uint8Array> {
  if (algorithm === "MD5") return md5(bytes);
  return new Uint8Array(await crypto.subtle.digest(algorithm, bytes as BufferSource));
}

function hmacMd5(key: Uint8Array, message: Uint8Array): Uint8Array {
  let k = key.length > 64 ? md5(key) : key;
  const padded = new Uint8Array(64);
  padded.set(k);
  k = padded;
  const inner = new Uint8Array(64);
  const outer = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    inner[i] = k[i] ^ 0x36;
    outer[i] = k[i] ^ 0x5c;
  }
  const innerHash = new Md5().update(inner).update(message).digest();
  return new Md5().update(outer).update(innerHash).digest();
}

/** HMAC of the message with the key (RFC 2104). */
export async function hmacBytes(key: Uint8Array, message: Uint8Array, algorithm: HashAlgorithm): Promise<Uint8Array> {
  if (algorithm === "MD5") return hmacMd5(key, message);
  // WebCrypto refuses an empty HMAC key, but RFC 2104 allows it: a zero-length
  // key is padded with zeros, which is exactly what a single 0x00 byte becomes.
  const raw = key.length === 0 ? new Uint8Array(1) : key;
  const cryptoKey = await crypto.subtle.importKey("raw", raw as BufferSource, { name: "HMAC", hash: algorithm }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, message as BufferSource));
}

/** Lowercase hex digest of the UTF-8 encoded input. */
export async function hashText(text: string, algorithm: HashAlgorithm): Promise<string> {
  return toHex(await digestBytes(utf8(text), algorithm));
}

export async function hmacText(key: string, text: string, algorithm: HashAlgorithm): Promise<string> {
  return toHex(await hmacBytes(utf8(key), utf8(text), algorithm));
}

/* ---------------------------------------------------------------- output */

export type DigestFormat = "hex" | "HEX" | "base64";

export function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

export function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function formatDigest(bytes: Uint8Array, format: DigestFormat): string {
  if (format === "base64") return toBase64(bytes);
  const hex = toHex(bytes);
  return format === "HEX" ? hex.toUpperCase() : hex;
}

/** Turns a pasted digest (hex in any case, with or without spaces or colons, or Base64) into bytes. */
export function parseDigest(text: string): Uint8Array | null {
  const t = text.trim();
  if (t === "") return null;
  const hex = t.replace(/[\s:-]/g, "");
  if (/^[0-9a-fA-F]+$/.test(hex) && hex.length % 2 === 0 && hex.length >= 32) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  const b64 = t.replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
    try {
      const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
      // Shorter than an MD5 digest: not a digest of any algorithm here.
      return bin.length < 16 ? null : Uint8Array.from(bin, (c) => c.charCodeAt(0));
    } catch {
      return null;
    }
  }
  return null;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Which of the computed digests (if any) equals the pasted one. */
export function findMatchingDigest(
  pasted: string,
  digests: Partial<Record<HashAlgorithm, Uint8Array>>,
): { status: "empty" | "invalid" | "match" | "nomatch"; algorithm?: HashAlgorithm; expectedBits?: number } {
  if (pasted.trim() === "") return { status: "empty" };
  const bytes = parseDigest(pasted);
  if (!bytes) return { status: "invalid" };
  for (const a of HASH_ALGORITHMS) {
    const d = digests[a];
    if (d && sameBytes(d, bytes)) return { status: "match", algorithm: a };
  }
  return { status: "nomatch", expectedBits: bytes.length * 8 };
}

/** Name of the algorithm whose digest size matches, for "this looks like a SHA-256" hints. */
export function algorithmForBits(bits: number): HashAlgorithm | undefined {
  return HASH_ALGORITHMS.find((a) => HASH_BITS[a] === bits);
}

/* ----------------------------------------------------------------- files */

/** Largest file hashed in the tab: SHA in WebCrypto needs the whole file in memory. */
export const MAX_HASH_FILE_BYTES = 1024 * 1024 * 1024;

/**
 * Reads a file in chunks (MD5 runs on each chunk as it arrives) and then
 * computes every SHA digest, or the HMACs when a key is given.
 */
export async function hashFile(
  file: Blob,
  key: string | null,
  onProgress: (fraction: number) => void,
  chunkSize = 8 * 1024 * 1024,
): Promise<Record<HashAlgorithm, Uint8Array>> {
  const all = new Uint8Array(file.size);
  const md5State = key === null ? new Md5() : null;
  for (let off = 0; off < file.size; off += chunkSize) {
    const chunk = new Uint8Array(await file.slice(off, off + chunkSize).arrayBuffer());
    all.set(chunk, off);
    md5State?.update(chunk);
    onProgress(Math.min(1, (off + chunk.length) / Math.max(1, file.size)) * 0.8);
  }
  const out = {} as Record<HashAlgorithm, Uint8Array>;
  const keyBytes = key === null ? null : utf8(key);
  for (const a of HASH_ALGORITHMS) {
    if (a === "MD5" && md5State) out[a] = md5State.digest();
    else out[a] = keyBytes ? await hmacBytes(keyBytes, all, a) : await digestBytes(all, a);
  }
  onProgress(1);
  return out;
}

/** Every digest (or HMAC) of a text. */
export async function hashAllText(text: string, key: string | null): Promise<Record<HashAlgorithm, Uint8Array>> {
  const bytes = utf8(text);
  const keyBytes = key === null ? null : utf8(key);
  const out = {} as Record<HashAlgorithm, Uint8Array>;
  for (const a of HASH_ALGORITHMS) out[a] = keyBytes ? await hmacBytes(keyBytes, bytes, a) : await digestBytes(bytes, a);
  return out;
}
