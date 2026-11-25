import { describe, expect, it } from "vitest";
import {
  algorithmForBits,
  findMatchingDigest,
  formatDigest,
  hashAllText,
  hashFile,
  hashText,
  hmacText,
  Md5,
  md5,
  parseDigest,
  toHex,
} from "@/lib/tools/hash.logic";

const FOX = "The quick brown fox jumps over the lazy dog";
const enc = (s: string) => new TextEncoder().encode(s);

describe("MD5", () => {
  it("matches the RFC 1321 test vectors", () => {
    expect(toHex(md5(enc("")))).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(toHex(md5(enc("abc")))).toBe("900150983cd24fb0d6963f7d28e17f72");
    expect(toHex(md5(enc(FOX)))).toBe("9e107d9d372bb6826bd81d3542a419d6");
    expect(toHex(md5(enc("12345678901234567890123456789012345678901234567890123456789012345678901234567890")))).toBe(
      "57edf4a22be3c955ac49da2e2107b67a",
    );
  });

  it("gives the same digest when fed in uneven chunks", () => {
    const data = new Uint8Array(1000).map((_, i) => (i * 37) % 256);
    const whole = toHex(md5(data));
    const m = new Md5();
    for (const [a, b] of [[0, 3], [3, 70], [70, 64 + 70], [134, 999], [999, 1000]]) m.update(data.subarray(a, b));
    expect(toHex(m.digest())).toBe(whole);
    // 55, 56 and 64 bytes hit the padding edge cases.
    for (const n of [55, 56, 63, 64, 65]) expect(toHex(md5(new Uint8Array(n)))).toHaveLength(32);
    expect(toHex(md5(new Uint8Array(56)))).toBe("e3c4dd21a9171fd39d208efa09bf7883");
  });

  it("hashText supports MD5 next to SHA", async () => {
    expect(await hashText("hello", "MD5")).toBe("5d41402abc4b2a76b9719d911017c592");
  });
});

describe("HMAC", () => {
  it("matches the published HMAC vectors", async () => {
    expect(await hmacText("key", FOX, "MD5")).toBe("80070713463e7749b90c2dc24911e275");
    expect(await hmacText("key", FOX, "SHA-1")).toBe("de7c9b85b8b78aa6bc8a7a36f70a90701c9db4d9");
    expect(await hmacText("key", FOX, "SHA-256")).toBe("f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8");
  });

  it("hashes long keys first, as RFC 2104 says", async () => {
    const longKey = "k".repeat(100);
    expect(await hmacText(longKey, "msg", "MD5")).toHaveLength(32);
    expect(await hmacText(longKey, "msg", "SHA-512")).toHaveLength(128);
  });
});

describe("digest formats and matching", () => {
  it("formats as hex, HEX and Base64", () => {
    const bytes = md5(enc("hello"));
    expect(formatDigest(bytes, "hex")).toBe("5d41402abc4b2a76b9719d911017c592");
    expect(formatDigest(bytes, "HEX")).toBe("5D41402ABC4B2A76B9719D911017C592");
    expect(formatDigest(bytes, "base64")).toBe("XUFAKrxLKna5cZ2REBfFkg==");
  });

  it("parses pasted digests in hex, spaced hex and Base64", () => {
    expect(toHex(parseDigest("5D41 402A BC4B 2A76 B971 9D91 1017 C592")!)).toBe("5d41402abc4b2a76b9719d911017c592");
    expect(toHex(parseDigest("XUFAKrxLKna5cZ2REBfFkg==")!)).toBe("5d41402abc4b2a76b9719d911017c592");
    expect(parseDigest("not a digest!")).toBeNull();
    expect(parseDigest("   ")).toBeNull();
  });

  it("finds which algorithm a pasted digest belongs to", async () => {
    const all = await hashAllText("hello", null);
    expect(findMatchingDigest("2CF24DBA5FB0A30E26E83B2AC5B9E29E1B161E5C1FA7425E73043362938B9824", all)).toEqual({
      status: "match",
      algorithm: "SHA-256",
    });
    expect(findMatchingDigest("5d41402abc4b2a76b9719d911017c593", all)).toEqual({ status: "nomatch", expectedBits: 128 });
    expect(findMatchingDigest("zzz", all).status).toBe("invalid");
    expect(findMatchingDigest("", all).status).toBe("empty");
    expect(algorithmForBits(256)).toBe("SHA-256");
  });
});

describe("file hashing", () => {
  it("hashes a blob in chunks to the same digests as the text", async () => {
    const text = FOX.repeat(50);
    const steps: number[] = [];
    const fromFile = await hashFile(new Blob([text]), null, (f) => steps.push(f), 100);
    const fromText = await hashAllText(text, null);
    for (const a of ["MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const) expect(toHex(fromFile[a])).toBe(toHex(fromText[a]));
    expect(steps.length).toBeGreaterThan(5);
    expect(steps[steps.length - 1]).toBe(1);
  });

  it("computes HMACs of a file when a key is given", async () => {
    const out = await hashFile(new Blob([FOX]), "key", () => {}, 7);
    expect(toHex(out.MD5)).toBe("80070713463e7749b90c2dc24911e275");
    expect(toHex(out["SHA-256"])).toBe("f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8");
  });
});
