/**
 * XML engine — a dependency-free tokenizer, well-formedness validator,
 * pretty-printer and XML→JSON converter. Pure string processing, fully
 * tested; no DOMParser needed so behaviour is identical in browser and
 * test runs.
 *
 * Conventions (stated openly on the tool pages, not hidden):
 * - Attributes keep their original order; quoting is normalised to ".
 * - JSON: attributes become "@name", text becomes "#text"; an element that
 *   has only text (no attributes) becomes a plain string.
 */

export interface XmlTagToken {
  kind: "open" | "close" | "self";
  name: string;
  attrs: Record<string, string>;
  /** 0-based index in the source string (for error messages). */
  at: number;
}

export interface XmlOtherToken {
  kind: "text" | "comment" | "cdata" | "doctype" | "pi";
  value: string;
  at: number;
}

export type XmlToken = XmlTagToken | XmlOtherToken;

const NAME_RE = /^[A-Za-z_][\w.:-]*$/;

/** Decodes the five predefined entities plus numeric character references. */
export function decodeXmlEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function encodeXmlText(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function parseAttrs(raw: string, at: number): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_][\w.:-]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  let consumed = 0;
  while ((m = re.exec(raw)) !== null) {
    attrs[m[1]] = m[3] ?? m[4] ?? "";
    consumed = m.index + m[0].length;
  }
  // Anything after the last matched attribute must be whitespace.
  const tail = raw.slice(consumed).replace(/\/+$/, "").trim();
  if (tail !== "") {
    throw new Error(
      `Attribute value must be quoted near position ${at} (e.g. name="value").`,
    );
  }
  return attrs;
}

export function tokenizeXml(src: string): XmlToken[] {
  const tokens: XmlToken[] = [];
  let i = 0;
  const n = src.length;

  while (i < n) {
    const lt = src.indexOf("<", i);
    if (lt === -1) {
      tokens.push({ kind: "text", value: src.slice(i), at: i });
      break;
    }
    if (lt > i) tokens.push({ kind: "text", value: src.slice(i, lt), at: i });

    if (src.startsWith("<!--", lt)) {
      const end = src.indexOf("-->", lt + 4);
      if (end === -1) throw new Error(`Unterminated comment starting at position ${lt}.`);
      tokens.push({ kind: "comment", value: src.slice(lt + 4, end), at: lt });
      i = end + 3;
      continue;
    }
    if (src.startsWith("<![CDATA[", lt)) {
      const end = src.indexOf("]]>", lt + 9);
      if (end === -1) throw new Error(`Unterminated CDATA section starting at position ${lt}.`);
      tokens.push({ kind: "cdata", value: src.slice(lt + 9, end), at: lt });
      i = end + 3;
      continue;
    }
    if (src.startsWith("<!", lt)) {
      const end = src.indexOf(">", lt);
      if (end === -1) throw new Error(`Unterminated <!...> declaration at position ${lt}.`);
      tokens.push({ kind: "doctype", value: src.slice(lt, end + 1), at: lt });
      i = end + 1;
      continue;
    }
    if (src.startsWith("<?", lt)) {
      const end = src.indexOf("?>", lt + 2);
      if (end === -1) throw new Error(`Unterminated processing instruction at position ${lt}.`);
      tokens.push({ kind: "pi", value: src.slice(lt + 2, end), at: lt });
      i = end + 2;
      continue;
    }

    const gt = src.indexOf(">", lt);
    if (gt === -1) throw new Error(`Tag starting at position ${lt} is never closed.`);
    const inner = src.slice(lt + 1, gt);
    const self = inner.endsWith("/");
    const body = self ? inner.slice(0, -1) : inner;

    if (body.startsWith("/")) {
      const name = body.slice(1).trim();
      if (!NAME_RE.test(name)) {
        throw new Error(`Invalid closing tag name "${name}" at position ${lt}.`);
      }
      tokens.push({ kind: "close", name, attrs: {}, at: lt });
    } else {
      const sp = body.search(/[\s]/);
      const name = sp === -1 ? body : body.slice(0, sp);
      if (!NAME_RE.test(name)) {
        throw new Error(`Invalid tag name "${name}" at position ${lt}.`);
      }
      const attrStr = sp === -1 ? "" : body.slice(sp);
      tokens.push({
        kind: self ? "self" : "open",
        name,
        attrs: parseAttrs(attrStr, lt),
        at: lt,
      });
    }
    i = gt + 1;
  }
  return tokens;
}

