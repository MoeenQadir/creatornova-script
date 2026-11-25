/**
 * Barcode format metadata — what each symbology accepts, what it is used
 * for, and a validator that explains the rule instead of just failing.
 * Rendering itself is JsBarcode in the browser.
 */

export type BarcodeFormat =
  | "CODE128"
  | "CODE128A"
  | "CODE128B"
  | "CODE128C"
  | "EAN13"
  | "EAN8"
  | "EAN5"
  | "EAN2"
  | "UPC"
  | "UPCE"
  | "CODE39"
  | "ITF14"
  | "ITF"
  | "MSI"
  | "pharmacode"
  | "codabar";

export interface BarcodeInfo {
  id: BarcodeFormat;
  label: string;
  group: "Retail" | "Logistics" | "General";
  accepts: string;
  example: string;
  note: string;
  validate: (value: string) => string | null;
}

const digitsOnly = (v: string, min: number, max: number, name: string): string | null => {
  if (!/^\d+$/.test(v)) return `${name} accepts digits only — remove any letters, spaces or symbols.`;
  if (v.length < min || v.length > max) {
    return min === max
      ? `${name} needs exactly ${min} digits — you entered ${v.length}.`
      : `${name} needs ${min}–${max} digits — you entered ${v.length}.`;
  }
  return null;
};

export const BARCODE_FORMATS: BarcodeInfo[] = [
  {
    id: "CODE128",
    label: "Code 128 (auto)",
    group: "General",
    accepts: "Any ASCII text, 1–80 characters",
    example: "ACME-2026",
    note: "The most compact general-purpose barcode. Auto-selects the A/B/C sub-code.",
    validate: (v) => {
      if (v.length === 0) return "Enter a value to encode.";
      if (v.length > 80) return "Code 128 is capped at 80 characters here so the bars stay printable.";
      // eslint-disable-next-line no-control-regex
      if (/[^\x20-\x7e]/.test(v)) return "Code 128 supports printable ASCII only — no accents or emoji.";
      return null;
    },
  },
  {
    id: "CODE39",
    label: "Code 39",
    group: "Logistics",
    accepts: "Digits, A–Z, space and - . $ / + %",
    example: "ASSET-0042",
    note: "Older industrial symbology. Uppercase only; lowercase input is converted.",
    validate: (v) => {
      if (v.length === 0) return "Enter a value to encode.";
      if (!/^[0-9A-Z\-. $/+%]+$/.test(v.toUpperCase())) {
        return "Code 39 accepts 0–9, A–Z, space and - . $ / + % only.";
      }
      return null;
    },
  },
  {
    id: "EAN13",
    label: "EAN-13",
    group: "Retail",
    accepts: "12 digits (check digit added) or 13 with a valid check digit",
    example: "5901234123457",
    note: "The standard retail barcode outside North America. JsBarcode computes the check digit.",
    validate: (v) => digitsOnly(v, 12, 13, "EAN-13"),
  },
  {
    id: "EAN8",
    label: "EAN-8",
    group: "Retail",
    accepts: "7 digits (check digit added) or 8 with a valid check digit",
    example: "96385074",
    note: "For small retail packages where an EAN-13 will not fit.",
    validate: (v) => digitsOnly(v, 7, 8, "EAN-8"),
  },
  {
    id: "EAN5",
    label: "EAN-5 (supplement)",
    group: "Retail",
    accepts: "Exactly 5 digits",
    example: "52495",
    note: "Add-on barcode used for periodicals and book prices.",
    validate: (v) => digitsOnly(v, 5, 5, "EAN-5"),
  },
  {
    id: "EAN2",
    label: "EAN-2 (supplement)",
    group: "Retail",
    accepts: "Exactly 2 digits",
    example: "12",
    note: "Two-digit add-on, usually an issue number on a magazine.",
    validate: (v) => digitsOnly(v, 2, 2, "EAN-2"),
  },
  {
    id: "UPC",
    label: "UPC-A",
    group: "Retail",
    accepts: "11 digits (check digit added) or 12 with a valid check digit",
    example: "036000291452",
    note: "The North American retail standard. 12 digits total.",
    validate: (v) => digitsOnly(v, 11, 12, "UPC-A"),
  },
  {
    id: "UPCE",
    label: "UPC-E",
    group: "Retail",
    accepts: "6–7 digits (compressed form of UPC-A)",
    example: "0123456",
    note: "Compact UPC for very small packages.",
    validate: (v) => digitsOnly(v, 6, 7, "UPC-E"),
  },
  {
    id: "ITF14",
    label: "ITF-14",
    group: "Logistics",
    accepts: "13 digits (check digit added) or 14 with a valid check digit",
    example: "10012345000017",
    note: "Shipping cartons: an even-length Interleaved 2 of 5 with a 14-digit GTIN.",
    validate: (v) => digitsOnly(v, 13, 14, "ITF-14"),
  },
  {
    id: "ITF",
    label: "ITF (Interleaved 2 of 5)",
    group: "Logistics",
    accepts: "Even number of digits",
    example: "123456",
    note: "Older carton code. The digit count must be even.",
    validate: (v) => {
      const base = digitsOnly(v, 2, 80, "ITF");
      if (base) return base;
      if (v.length % 2 !== 0) return `ITF encodes digit pairs, so the length must be even — you entered ${v.length}.`;
      return null;
    },
  },
  {
    id: "MSI",
    label: "MSI",
    group: "Logistics",
    accepts: "Digits only",
    example: "1234567890",
    note: "Used on supermarket shelves and inventory labels.",
    validate: (v) => digitsOnly(v, 1, 40, "MSI"),
  },
  {
    id: "pharmacode",
    label: "Pharmacode",
    group: "Logistics",
    accepts: "An integer from 3 to 131070",
    example: "1234",
    note: "Italian pharmaceutical packaging code — numbers only, in a fixed range.",
    validate: (v) => {
      if (!/^\d+$/.test(v)) return "Pharmacode accepts digits only.";
      const n = Number(v);
      if (n < 3 || n > 131070) return "Pharmacode must be between 3 and 131070.";
      return null;
    },
  },
  {
    id: "codabar",
    label: "Codabar",
    group: "Logistics",
    accepts: "Digits and - $ : / . +",
    example: "A123456A",
    note: "Legacy library and blood-bank barcode; needs A–D start/stop guards.",
    validate: (v) => {
      if (v.length === 0) return "Enter a value to encode.";
      if (!/^[0-9\-$:/.+ABCD]+$/i.test(v)) return "Codabar accepts digits, - $ : / . + and the guards A–D.";
      return null;
    },
  },
];

export const BARCODE_GROUPS = ["Retail", "Logistics", "General"] as const;

export function barcodeInfo(format: string): BarcodeInfo {
  return BARCODE_FORMATS.find((f) => f.id === format) ?? BARCODE_FORMATS[0];
}

/** Splits a textarea into one trimmed value per line, dropping blanks. */
export function parseBatchValues(text: string, limit = 200): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== "")
    .slice(0, limit);
}

/** Safe-ish file name fragment for batch downloads. */
export function batchFileBase(value: string, index: number): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${String(index + 1).padStart(3, "0")}-${slug || "barcode"}`;
}
