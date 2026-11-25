/**
 * Word Editor — paragraph-level .docx text editing, pure string work.
 *
 * A .docx file is a ZIP; the component unzips it with fflate and hands
 * this module the word/document.xml text. Everything here is string
 * surgery on that XML, so it is unit-testable without a browser and
 * without any Word library.
 *
 * Editing model (honest by design): a paragraph's text is replaced as
 * one run that keeps the paragraph's own properties (alignment, style)
 * and the first run's character properties. Character-level bold/italic
 * inside an edited paragraph is therefore simplified to that first
 * run's style. Images, tables, headers, footers and footnotes live
 * elsewhere in the ZIP and are preserved untouched — they are not
 * editable here.
 */
import { decodeXmlEntities, encodeXmlText } from "./xml.logic";

/** Documents with more paragraphs than this are refused (editor UI cost).
 *  10,000 paragraphs is roughly a 400-page book — anything larger is a
 *  poor editing experience paragraph-by-paragraph even with virtualised
 *  rendering, so the cap stays honest rather than pretend-unlimited. */
export const DOCX_MAX_PARAGRAPHS = 10000;
/** Per-paragraph text cap, in characters. */
export const DOCX_MAX_PARAGRAPH_CHARS = 10000;

export interface DocxParagraph {
  index: number;
  text: string;
}

/** True when the XML looks like a Word document body. */
export function isWordDocumentXml(xml: string): boolean {
  return xml.includes("<w:document") && xml.includes("<w:body");
}

/**
 * Normalises self-closing paragraph tags so every paragraph is an
 * explicit open/close pair: <w:p/> → <w:p></w:p>.
 */
export function normalizeDocxXml(xml: string): string {
  return xml.replace(/<w:p\s*\/>/g, "<w:p></w:p>");
}

const PARAGRAPH_RE = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;

/** Raw <w:p>…</w:p> blocks, in document order. */
export function paragraphXmls(documentXml: string): string[] {
  return normalizeDocxXml(documentXml).match(PARAGRAPH_RE) ?? [];
}

/** The visible text of one paragraph block: run texts joined, tabs and line breaks kept. */
export function paragraphText(paragraphXml: string): string {
  let out = "";
  const re = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(paragraphXml)) !== null) {
    if (m[1] !== undefined) out += decodeXmlEntities(m[1]);
    else if (m[0].startsWith("<w:tab")) out += "\t";
    else out += "\n";
  }
  return out;
}

/** All paragraphs of the document, in order. */
export function extractParagraphs(documentXml: string): DocxParagraph[] {
  if (!isWordDocumentXml(documentXml)) {
    throw new Error("This file does not contain a Word document body.");
  }
  const blocks = paragraphXmls(documentXml);
  if (blocks.length > DOCX_MAX_PARAGRAPHS) {
    throw new Error(
      `This document has ${blocks.length.toLocaleString("en-US")} paragraphs — the editor handles up to ${DOCX_MAX_PARAGRAPHS.toLocaleString("en-US")}. Split the document and edit the parts separately.`,
    );
  }
  return blocks.map((b, i) => ({ index: i, text: paragraphText(b) }));
}

function checkParagraphIndex(index: number, total: number): void {
  if (!Number.isInteger(index) || index < 0 || index >= total) {
    throw new Error(`Paragraph ${index + 1} does not exist in this document.`);
  }
}

function checkParagraphText(text: string): void {
  if (text.length > DOCX_MAX_PARAGRAPH_CHARS) {
    throw new Error(`A paragraph is limited to ${DOCX_MAX_PARAGRAPH_CHARS} characters.`);
  }
}

/**
 * Rebuilds one paragraph block with new text: keeps the original
 * <w:p …> opening tag and its <w:pPr> properties, and the first run's
 * <w:rPr> character properties, then a single run holding the text.
 */
