/**
 * Text <-> binary / hex / octal / decimal via UTF-8 bytes.
 */

export type ByteBase = "binary" | "hex" | "octal" | "decimal";

const CONFIG: Record<ByteBase, { radix: number; width: number; label: string }> = {
  binary: { radix: 2, width: 8, label: "binary" },
  hex: { radix: 16, width: 2, label: "hexadecimal" },
  octal: { radix: 8, width: 3, label: "octal" },
  decimal: { radix: 10, width: 0, label: "decimal" },
};

export function textToBytesString(text: string, base: ByteBase, separator = " "): string {
  const { radix, width } = CONFIG[base];
  const bytes = new TextEncoder().encode(text);
  return Array.from(bytes, (b) => {
    const s = b.toString(radix);
    return width ? s.padStart(width, "0") : s;
  }).join(separator);
}

function validDigits(base: ByteBase): RegExp {
  switch (base) {
    case "binary":
      return /^[01]+$/;
    case "octal":
      return /^[0-7]+$/;
    case "decimal":
      return /^\d+$/;
    default:
      return /^[0-9a-f]+$/i;
  }
}

/**
 * Reads bytes from "01001000 01101001", "48 69", "0x48,0x69" and so on.
 * For binary and hex, a run of digits without separators is cut into
 * 8-bit / 2-digit groups.
 */
export function bytesStringToText(input: string, base: ByteBase): string {
  const cfg = CONFIG[base];
  let cleaned = input.trim();
  if (cleaned === "") return "";
  if (base === "hex") cleaned = cleaned.replace(/0x/gi, " ");
  if (base === "binary") cleaned = cleaned.replace(/0b/gi, " ");
  let tokens = cleaned.split(/[\s,;:|-]+/).filter(Boolean);

  if (tokens.length === 1 && (base === "binary" || base === "hex")) {
    const run = tokens[0];
    if (run.length % cfg.width !== 0) {
      throw new Error(
        `A run of ${cfg.label} digits must be a multiple of ${cfg.width} characters long (got ${run.length}). Add spaces between bytes or fix the length.`,
      );
    }
    tokens = run.match(new RegExp(`.{${cfg.width}}`, "g")) ?? [];
  }

  const re = validDigits(base);
  const bytes = new Uint8Array(tokens.length);
  tokens.forEach((token, i) => {
    if (!re.test(token)) throw new Error(`"${token}" is not valid ${cfg.label}.`);
    const v = parseInt(token, cfg.radix);
    if (v > 255) throw new Error(`"${token}" is larger than one byte (255).`);
    bytes[i] = v;
  });
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("These bytes are not valid UTF-8 text.");
  }
}
