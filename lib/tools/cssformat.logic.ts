/**
 * CSS beautifier. Reads CSS (including nested rules and at-rules) and writes it
 * with one declaration per line, consistent spacing and indentation. Strings,
 * comments and url(...) contents are kept exactly as written.
 */

export interface CssFormatOptions {
  /** Spaces per level, or "tab". */
  indent: 2 | 4 | "tab";
  /** Put each selector of a comma separated list on its own line. */
  splitSelectors: boolean;
  /** Add a blank line between top-level rules. */
  blankLines: boolean;
}

export const DEFAULT_CSS_OPTIONS: CssFormatOptions = { indent: 2, splitSelectors: true, blankLines: true };

export interface CssFormatResult {
  output: string;
  warnings: string[];
}

type Token =
  | { type: "open"; text: string }
  | { type: "close" }
  | { type: "statement"; text: string }
  | { type: "comment"; text: string };

/** Splits CSS into rule openings, closings, statements and standalone comments. */
function tokenize(css: string, warnings: string[]): Token[] {
  const tokens: Token[] = [];
  let buf = "";
  let paren = 0;
  let depth = 0;
  let i = 0;
  const n = css.length;

  while (i < n) {
    const c = css[i];
    const next = css[i + 1];

    if (c === "/" && next === "*") {
      const end = css.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      const text = css.slice(i, stop);
      if (end === -1) warnings.push("A comment was never closed.");
      if (buf.trim() === "") tokens.push({ type: "comment", text });
      else buf += text;
      i = stop;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && css[j] !== c) {
        if (css[j] === "\\") j++;
        j++;
      }
      buf += css.slice(i, Math.min(j + 1, n));
      i = j + 1;
      continue;
    }
    if (c === "(") paren++;
    if (c === ")" && paren > 0) paren--;

    if (paren === 0 && c === "{") {
      tokens.push({ type: "open", text: buf.trim() });
      buf = "";
      depth++;
      i++;
      continue;
    }
    if (paren === 0 && c === "}") {
      if (buf.trim() !== "") tokens.push({ type: "statement", text: buf.trim() });
      buf = "";
      if (depth === 0) warnings.push("A closing brace has no matching opening brace.");
      else depth--;
      tokens.push({ type: "close" });
      i++;
      continue;
    }
    if (paren === 0 && c === ";") {
      if (buf.trim() !== "") tokens.push({ type: "statement", text: buf.trim() });
      buf = "";
      i++;
      continue;
    }
    buf += c;
    i++;
  }
  if (buf.trim() !== "") tokens.push({ type: "statement", text: buf.trim() });
  if (depth > 0) warnings.push(`${depth} opening brace${depth === 1 ? " is" : "s are"} never closed.`);
  return tokens;
}

/** Applies `fn` to the parts of `text` that are outside strings and url(...) so their contents stay untouched. */
function mapOutsideLiterals(text: string, fn: (part: string) => string): string {
  let out = "";
  let plain = "";
  let i = 0;
  const flush = () => {
    out += fn(plain);
    plain = "";
  };
  while (i < text.length) {
    const c = text[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) {
        if (text[j] === "\\") j++;
        j++;
      }
      flush();
      out += text.slice(i, Math.min(j + 1, text.length));
      i = j + 1;
      continue;
    }
    if ((c === "u" || c === "U") && /^url\(/i.test(text.slice(i, i + 4))) {
      let j = i + 4;
      let depth = 1;
      while (j < text.length && depth > 0) {
        if (text[j] === "(") depth++;
        else if (text[j] === ")") depth--;
        j++;
      }
      flush();
      out += text.slice(i, j);
      i = j;
      continue;
    }
    plain += c;
    i++;
  }
  flush();
  return out;
}

/** Splits at top level commas, ignoring commas inside brackets, parentheses and strings. */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let depth = 0;
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      cur += c;
      if (c === "\\") cur += text[++i] ?? "";
      else if (c === quote) quote = "";
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      cur += c;
      continue;
    }
    if (c === "(" || c === "[") depth++;
    if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
    if (c === "," && depth === 0) {
      parts.push(cur);
      cur = "";
      continue;
    }
    cur += c;
  }
  parts.push(cur);
  return parts;
}