export function rebuildParagraph(paragraphXml: string, newText: string): string {
  checkParagraphText(newText);
  const openTag = /^<w:p(?:\s[^>]*)?>/.exec(paragraphXml)?.[0] ?? "<w:p>";
  const pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(paragraphXml)?.[0] ?? "";
  const firstRunPr = /<w:r(?:\s[^>]*)?>\s*<w:rPr>[\s\S]*?<\/w:rPr>/.exec(paragraphXml);
  const rPr = firstRunPr ? /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(firstRunPr[0])?.[0] ?? "" : "";
  const run = `<w:r>${rPr}<w:t xml:space="preserve">${encodeXmlText(newText)}</w:t></w:r>`;
  return `${openTag}${pPr}${run}</w:p>`;
}

/**
 * Walks the paragraph blocks in order, replacing the ones the callback
 * returns a new block for (return null to keep the block unchanged).
 */
export function mapParagraphs(
  documentXml: string,
  fn: (block: string, index: number) => string | null,
): string {
  const xml = normalizeDocxXml(documentXml);
  let i = 0;
  return xml.replace(PARAGRAPH_RE, (block) => fn(block, i++) ?? block);
}

/** Replaces the text of paragraph `index` (0-based). */
export function setParagraphText(documentXml: string, index: number, newText: string): string {
  const total = paragraphXmls(documentXml).length;
  checkParagraphIndex(index, total);
  checkParagraphText(newText);
  return mapParagraphs(documentXml, (block, i) =>
    i === index ? rebuildParagraph(block, newText) : null,
  );
}

/** Replaces every paragraph's text at once; `texts` must match the paragraph count. */
export function applyParagraphTexts(documentXml: string, texts: string[]): string {
  const total = paragraphXmls(documentXml).length;
  if (texts.length !== total) {
    throw new Error(`Expected ${total} paragraphs, got ${texts.length}.`);
  }
  texts.forEach(checkParagraphText);
  return mapParagraphs(documentXml, (block, i) => rebuildParagraph(block, texts[i]));
}

/** Appends a new paragraph with `text` at the end of the document body. */
export function addParagraph(documentXml: string, text: string): string {
  checkParagraphText(text);
  if (!documentXml.includes("</w:body>")) {
    throw new Error("This file does not contain a Word document body.");
  }
  const block = `<w:p><w:r><w:t xml:space="preserve">${encodeXmlText(text)}</w:t></w:r></w:p>`;
  return documentXml.replace("</w:body>", `${block}</w:body>`);
}

/** Deletes paragraph `index` (0-based). */
export function deleteParagraph(documentXml: string, index: number): string {
  const total = paragraphXmls(documentXml).length;
  checkParagraphIndex(index, total);
  let i = 0;
  return normalizeDocxXml(documentXml).replace(PARAGRAPH_RE, (block) =>
    i++ === index ? "" : block,
  );
}

/* ==========================================================================
 * Page-style editor (Word-like canvas)
 *
 * The body is split into TOP-LEVEL blocks: paragraphs, tables and
 * everything else (sectPr, bookmarks). Paragraphs render as an editable
 * page; tables render read-only (preserved byte-for-byte on export);
 * invisible blocks (sectPr) are preserved silently. The canvas reports
 * its blocks back and the document is rebuilt by splicing — so anything
 * this editor does not understand is never destroyed.
 * ========================================================================== */

export type TopBlockKind = "p" | "tbl" | "other";

export interface TopBlock {
  kind: TopBlockKind;
  xml: string;
  /** Offsets in the normalised document XML (for splicing). */
  start: number;
  end: number;
}

export interface SplitBody {
  xml: string;
  prefix: string;
  suffix: string;
  blocks: TopBlock[];
}

/** Self-closing tables are as impossible as they are defensive. Word also
 *  emits attribute-carrying self-closing paragraphs (<w:p w:rsidR="…"/>)
 *  in every real document — expand them all to explicit pairs so the
 *  depth-counting splitter always sees balanced tags. */
