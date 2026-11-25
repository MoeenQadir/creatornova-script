import { describe, expect, it } from "vitest";
import { buildCharset, crackTimeLabel, estimateEntropyBits, generatePassphrase, generatePassword, PASSPHRASE_WORDS, passphraseEntropyBits, SIMILAR_CHARS } from "@/lib/tools/password.logic";

const base = { length: 12, lower: true, upper: true, digits: true, symbols: true };

describe("password generator options", () => {
  it("puts at least one of each chosen type in every password", () => {
    for (let i = 0; i < 300; i++) {
      const pw = generatePassword({ ...base, length: 6, requireEach: true });
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[0-9]/);
      expect(pw).toMatch(/[^A-Za-z0-9]/);
    }
  });

  it("still finishes with a random source that never changes", () => {
    const pw = generatePassword({ ...base, length: 8, requireEach: true }, () => 0);
    expect(pw).toHaveLength(8);
    expect(pw).toMatch(/[A-Z]/);
    expect(pw).toMatch(/[0-9]/);
  });

  it("leaves out look-alike characters when asked", () => {
    const pool = buildCharset({ ...base, excludeSimilar: true });
    for (const c of SIMILAR_CHARS) expect(pool).not.toContain(c);
    expect(estimateEntropyBits({ ...base, excludeSimilar: true })).toBeLessThan(estimateEntropyBits(base));
    for (let i = 0; i < 50; i++) expect(generatePassword({ ...base, length: 40, excludeSimilar: true })).not.toMatch(/[0Oo1lI|]/);
  });

  it("allows passphrases of up to 10 words", () => {
    const p = generatePassphrase({ words: 10, separator: "-", capitalize: true, includeNumber: false });
    expect(p.split("-")).toHaveLength(10);
    expect(() => generatePassphrase({ words: 11, separator: "-", capitalize: false, includeNumber: false })).toThrow();
  });

  it("describes crack time in plain words", () => {
    expect(crackTimeLabel(20)).toBe("less than a second");
    expect(crackTimeLabel(50)).toBe("16 hours");
    expect(crackTimeLabel(70)).toMatch(/thousand years|million years|years/);
    expect(crackTimeLabel(105)).toBe("longer than the age of the universe");
  });

  it("uses the 7,772-word EFF list of unique plain words", () => {
    expect(PASSPHRASE_WORDS).toHaveLength(7772);
    expect(new Set(PASSPHRASE_WORDS).size).toBe(7772);
    expect(PASSPHRASE_WORDS.every((w) => /^[a-z]{3,9}$/.test(w))).toBe(true);
    const fiveWithDigit = passphraseEntropyBits({ words: 5, separator: "-", capitalize: true, includeNumber: true });
    expect(fiveWithDigit).toBeGreaterThan(67);
    expect(fiveWithDigit).toBeLessThan(69);
  });
});