/** Validates well-formedness; returns tokens. Throws a precise error otherwise. */
export function validateXml(src: string): XmlToken[] {
  const tokens = tokenizeXml(src);
  const stack: { name: string; at: number }[] = [];

  for (const t of tokens) {
    if (t.kind === "open") stack.push({ name: t.name, at: t.at });
    else if (t.kind === "self") {
      /* no stack impact */
    } else if (t.kind === "close") {
      const top = stack.pop();
      if (!top) throw new Error(`Closing </${t.name}> at position ${t.at} has no matching opening tag.`);
      if (top.name !== t.name) {
        throw new Error(
          `Mismatched tag: </${t.name}> at position ${t.at} should close <${top.name}> (opened at position ${top.at}).`,
        );
      }
    }
  }
  if (stack.length > 0) {
    const top = stack[stack.length - 1];
    throw new Error(
      `Unclosed <${top.name}> opened at position ${top.at}.`,
    );
  }
  return tokens;
}

/** 1-based line:column for a 0-based index — used in error hints. */
export function posToLine(src: string, at: number): { line: number; column: number } {
  const upTo = src.slice(0, at);
  const lines = upTo.split("\n");
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

const INLINE_LIMIT = 80;

/** Pretty-prints well-formed XML. `indentUnit` is "  ", "    " or "\t". */
export function formatXml(src: string, indentUnit: string): string {
  const tokens = validateXml(src);

  // Collapse the token stream into per-element structures for printing.
  interface Node {
    kind: "el" | "other";
    tag?: { open: string; name: string; close: string };
    text?: string;
    others?: string[];
    children?: Node[];
  }
  const roots: Node[] = [];
  // Build recursively with an index cursor.
  let pos = 0;

  function renderTag(t: XmlTagToken): string {
    const attrs = Object.entries(t.attrs)
      .map(([k, v]) => ` ${k}="${v}"`)
      .join("");
    return t.kind === "self" ? `<${t.name}${attrs}/>` : `<${t.name}${attrs}>`;
  }

  function collectText(parts: string[], t: XmlToken): void {
    if (t.kind === "text") {
      parts.push(t.value);
    } else if (t.kind === "cdata") {
      parts.push(`<![CDATA[${t.value}]]>`);
    }
  }

  function parseBlock(start: number, closeName: string | null): { nodes: Node[]; next: number } {
    const nodes: Node[] = [];
    let i = start;
    let textParts: string[] = [];
    let others: string[] = [];

    const flushText = () => {
      const joined = textParts.join("").replace(/\s+/g, " ").trim();
      if (joined) nodes.push({ kind: "el", text: joined });
      textParts = [];
      if (others.length) {
        for (const o of others) nodes.push({ kind: "other", others: [o] });
        others = [];
      }
    };

    while (i < tokens.length) {
      const t = tokens[i];
      if (t.kind === "close") {
        if (t.name === closeName) {
          flushText();
          return { nodes, next: i + 1 };
        }
        // validateXml guarantees matching, so this is unreachable.
        throw new Error(`Unexpected </${t.name}>.`);
      }
      if (t.kind === "text" || t.kind === "cdata") {
        collectText(textParts, t);
        i++;
        continue;
      }
      if (t.kind === "comment" || t.kind === "doctype" || t.kind === "pi") {
        const raw =
          t.kind === "comment"
            ? `<!--${t.value}-->`
            : t.kind === "pi"
              ? `<?${t.value}?>`
              : t.value;
        others.push(raw.trim());
        i++;
        continue;
      }
      if (t.kind === "self") {
        flushText();
        nodes.push({ kind: "el", tag: { open: renderTag(t), name: t.name, close: "" } });
        i++;
        continue;
      }
      // open — the only remaining token kind (validateXml guarantees balance)
      const tagToken = t as XmlTagToken;
      flushText();
      const inner = parseBlock(i + 1, tagToken.name);
      // Element's own text = its direct text nodes (mixed content supported).
      const textBits: string[] = [];
      const children: Node[] = [];
      for (const n of inner.nodes) {
        if (n.kind === "el" && !n.tag && !n.others) textBits.push(n.text!);
        else children.push(n);
      }
      const node: Node = {
        kind: "el",
        tag: { open: renderTag(tagToken), name: tagToken.name, close: `</${tagToken.name}>` },
      };
      if (textBits.length > 0) node.text = textBits.join(" ");
      node.children = children;
      nodes.push(node);
      i = inner.next;
    }
    flushText();
    if (closeName !== null) {
      throw new Error(`Unclosed <${closeName}>.`);
    }
    return { nodes, next: i };
  }

  const { nodes } = parseBlock(0, null);
  roots.push(...nodes);

  // Element with exactly one short text child and no other children → inline.
  function inline(node: Node): boolean {
    return (
      !!node.tag &&
      !!node.text &&
      node.text.length <= INLINE_LIMIT &&
      (!node.children || node.children.length === 0)
    );
  }

  const out: string[] = [];
  function emit(nodes: Node[], depth: number): void {
    const pad = indentUnit.repeat(depth);
    const padIn = indentUnit.repeat(depth + 1);
    for (const node of nodes) {
      if (node.kind === "other") {
        out.push(pad + node.others![0]);
        continue;
      }
      if (!node.tag) {
        // Bare text (top level) — print as-is.
        if (node.text) out.push(pad + node.text);
        continue;
      }
      if (inline(node)) {
        out.push(`${pad}${node.tag.open}${node.text}${node.tag.close}`);
        continue;
      }
      if (!node.children || node.children.length === 0) {
        // Text-only (long) or empty element.
        if (node.text) {
          out.push(pad + node.tag.open);
          out.push(padIn + node.text);
          out.push(pad + node.tag.close);
        } else {
          out.push(`${pad}${node.tag.open}${node.tag.close}`);
        }
        continue;
      }
      out.push(pad + node.tag!.open);
      if (node.text) out.push(padIn + node.text);
      emit((node as Node & { children?: Node[] }).children ?? [], depth + 1);
      out.push(pad + node.tag!.close);
    }
  }
  emit(roots, 0);

  return out.join("\n");
}

/* --- XML → JSON ----------------------------------------------------------- */

type JsonValue = string | { [k: string]: JsonValue | JsonValue[] };

interface ElNode {
  name: string;
  attrs: Record<string, string>;
  text: string;
  children: ElNode[];
}

function buildTree(tokens: XmlToken[]): ElNode[] {
  const roots: ElNode[] = [];
  const stack: ElNode[] = [];
  let textBuf: string[] = [];

  const flushText = () => {
    const t = textBuf.join("").replace(/\s+/g, " ").trim();
    if (t) {
      const target = stack[stack.length - 1];
      if (target) target.text += (target.text ? " " : "") + t;
    }
    textBuf = [];
  };

  for (const t of tokens) {
    if (t.kind === "text" || t.kind === "cdata") {
      textBuf.push(t.kind === "cdata" ? t.value : decodeXmlEntities(t.value));
    } else if (t.kind === "open") {
      flushText();
      const el: ElNode = { name: t.name, attrs: { ...t.attrs }, text: "", children: [] };
      for (const k of Object.keys(el.attrs)) el.attrs[k] = decodeXmlEntities(el.attrs[k]);
      stack.push(el);
    } else if (t.kind === "self") {
      flushText();
      const el: ElNode = { name: t.name, attrs: { ...t.attrs }, text: "", children: [] };
      for (const k of Object.keys(el.attrs)) el.attrs[k] = decodeXmlEntities(el.attrs[k]);
      (stack[stack.length - 1] ?? { children: roots } as unknown as ElNode).children.push(el);
    } else if (t.kind === "close") {
      flushText();
      const el = stack.pop()!;
      (stack[stack.length - 1] ?? { children: roots } as unknown as ElNode).children.push(el);
    }
    // comment / doctype / pi → skipped
  }
  return roots;
}

function elToJson(el: ElNode): JsonValue {
  const hasAttrs = Object.keys(el.attrs).length > 0;
  const hasChildren = el.children.length > 0;
  const text = el.text.trim();

  if (!hasAttrs && !hasChildren) return text;

  const obj: { [k: string]: JsonValue | JsonValue[] } = {};
  for (const [k, v] of Object.entries(el.attrs)) obj[`@${k}`] = v;
  if (text) obj["#text"] = text;

  const byName = new Map<string, JsonValue[]>();
  for (const child of el.children) {
    const list = byName.get(child.name) ?? [];
    list.push(elToJson(child));
    byName.set(child.name, list);
  }
  for (const [name, list] of byName) {
    obj[name] = list.length === 1 ? list[0] : list;
  }
  return obj;
}

/**
 * Converts well-formed XML to JSON. Returns `{ [rootName]: value }` — the
 * root element name is preserved so round-tripping is unambiguous.
 */
export function xmlToJson(src: string): string {
  const tokens = validateXml(src);
  const roots = buildTree(tokens);
  if (roots.length === 0) throw new Error("No root element found.");
  if (roots.length > 1) {
    throw new Error(
      `Found ${roots.length} root elements (${roots.map((r) => r.name).join(", ")}) — XML must have exactly one.`,
    );
  }
  const root = roots[0];
  const result = { [root.name]: elToJson(root) };
  return JSON.stringify(result, null, 2);
}