function normalizeTop(xml: string): string {
  return normalizeDocxXml(xml)
    .replace(/<w:tbl\s*\/>/g, "<w:tbl></w:tbl>")
    .replace(/<w:p((?:\s[^>]*?)?)\/>/g, "<w:p$1></w:p>")
    .replace(/<w:tbl((?:\s[^>]*?)?)\/>/g, "<w:tbl$1></w:tbl>");
}

/** Splits <w:body> content into top-level blocks with depth counting, so
 *  paragraphs inside table cells stay inside their table block. */
export function splitBody(documentXml: string): SplitBody {
  const xml = normalizeTop(documentXml);
  const bodyStart = xml.indexOf("<w:body>");
  const bodyEnd = xml.lastIndexOf("</w:body>");
  if (!isWordDocumentXml(xml) || bodyStart === -1 || bodyEnd === -1) {
    throw new Error("This file does not contain a Word document body.");
  }
  const prefix = xml.slice(0, bodyStart + "<w:body>".length);
  const inner = xml.slice(bodyStart + "<w:body>".length, bodyEnd);
  const suffix = xml.slice(bodyEnd);
  const blocks: TopBlock[] = [];
  const re = /<(\/?)w:(p|tbl)(?:\s[^>]*)?>/g;
  let depth = 0;
  let start = -1;
  let kind: "p" | "tbl" | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(inner)) !== null) {
    const closing = m[1] === "/";
    const tag = m[2] as "p" | "tbl";
    if (!closing) {
      if (depth === 0) {
        start = m.index;
        kind = tag;
      }
      depth++;
    } else {
      depth--;
      if (depth === 0 && start >= 0) {
        blocks.push({
          kind: kind === "p" ? "p" : "tbl",
          xml: inner.slice(start, m.index + m[0].length),
          start,
          end: m.index + m[0].length,
        });
        start = -1;
        kind = null;
      }
    }
  }
  if (depth !== 0) {
    throw new Error("This document's XML is malformed (unclosed block).");
  }
  // Any top-level content that is neither p nor tbl (sectPr, bookmarks,
  // structured document tags) is preserved verbatim, in position.
  const covered = new Array<boolean>(inner.length).fill(false);
  for (const b of blocks) {
    covered.fill(true, b.start, b.end);
  }
  let cursor = 0;
  const withOther: TopBlock[] = [];
  const pushOther = (s: number, e: number) => {
    const xmlPart = inner.slice(s, e).trim();
    if (xmlPart) withOther.push({ kind: "other", xml: xmlPart, start: s, end: e });
  };
  for (const b of blocks) {
    if (b.start > cursor) pushOther(cursor, b.start);
    withOther.push(b);
    cursor = b.end;
  }
  pushOther(cursor, inner.length);
  return { xml, prefix, suffix, blocks: withOther };
}

/* ---------- docx → canvas HTML ---------- */

function runProps(runXml: string): { bold: boolean; italic: boolean; underline: boolean; szHalf: number | null } {
  const rPr = /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(runXml)?.[0] ?? "";
  const on = (tag: string) => {
    // Word writes both self-closing (<w:b/>) and paired (<w:b></w:b>) forms.
    const m = new RegExp(`<w:${tag}(?:\\s[^>]*)?(?:/>|>[\\s\\S]*?</w:${tag}>)`).exec(rPr);
    if (!m) return false;
    const val = /w:val="([^"]*)"/.exec(m[0])?.[1];
    return val !== "false" && val !== "0" && val !== "none";
  };
  const sz = /<w:sz(?:\s[^>]*)?w:val="(\d+)"/.exec(rPr);
  return { bold: on("b"), italic: on("i"), underline: on("u"), szHalf: sz ? Number(sz[1]) : null };
}

const SZ_HALF_TO_PX = (half: number) => Math.round((half / 2) * (96 / 72) * 10) / 10;

