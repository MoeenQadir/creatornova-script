/**
 * Code minifiers and formatter — deliberately conservative, token-aware
 * where it matters (strings and template literals are never touched).
 * Pure functions, tested.
 */

/* ---------- CSS ---------- */

/**
 * Conservative CSS minifier: removes comments, collapses whitespace and
 * drops spaces around structural punctuation ({}:;>,). It deliberately
 * keeps spaces around +, - and ~ so `calc(100% - 2rem)` and custom
 * properties like `--gap: 1rem + 2px` remain valid. Strings are copied
 * verbatim.
 */
export function cssMinify(css: string): { css: string; before: number; after: number } {
  let out = "";
  let i = 0;
  const n = css.length;
  let quote: string | null = null;

  while (i < n) {
    const c = css[i];

    if (quote) {
      out += c;
      if (c === "\\") {
        out += css[i + 1] ?? "";
        i += 2;
        continue;
      }
      if (c === quote) quote = null;
      i++;
      continue;
    }

    if (c === '"' || c === "'") {
      quote = c;
      out += c;
      i++;
      continue;
    }

    if (c === "/" && css[i + 1] === "*") {
      i += 2;
      while (i < n && !(css[i] === "*" && css[i + 1] === "/")) i++;
      i += 2;
      continue;
    }

    if (/\s/.test(c)) {
      let j = i;
      while (j < n && /\s/.test(css[j])) j++;
      const prev = out[out.length - 1] ?? "";
      const next = css[j] ?? "";
      if (!prev || !next || "{}:;,>".includes(prev) || "{}:;,>".includes(next)) {
        i = j;
        continue;
      }
      out += " ";
      i = j;
      continue;
    }

    if ("{}:;,>".includes(c)) {
      out = out.replace(/\s+$/, "");
      out += c;
      i++;
      while (i < n && /\s/.test(css[i])) i++;
      continue;
    }

    out += c;
    i++;
  }

  out = out.replace(/;}/g, "}").trim();
  return { css: out, before: css.length, after: out.length };
}

/* ---------- JavaScript (safe mode) ---------- */

/**
 * Strips comments and normalises whitespace while treating string and
 * template-literal contents as untouchable. Newlines are kept so ASI
 * (automatic semicolon insertion) behaviour never changes. Template
 * literals are copied verbatim — including their internal indentation —
 * because trimming them would change the program's output.
 */
export function jsMinify(src: string): { js: string; before: number; after: number } {
  let out = "";
  let i = 0;
  const n = src.length;

  const isQuote = (c: string) => c === '"' || c === "'" || c === "`";
  const word = (c: string) => /[A-Za-z0-9_$]/.test(c);

  while (i < n) {
    const c = src[i];
    const next = src[i + 1];

    // Strings & templates: copy verbatim (with escapes).
    if (isQuote(c)) {
      const quote = c;
      out += c;
      i++;
      while (i < n) {
        if (src[i] === "\\") {
          out += src[i] + (src[i + 1] ?? "");
          i += 2;
          continue;
        }
        out += src[i];
        if (src[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    // Comments.
    if (c === "/" && next === "/") {
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && next === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      // `a/**/b` must not become `ab`.
      if (word(out[out.length - 1] ?? "") && word(src[i] ?? "")) out += " ";
      continue;
    }

    // Whitespace: collapse runs, keep at most one newline (ASI-safe).
    if (c === " " || c === "\t" || c === "\r" || c === "\n") {
      let hasNewline = src[i] === "\n" || (c === "\r" && next === "\n");
      while (i < n && /[ \t\r\n]/.test(src[i])) {
        if (src[i] === "\n") hasNewline = true;
        i++;
      }
      if (out.length === 0) continue;
      if (hasNewline) {
        if (!out.endsWith("\n")) out += "\n";
      } else if (!out.endsWith(" ") && !out.endsWith("\n")) {
        out += " ";
      }
      continue;
    }

    out += c;
    i++;
  }

  out = out.replace(/^\s+/, "").replace(/\s+$/, "");
  return { js: out, before: src.length, after: out.length };
}

/* ---------- HTML formatter ---------- */

const VOID_ELEMENTS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
  "meta", "param", "source", "track", "wbr",
]);

export function htmlFormat(html: string, indentSize = 2): string {
  const indent = " ".repeat(Math.max(1, indentSize));
  const tokens = tokenizeHtml(html);

  let level = 0;
  const lines: string[] = [];

  for (const token of tokens) {
    const text = token.trim();
    if (!text) continue;

    if (!text.startsWith("<")) {
      for (const line of text.split(/\r?\n/)) {
        if (line.trim()) lines.push(indent.repeat(level) + line.trim());
      }
      continue;
    }

    const isClose = /^<\//.test(text);
    const selfClosing = /\/>$/.test(text);
    const nameMatch = /^<\/?([a-zA-Z][a-zA-Z0-9-]*)/.exec(text);
    const name = nameMatch ? nameMatch[1].toLowerCase() : "";

    if (isClose) {
      level = Math.max(0, level - 1);
      lines.push(indent.repeat(level) + text);
    } else {
      lines.push(indent.repeat(level) + text);
      const isVoid = VOID_ELEMENTS.has(name);
      if (!selfClosing && !isVoid) {
        // Comments and doctypes don't open a nesting level.
        if (!/^<!--/.test(text) && !/^<!/.test(text)) level += 1;
      }
    }
  }

  return lines.join("\n");
}

/**
 * Split HTML into tags, comments, raw-text blocks and text without ever
 * treating a `>` inside a quoted attribute value (or inside script/style)
 * as the end of a tag. The previous regex split corrupted markup such as
 * `<div title="a>b">`.
 */
function tokenizeHtml(html: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  const n = html.length;

  while (i < n) {
    if (html[i] !== "<") {
      const next = html.indexOf("<", i);
      const end = next === -1 ? n : next;
      const text = html.slice(i, end);
      if (text.trim()) tokens.push(text);
      i = end;
      continue;
    }

    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4);
      const stop = end === -1 ? n : end + 3;
      tokens.push(html.slice(i, stop));
      i = stop;
      continue;
    }

    let j = i + 1;
    let quote: string | null = null;
    while (j < n) {
      const c = html[j];
      if (quote) {
        if (c === "\\") {
          j += 2;
          continue;
        }
        if (c === quote) quote = null;
        j++;
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if (c === ">") {
        j++;
        break;
      }
      j++;
    }

    const tag = html.slice(i, j);
    tokens.push(tag);
    i = j;

    const raw = /^<(script|style|pre|textarea)\b/i.exec(tag);
    if (raw && !/\/>$/.test(tag)) {
      const close = `</${raw[1].toLowerCase()}>`;
      const end = html.toLowerCase().indexOf(close, i);
      if (end !== -1) {
        const body = html.slice(i, end);
        if (body.trim()) tokens.push(body);
        tokens.push(html.slice(end, end + close.length));
        i = end + close.length;
      }
    }
  }

  return tokens;
}
