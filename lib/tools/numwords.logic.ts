/**
 * Number to English words — international short scale (thousand, million,
 * billion, trillion), exact integers within the safe range, optional
 * decimal part read digit-by-digit after "point". Pure, tested.
 */

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight",
  "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen",
  "sixteen", "seventeen", "eighteen", "nineteen",
];

const TENS = [
  "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy",
  "eighty", "ninety",
];

const SCALES = [
  { value: 1_000_000_000_000, name: "trillion" },
  { value: 1_000_000_000, name: "billion" },
  { value: 1_000_000, name: "million" },
  { value: 1_000, name: "thousand" },
];

function chunkToWords(n: number): string {
  // 0–999 → words, no scale word.
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  if (n < 100) {
    const t = TENS[Math.floor(n / 10)];
    const rest = n % 10;
    return rest === 0 ? t : `${t}-${ONES[rest]}`;
  }
  const h = `${ONES[Math.floor(n / 100)]} hundred`;
  const rest = n % 100;
  return rest === 0 ? h : `${h} ${chunkToWords(rest)}`;
}

function integerToWords(n: number): string {
  if (n === 0) return "zero";

  const parts: string[] = [];
  for (const scale of SCALES) {
    if (n >= scale.value) {
      const count = Math.floor(n / scale.value);
      parts.push(`${chunkToWords(count)} ${scale.name}`);
      n %= scale.value;
    }
  }
  if (n > 0) parts.push(chunkToWords(n));

  return parts.join(", ");
}

export function numberToWords(input: string): string {
  const s = input.trim();
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) {
    throw new Error("Enter a valid number — digits only, optional sign and decimal point.");
  }

  const negative = s.startsWith("-");
  const unsigned = s.replace(/^[+-]/, "");
  const [intStr, fracRaw = ""] = unsigned.split(".");
  const intPart = Number(intStr || "0");
  if (!Number.isSafeInteger(intPart)) {
    throw new Error("Number is too large — stay within ±9,007,199,254,740,991.");
  }

  // Fractional digits straight from the string — no floating-point artifacts.
  const frac = fracRaw.replace(/0+$/, "");
  if (frac.length > 10) {
    throw new Error("Up to 10 decimal places are supported.");
  }

  let out = integerToWords(intPart);

  if (frac.length > 0) {
    const digits = frac.split("").map((d) => ONES[Number(d)]);
    out += ` point ${digits.join(" ")}`;
  }

  return negative ? `minus ${out}` : out;
}