function runsToHtml(paragraphXml: string): string {
  let html = "";
  const re = /<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>|<w:br\s*\/>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(paragraphXml)) !== null) {
    const chunk = m[0];
    if (chunk.startsWith("<w:br")) {
      html += "<br>";
      continue;
    }
    const props = runProps(chunk);
    const text = paragraphText(chunk);
    if (!text && !chunk.includes("<w:tab") && !chunk.includes("<w:br")) continue;
    let inner = "";
    for (const ch of text) {
      inner += ch === "\t" ? "\t" : encodeXmlText(ch);
    }
    inner = inner.replace(/\t/g, '<span class="docTab">\u2192</span>');
    let open = "";
    let close = "";
    if (props.bold) open += "<b>";
    if (props.italic) open += "<i>";
    if (props.underline) open += "<u>";
    close = (props.underline ? "</u>" : "") + (props.italic ? "</i>" : "") + (props.bold ? "</b>" : "");
    const styled = props.szHalf
      ? `<span style="font-size:${SZ_HALF_TO_PX(props.szHalf)}px">${inner}</span>`
      : inner;
    html += `${open}${styled}${close}`;
  }
  return html;
}

function paraStyleTag(paragraphXml: string): "h1" | "h2" | "h3" | "p" {
  const style = /<w:pStyle(?:\s[^>]*)?w:val="([^"]*)"/.exec(paragraphXml)?.[1] ?? "";
  const s = style.toLowerCase();
  if (s === "heading1" || s === "title") return "h1";
  if (s === "heading2") return "h2";
  if (s === "heading3" || s === "heading4" || s === "heading5" || s === "heading6") return "h3";
  return "p";
}

function paraAlign(paragraphXml: string): "left" | "center" | "right" | "justify" | null {
  const jc = /<w:jc(?:\s[^>]*)?w:val="([^"]*)"/.exec(paragraphXml)?.[1] ?? "";
  if (jc === "center" || jc === "right" || jc === "both") return jc === "both" ? "justify" : (jc as "center" | "right");
  if (jc === "left" || jc === "start") return "left";
  return null;
}

