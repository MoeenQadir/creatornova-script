/**
 * Password strength analysis — entropy over the actually-used charset,
 * pattern detection, per-requirement checklist, crack-time scenarios and a
 * local generator. Pure functions (generation uses Web Crypto). Tested.
 */

const COMMON_PASSWORDS = new Set([
  "password", "123456", "12345678", "qwerty", "abc123", "111111", "123123",
  "admin", "letmein", "welcome", "monkey", "dragon", "sunshine", "princess",
  "football", "iloveyou", "password1", "qwerty123", "123456789", "000000",
]);

export interface StrengthAnalysis {
  length: number;
  poolSize: number;
  entropyBits: number;
  label: "Very weak" | "Weak" | "Fair" | "Strong" | "Very strong";
  warnings: string[];
  /** Estimated offline crack time at 1e10 guesses/second. */
  crackTime: string;
}

function charsetSize(pw: string): number {
  let size = 0;
  if (/[a-z]/.test(pw)) size += 26;
  if (/[A-Z]/.test(pw)) size += 26;
  if (/[0-9]/.test(pw)) size += 10;
  if (/[^a-zA-Z0-9]/.test(pw)) size += 33;
  return size;
}

export function humanizeSeconds(seconds: number): string {
  if (!Number.isFinite(seconds)) return "effectively forever";
  if (seconds < 1) return "instantly";
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`;
  if (seconds < 86400 * 365) return `${Math.round(seconds / 86400)} days`;
  const years = seconds / (86400 * 365.2425);
  if (years < 1e3) return `${Math.round(years)} years`;
  if (years < 1e6) return `${(years / 1e3).toFixed(1)} thousand years`;
  if (years < 1e9) return `${(years / 1e6).toFixed(1)} million years`;
  if (years < 1e12) return `${(years / 1e9).toFixed(1)} billion years`;
  return "longer than the age of the universe";
}

/** Maps p@ssw0rd-style substitutions back to letters before dictionary checks. */
export function leetNormalize(pw: string): string {
  return pw
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/[3]/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/[0]/g, "o")
    .replace(/[$5]/g, "s")
    .replace(/[7]/g, "t")
    .replace(/[8]/g, "b")
    .replace(/[9]/g, "g");
}

/** Dictionary key: decoration stripped, leetspeak undone. */
export function dictKey(pw: string): string {
  const core = pw.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
  return leetNormalize(core).replace(/[^a-z0-9]/g, "");
}

export interface PatternHit {
  id: string;
  label: string;
  detail: string;
}

const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"];

/** Recognises the shapes attackers try first. Each hit is a real weakness. */
export function detectPatterns(pw: string): PatternHit[] {
  const hits: PatternHit[] = [];
  const lower = pw.toLowerCase();
  const leet = leetNormalize(pw);

  if (COMMON_PASSWORDS.has(lower) || COMMON_PASSWORDS.has(leet) || COMMON_PASSWORDS.has(dictKey(pw))) {
    hits.push({
      id: "common",
      label: "Common password",
      detail: "Appears near the top of every leaked-password list — cracked instantly.",
    });
  }

  if (/(.)\1{2,}/.test(pw)) {
    hits.push({ id: "repeat", label: "Repeated characters", detail: "Three or more identical characters in a row (aaa, 111)." });
  }

  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf)/i.test(pw)) {
    hits.push({ id: "sequence", label: "Sequence", detail: "Contains an alphabet, number or keyboard run (1234, abcd, qwer)." });
  }

  const keyboardRun = KEYBOARD_ROWS.some((row) => {
    for (let i = 0; i + 3 <= row.length; i++) {
      const run = row.slice(i, i + 3);
      if (lower.includes(run) || lower.includes([...run].reverse().join(""))) return true;
    }
    return false;
  });
  if (keyboardRun && !hits.some((h) => h.id === "sequence")) {
    hits.push({ id: "keyboard", label: "Keyboard walk", detail: "Follows adjacent keys on a QWERTY keyboard." });
  }

  if (/(19|20)\d{2}/.test(pw)) {
    hits.push({ id: "year", label: "Year", detail: "A four-digit year is one of the first things a cracker appends." });
  }

  if (leet !== lower && /[@4$53!01]/.test(pw)) {
    hits.push({
      id: "leet",
      label: "Letter substitution",
      detail: "p@ssw0rd-style swaps are handled by every cracking tool, so they add almost nothing.",
    });
  }

  if (/^[a-z]+$/i.test(pw)) {
    hits.push({ id: "letters", label: "Letters only", detail: "No digits or symbols — the smallest useful keyspace." });
  } else if (/^\d+$/.test(pw)) {
    hits.push({ id: "digits", label: "Digits only", detail: "Only ten possible characters per position." });
  }

  if (/(.)\1*$/.test(pw) && /[0-9]{2,}$/.test(pw)) {
    hits.push({ id: "trailing", label: "Trailing digits", detail: "A short number tacked on the end is a standard mask attack." });
  }

  return hits;
}

export function analyzePassword(pw: string): StrengthAnalysis {
  const poolSize = charsetSize(pw);
  const entropyBits = poolSize > 0 ? pw.length * Math.log2(poolSize) : 0;

  const warnings: string[] = [];

  if (COMMON_PASSWORDS.has(pw.toLowerCase()) || COMMON_PASSWORDS.has(leetNormalize(pw)) || COMMON_PASSWORDS.has(dictKey(pw))) {
    warnings.push("This is one of the most commonly used passwords — treat it as cracked.");
  }
  if (/(.)\1{2,}/.test(pw)) {
    warnings.push("Contains a run of the same character (e.g. aaa, 111).");
  }
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf)/i.test(pw)) {
    warnings.push("Contains a keyboard or number sequence.");
  }
  if (/^\d+$/.test(pw)) {
    warnings.push("Digits only — a very small keyspace.");
  }
  if (pw.length < 12) {
    warnings.push("Shorter than 12 characters — length matters most.");
  }

  let label: StrengthAnalysis["label"];
  if (entropyBits < 36) label = "Very weak";
  else if (entropyBits < 60) label = "Weak";
  else if (entropyBits < 80) label = "Fair";
  else if (entropyBits < 100) label = "Strong";
  else label = "Very strong";

  // A known-list password is cracked regardless of its nominal entropy.
  if (COMMON_PASSWORDS.has(pw.toLowerCase()) || COMMON_PASSWORDS.has(leetNormalize(pw)) || COMMON_PASSWORDS.has(dictKey(pw))) label = "Very weak";

  // Offline attack: 10^10 guesses/s, average case = 2^(bits-1) guesses.
  const seconds = Math.pow(2, entropyBits - 1) / 1e10;

  return {
    length: pw.length,
    poolSize,
    entropyBits,
    label,
    warnings,
    crackTime: entropyBits > 0 ? humanizeSeconds(seconds) : "instantly",
  };
}

/* ------------------------------------------------------------ attack models */

export interface CrackScenario {
  id: string;
  label: string;
  rate: number;
  rateLabel: string;
  assumption: string;
  time: string;
}

/** How long the same password survives under five realistic attackers. */
export function crackTimeScenarios(entropyBits: number): CrackScenario[] {
  const guesses = entropyBits > 0 ? Math.pow(2, entropyBits - 1) : 0;
  const models = [
    {
      id: "throttled",
      label: "Online, rate-limited",
      rate: 100 / 3600,
      rateLabel: "100 tries / hour",
      assumption: "A login form with lockouts and throttling.",
    },
    {
      id: "unthrottled",
      label: "Online, unthrottled",
      rate: 10,
      rateLabel: "10 tries / second",
      assumption: "An API with no lockout that you can hammer.",
    },
    {
      id: "bcrypt",
      label: "Offline, slow hash",
      rate: 1e4,
      rateLabel: "10,000 / second",
      assumption: "Stolen database hashed with bcrypt/Argon2 at sane cost.",
    },
    {
      id: "fast",
      label: "Offline, fast hash",
      rate: 1e10,
      rateLabel: "10 billion / second",
      assumption: "Stolen database hashed with unsalted MD5/SHA-1.",
    },
    {
      id: "cluster",
      label: "Offline, GPU cluster",
      rate: 1e12,
      rateLabel: "1 trillion / second",
      assumption: "Purpose-built rigs attacking a fast hash.",
    },
  ];
  return models.map((m) => ({
    id: m.id,
    label: m.label,
    rate: m.rate,
    rateLabel: m.rateLabel,
    assumption: m.assumption,
    time: guesses === 0 ? "instantly" : humanizeSeconds(guesses / m.rate),
  }));
}

/* -------------------------------------------------------------- checklist */

export interface Requirement {
  id: string;
  label: string;
  met: boolean;
  hint: string;
}

/** Practical requirement list (NIST-flavoured: length first, no forced symbols). */
export function passwordChecklist(pw: string): Requirement[] {
  const patterns = detectPatterns(pw);
  const hasPattern = (id: string) => patterns.some((p) => p.id === id);
  return [
    { id: "len12", label: "At least 12 characters", met: pw.length >= 12, hint: "Length is the single biggest factor." },
    { id: "len16", label: "16 characters or more", met: pw.length >= 16, hint: "This is where 'Very strong' begins." },
    { id: "lower", label: "Lowercase letter", met: /[a-z]/.test(pw), hint: "Adds 26 characters to the pool." },
    { id: "upper", label: "Uppercase letter", met: /[A-Z]/.test(pw), hint: "Adds another 26." },
    { id: "digit", label: "Number", met: /[0-9]/.test(pw), hint: "Adds 10." },
    { id: "symbol", label: "Symbol", met: /[^a-zA-Z0-9]/.test(pw), hint: "Adds about 33." },
    { id: "no-common", label: "Not a known password", met: pw !== "" && !hasPattern("common"), hint: "Leaked lists are tried first." },
    { id: "no-sequence", label: "No runs or sequences", met: pw !== "" && !hasPattern("sequence") && !hasPattern("repeat"), hint: "1234, abcd and aaa are mask-attack patterns." },
    { id: "no-substitution", label: "No leetspeak swaps", met: pw !== "" && !hasPattern("leet"), hint: "p@ssw0rd is not stronger than password." },
    { id: "no-year", label: "No year in the password", met: pw !== "" && !hasPattern("year"), hint: "Years are appended by default wordlists." },
  ];
}

/* -------------------------------------------------------------- generation */

const LOWER = "abcdefghijkmnopqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%^&*-_=+?";
const AMBIGUOUS = /[Il1O0o]/g;

function randomInt(max: number): number {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
}

function pick(alphabet: string): string {
  return alphabet[randomInt(alphabet.length)];
}

function shuffle(chars: string[]): string[] {
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars;
}

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  avoidAmbiguous: boolean;
}

/** Generates a password that is guaranteed to use every selected class. */
export function generatePassword(opts: PasswordOptions): string {
  const length = Math.max(4, Math.min(128, Math.floor(opts.length)));
  const classes: string[] = [];
  if (opts.lower) classes.push(LOWER);
  if (opts.upper) classes.push(UPPER);
  if (opts.digits) classes.push(DIGITS);
  if (opts.symbols) classes.push(SYMBOLS);
  if (classes.length === 0) classes.push(LOWER);

  const alphabet = classes.join("");
  const chars: string[] = classes.map((c) => pick(c));
  while (chars.length < length) chars.push(pick(alphabet));
  let out = shuffle(chars).join("");
  if (opts.avoidAmbiguous) {
    // Replace rather than delete so the requested length is preserved.
    out = out.replace(AMBIGUOUS, () => pick(alphabet.replace(AMBIGUOUS, "")));
  }
  return out;
}

const WORDS = [
  "amber","anchor","apple","arrow","atlas","autumn","bamboo","beacon","berry","bison",
  "blade","bloom","bolt","breeze","bridge","bronze","cabin","cactus","camera","candle",
  "canyon","carbon","carpet","castle","cedar","cello","chalk","cherry","cinder","circle",
  "cliff","clover","cobalt","comet","copper","coral","cotton","crane","crater","crystal",
  "dawn","delta","denim","desert","diamond","dolphin","dragon","drift","eagle","ember",
  "emerald","engine","falcon","feather","fern","fiber","fjord","flame","flint","forest",
  "fossil","fox","frost","galaxy","garden","garnet","ginger","glacier","globe","granite",
  "grape","grove","harbor","hazel","heron","hickory","hollow","honey","hornet","hunter",
  "indigo","ivory","jade","jasper","jungle","kettle","keystone","kingfisher","lantern","larch",
  "lava","lemon","lilac","linen","lizard","lobster","lotus","lunar","lynx","magnet",
  "mango","maple","marble","meadow","melon","meteor","mint","mirror","monsoon","moss",
  "mountain","nectar","nickel","night","north","nutmeg","oak","oasis","ocean","olive",
  "onyx","opal","orbit","orchid","otter","panda","paper","pearl","pebble","pepper",
  "petal","pine","planet","plasma","plum","polar","pond","poppy","prairie","prism",
  "pumpkin","quartz","quill","rabbit","raven","reef","ridge","river","robin","rocket",
  "rosette","ruby","saddle","saffron","sage","salmon","sand","sapphire","scarlet","shadow",
  "shell","silver","slate","snow","solar","sparrow","spruce","star","stone","storm",
  "summit","sunset","surf","swan","tango","teak","thistle","thunder","tiger","timber",
  "topaz","tower","trail","tulip","tundra","turquoise","valley","velvet","violet","walnut",
  "water","willow","wind","winter","wolf","wood","yarrow","zephyr","zinc","zinnia",
];

export const PASSPHRASE_WORDS = WORDS;

export interface PassphraseOptions {
  words: number;
  separator: string;
  capitalize: boolean;
  addNumber: boolean;
}

/** Diceware-style passphrase. Entropy is words × log2(list length). */
export function generatePassphrase(opts: PassphraseOptions): string {
  const count = Math.max(3, Math.min(12, Math.floor(opts.words)));
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const w = WORDS[randomInt(WORDS.length)];
    parts.push(opts.capitalize ? w[0].toUpperCase() + w.slice(1) : w);
  }
  if (opts.addNumber) parts.push(String(randomInt(90) + 10));
  return parts.join(opts.separator);
}

/** Entropy of a generated passphrase, before and after optional additions. */
export function passphraseBits(words: number, addNumber: boolean): number {
  return words * Math.log2(WORDS.length) + (addNumber ? Math.log2(90) : 0);
}