function tidySelector(sel: string): string {
  let out = "";
  let depth = 0;
  let quote = "";
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (quote) {
      out += c;
      if (c === "\\") out += sel[++i] ?? "";
      else if (c === quote) quote = "";
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      out += c;
      continue;
    }
    if (c === "(" || c === "[") depth++;
    if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
    if (depth === 0 && (c === ">" || c === "+" || c === "~")) {
      out = out.replace(/\s+$/, "") + " " + c + " ";
      while (/\s/.test(sel[i + 1] ?? "")) i++;
      continue;
    }
    out += c;
  }
  return out.replace(/\s+/g, " ").trim();
}

/** Puts one space after the colon of a media or feature query, as in (max-width: 600px). */
function tidyFeatureQuery(part: string): string {
  return part.replace(/\(\s*([A-Za-z-]+)\s*:\s*/g, "($1: ");
}

function formatPrelude(text: string, indent: string, split: boolean): string {
  if (text.startsWith("@")) {
    return mapOutsideLiterals(text, (p) => tidyFeatureQuery(p.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", "))).trim();
  }
  const parts = splitTopLevel(text).map((p) => tidySelector(p)).filter((p) => p !== "");
  return parts.join(split ? ",\n" + indent : ", ");
}

function formatDeclaration(text: string): string {
  if (text.startsWith("@")) {
    return mapOutsideLiterals(text, (p) => tidyFeatureQuery(p.replace(/\s+/g, " "))).trim() + ";";
  }
  const semi = ";";
  // The property ends at the first colon that is outside strings and parentheses.
  let colon = -1;
  let depth = 0;
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (c === ":" && depth === 0) {
      colon = i;
      break;
    }
  }
  if (colon === -1) return text.replace(/\s+/g, " ") + semi;
  const prop = text.slice(0, colon).trim();
  const value = mapOutsideLiterals(text.slice(colon + 1), (p) =>
    p.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").replace(/\s*!\s*important/gi, " !important"),
  ).trim();
  return `${prop}: ${value}${semi}`;
}

export function formatCss(css: string, options: CssFormatOptions = DEFAULT_CSS_OPTIONS): CssFormatResult {
  const warnings: string[] = [];
  const tokens = tokenize(css, warnings);
  const unit = options.indent === "tab" ? "\t" : " ".repeat(options.indent);
  const lines: string[] = [];
  let depth = 0;

  for (let t = 0; t < tokens.length; t++) {
    const tok = tokens[t];
    const pad = unit.repeat(depth);
    if (tok.type === "comment") {
      const body = tok.text
        .split("\n")
        .map((l, idx) => (idx === 0 ? l.trim() : l.trim() === "" ? "" : l.replace(/^\s+/, " ")))
        .join("\n" + pad);
      lines.push(pad + body);
    } else if (tok.type === "open") {
      const prelude = formatPrelude(tok.text, pad, options.splitSelectors);
      if (tokens[t + 1]?.type === "close") {
        lines.push(`${pad}${prelude} {}`);
        t++;
        if (depth === 0 && options.blankLines) lines.push("");
      } else {
        lines.push(`${pad}${prelude} {`);
        depth++;
      }
    } else if (tok.type === "close") {
      depth = Math.max(0, depth - 1);
      lines.push(unit.repeat(depth) + "}");
      if (depth === 0 && options.blankLines) lines.push("");
    } else {
      lines.push(pad + formatDeclaration(tok.text));
    }
  }
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return { output: lines.length > 0 ? lines.join("\n") + "\n" : "", warnings };
}

/** Rough size comparison for the tool's result bar. */
export function cssStats(input: string, output: string): { rules: number; declarations: number } {
  const stripped = input.replace(/\/\*[\s\S]*?\*\//g, "");
  return { rules: (stripped.match(/\{/g) ?? []).length, declarations: (output.match(/;\s*$/gm) ?? []).length };
}