/** Encodes text for safe use inside an HTML attribute. */
/** Encodes text for safe use inside an HTML attribute. */
export function encodeHtmlAttr(s: string): string { return encodeXmlText(s).replace(/"/g, "&quot;"); }

/** Table preview: rows × cell texts, extracted without a DOM. */
function tablePreview(tblXml: string): string {
  const rows = tblXml.slice(tblXml.indexOf(">") + 1, tblXml.lastIndexOf("</w:tbl>")).match(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g) ?? [];
  const body = rows
    .map((row) => {
      const cells = row.match(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g) ?? [];
      return `<tr>${cells.map((c) => `<td>${encodeXmlText(paragraphText(c)) || "&nbsp;"}</td>`).join("")}</tr>`;
    })
    .join("");
  return `<table class="docLockedTable">${body}</table>`;
}

/* ---------- editable tables ---------- */

export interface CanvasTableCell {
  /** Original <w:tcPr> block (column widths etc.), "" when absent. */
  tcPr: string;
  /** The cell's edited inline HTML. */
  inlineHtml: string;
}

export interface CanvasTableRow {
  /** Original <w:trPr> block (row height etc.), "" when absent. */
  trPr: string;
  cells: CanvasTableCell[];
}

export interface CanvasTable {
  tblIndex: number;
  tblPr: string;
  tblGrid: string;
  rows: CanvasTableRow[];
}

interface ParsedTable {
  editable: boolean;
  reason: string;
  tblPr: string;
  tblGrid: string;
  rows: { trPr: string; cells: { tcPr: string; html: string }[] }[];
}

/** Parses a <w:tbl> for editable rendering. Tables with merged cells
 *  (gridSpan/vMerge), nested tables, or any structure the plain HTML
 *  table cannot round-trip stay locked (preserved byte-for-byte). */
export function parseTable(tblXml: string): ParsedTable {
  const inner = tblXml.slice(tblXml.indexOf(">") + 1, tblXml.lastIndexOf("</w:tbl>"));
  if ((inner.match(/<w:tbl[\s>]/g) ?? []).length > 0) {
    return { editable: false, reason: "nested tables", tblPr: "", tblGrid: "", rows: [] };
  }
  if (/<w:gridSpan|<w:vMerge/.test(inner)) {
    return { editable: false, reason: "merged cells", tblPr: "", tblGrid: "", rows: [] };
  }
  const tblPr = /<w:tblPr>[\s\S]*?<\/w:tblPr>/.exec(inner)?.[0] ?? "";
  const tblGrid = /<w:tblGrid>[\s\S]*?<\/w:tblGrid>/.exec(inner)?.[0] ?? "";
  const rows = (inner.match(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g) ?? []).map((row) => {
    const trPr = /<w:trPr>[\s\S]*?<\/w:trPr>/.exec(row)?.[0] ?? "";
    const cells = (row.match(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g) ?? []).map((cell) => {
      const tcPr = /<w:tcPr>[\s\S]*?<\/w:tcPr>/.exec(cell)?.[0] ?? "";
      const paras = cell.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) ?? [];
      const html = paras.map((p) => runsToHtml(p)).filter(Boolean).join("<br>");
      return { tcPr, html };
    });
    return { trPr, cells };
  });
  return { editable: true, reason: "", tblPr, tblGrid, rows };
}

function tableToEditableHtml(tblXml: string, blockIndex: number): string {
  const parsed = parseTable(tblXml);
  const badge = `<div class="docTableBadge">Table — cell text is editable; structure is preserved</div>`;
  const rows = parsed.rows
    .map(
      (row) =>
        `<tr data-trpr="${encodeHtmlAttr(row.trPr)}">${row.cells
          .map((cell) => `<td data-tcpr="${encodeHtmlAttr(cell.tcPr)}">${cell.html}</td>`)
          .join("")}</tr>`,
    )
    .join("");
  return (
    badge +
    `<table class="docTable" data-tbl="${blockIndex}" data-tblpr="${encodeHtmlAttr(parsed.tblPr)}" data-tblgrid="${encodeHtmlAttr(parsed.tblGrid)}">${rows}</table>`
  );
}

function tableToLockedHtml(tblXml: string, blockIndex: number): string {
  const parsed = parseTable(tblXml);
  return (
    `<div class="docLocked" contenteditable="false" data-locked="${blockIndex}">` +
    `<span class="docLockedBadge">Table — preserved as-is on export (structure: ${parsed.reason || "complex"})</span>` +
    tablePreview(tblXml) +
    `</div>`
  );
}

export interface CanvasHtml {
  html: string;
  paragraphCount: number;
  lockedCount: number;
  tableCount: number;
}

/** Builds the editable page: paragraphs and simple tables editable,
 *  complex tables locked, invisible blocks (sectPr, bookmarks) kept
 *  verbatim at export time. */
export function docxToCanvasHtml(documentXml: string): CanvasHtml {
  const { blocks } = splitBody(documentXml);
  let paragraphCount = 0;
  let lockedCount = 0;
  let tableCount = 0;
  const parts: string[] = [];
  blocks.forEach((b, blockIndex) => {
    if (b.kind === "p") {
      paragraphCount++;
      const pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(b.xml)?.[0] ?? "";
      const tag = paraStyleTag(b.xml);
      const align = paraAlign(b.xml);
      const style = align && align !== "left" ? ` style="text-align:${align}"` : "";
      const runs = runsToHtml(b.xml) || "<br>";
      parts.push(
        `<${tag} data-doc="1" data-ppr="${encodeHtmlAttr(pPr)}"${style}>${runs}</${tag}>`,
      );
    } else if (b.kind === "tbl") {
      const parsed = parseTable(b.xml);
      if (parsed.editable) {
        tableCount++;
        parts.push(tableToEditableHtml(b.xml, blockIndex));
      } else {
        lockedCount++;
        parts.push(tableToLockedHtml(b.xml, blockIndex));
      }
    }
    // "other" blocks (sectPr, bookmarks) render nothing — they are kept
    // verbatim at export time.
  });
  if (paragraphCount > DOCX_MAX_PARAGRAPHS) {
    throw new Error(
      `This document has ${paragraphCount.toLocaleString("en-US")} paragraphs — the editor handles up to ${DOCX_MAX_PARAGRAPHS.toLocaleString("en-US")}. Split the document and edit the parts separately.`,
    );
  }
  return { html: parts.join(""), paragraphCount, lockedCount, tableCount };
}

/* ---------- canvas → docx ---------- */

export interface CanvasBlock {
  tag: "h1" | "h2" | "h3" | "p";
  align: "left" | "center" | "right" | "justify" | null;
  /** The paragraph's original <w:pPr> block, or null for brand-new paragraphs. */
  origPpr: string | null;
  /** True once the user changed the paragraph's style, alignment or size. */
  dirty: boolean;
  /** The block's inner HTML as produced by the editor. */
  inlineHtml: string;
}

export type CanvasNode =
  | { type: "block"; block: CanvasBlock }
  | { type: "table"; table: CanvasTable }
  | { type: "locked"; blockIndex: number };

const FONT_SIZE_HALF: Record<string, number> = {
  "1": 16, "2": 20, "3": 24, "4": 28, "5": 36, "6": 48, "7": 72,
};

interface RunOut { text: string; bold: boolean; italic: boolean; underline: boolean; szHalf: number | null; br: boolean }

function inlineHtmlToRuns(html: string): RunOut[] {
  const runs: RunOut[] = [];
  const state = { bold: 0, italic: 0, underline: 0, szHalf: null as number | null };
  const push = (text: string) => {
    if (!text) return;
    const last = runs[runs.length - 1];
    if (
      last && !last.br &&
      last.bold === !!state.bold && last.italic === !!state.italic &&
      last.underline === !!state.underline && last.szHalf === state.szHalf
    ) {
      last.text += text;
      return;
    }
    runs.push({ text, bold: !!state.bold, italic: !!state.italic, underline: !!state.underline, szHalf: state.szHalf, br: false });
  };
  const re = /<\/?(b|strong|i|em|u|font|br|span)\b[^>]*>|[^<]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tok = m[0];
    if (tok.startsWith("<")) {
      const closing = tok.startsWith("</");
      const name = /^<\/?(b|strong|i|em|u|font|br|span)/.exec(tok)?.[1] ?? "";
      if (name === "br") {
        runs.push({ text: "", bold: false, italic: false, underline: false, szHalf: null, br: true });
        continue;
      }
      const delta = closing ? -1 : 1;
      if (name === "b" || name === "strong") state.bold = Math.max(0, state.bold + delta);
      else if (name === "i" || name === "em") state.italic = Math.max(0, state.italic + delta);
      else if (name === "u") state.underline = Math.max(0, state.underline + delta);
      else if (name === "font") {
        if (closing) state.szHalf = null;
        else state.szHalf = FONT_SIZE_HALF[/size="([1-7])"/.exec(tok)?.[1] ?? ""] ?? null;
      }
      // span: ignored (editor runs with styleWithCSS disabled)
      continue;
    }
    push(decodeXmlEntities(m[0]));
  }
  return runs;
}

function runsToXml(runs: RunOut[]): string {
  return runs
    .map((r) => {
      if (r.br) return "<w:r><w:br/></w:r>";
      const props =
        (r.bold ? "<w:b/>" : "") +
        (r.italic ? "<w:i/>" : "") +
        (r.underline ? '<w:u w:val="single"/>' : "") +
        (r.szHalf ? `<w:sz w:val="${r.szHalf}"/><w:szCs w:val="${r.szHalf}"/>` : "");
      const rPr = props ? `<w:rPr>${props}</w:rPr>` : "";
      return `<w:r>${rPr}<w:t xml:space="preserve">${encodeXmlText(r.text)}</w:t></w:r>`;
    })
    .join("");
}

function synthesizePpr(tag: CanvasBlock["tag"], align: CanvasBlock["align"], origPpr: string | null): string {
  const style = tag === "h1" ? "Heading1" : tag === "h2" ? "Heading2" : tag === "h3" ? "Heading3" : "";
  const parts: string[] = [];
  if (style) parts.push(`<w:pStyle w:val="${style}"/>`);
  if (align === "center") parts.push('<w:jc w:val="center"/>');
  else if (align === "right") parts.push('<w:jc w:val="right"/>');
  else if (align === "justify") parts.push('<w:jc w:val="both"/>');
  else if (align === "left" && origPpr) parts.push('<w:jc w:val="left"/>');
  if (!parts.length) return origPpr ?? "";
  return `<w:pPr>${parts.join("")}</w:pPr>`;
}

function buildParagraphXml(block: CanvasBlock): string {
  const inline = inlineHtmlToRuns(block.inlineHtml);
  const textLength = inline.reduce((n, r) => n + r.text.length, 0);
  if (textLength > DOCX_MAX_PARAGRAPH_CHARS) {
    throw new Error(`A paragraph is limited to ${DOCX_MAX_PARAGRAPH_CHARS.toLocaleString("en-US")} characters.`);
  }
  const pPr = block.origPpr && !block.dirty ? block.origPpr : synthesizePpr(block.tag, block.align, block.origPpr);
  return `<w:p>${pPr}${runsToXml(inline)}</w:p>`;
}

/** Rebuilds the document from the canvas: canvas order is the source of
 *  truth; locked blocks splice their original XML back; top-level
 *  non-paragraph blocks the canvas never showed (sectPr, bookmarks) are
 *  appended verbatim at the end. Deleted paragraphs simply vanish. */
export function serializeDocxBody(documentXml: string, canvas: CanvasNode[]): string {
  const { prefix, suffix, blocks } = splitBody(documentXml);
  const paragraphCount = canvas.filter((n) => n.type === "block").length;
  if (paragraphCount > DOCX_MAX_PARAGRAPHS) {
    throw new Error(
      `The edited document has ${paragraphCount.toLocaleString("en-US")} paragraphs — the editor handles up to ${DOCX_MAX_PARAGRAPHS.toLocaleString("en-US")}.`,
    );
  }
  const body: string[] = [];
  for (const node of canvas) {
    if (node.type === "locked") {
      const b = blocks[node.blockIndex];
      if (!b || b.kind === "p") {
        throw new Error("Internal error: locked block reference is stale — reload the file.");
      }
      body.push(b.xml);
    } else if (node.type === "table") {
      const b = blocks[node.table.tblIndex];
      if (!b || b.kind !== "tbl") {
        throw new Error("Internal error: table reference is stale — reload the file.");
      }
      const rows = node.table.rows
        .map(
          (row) =>
            `<w:tr>${row.trPr}${row.cells
              .map(
                (cell) =>
                  `<w:tc>${cell.tcPr}<w:p>${runsToXml(inlineHtmlToRuns(cell.inlineHtml))}</w:p></w:tc>`,
              )
              .join("")}</w:tr>`,
        )
        .join("");
      body.push(`<w:tbl>${node.table.tblPr}${node.table.tblGrid}${rows}</w:tbl>`);
    } else {
      body.push(buildParagraphXml(node.block));
    }
  }
  // Preserve top-level non-paragraph, non-table blocks (sectPr, bookmarks)
  // that the canvas does not display.
  for (const b of blocks) {
    if (b.kind === "other") body.push(b.xml);
  }
  return `${prefix}${body.join("")}${suffix}`;
}
