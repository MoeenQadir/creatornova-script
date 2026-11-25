"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { unzipSync, zipSync } from "fflate";
import { FileUpload } from "../shared/FileUpload";
import { downloadBlob } from "../shared/canvas";
import { decodeXmlEntities } from "@/lib/tools/xml.logic";
import {
  docxToCanvasHtml,
  isWordDocumentXml,
  serializeDocxBody,
  type CanvasBlock,
  type CanvasNode,
} from "@/lib/tools/wordedit.logic";

/** The editor refuses .docx files larger than this (25 MB matches the
 *  Word Viewer; a .docx is zipped XML, so 25 MB is a very large document). */
const MAX_DOCX_BYTES = 25 * 1024 * 1024;

/**
 * Word Editor — a page-style .docx editor. The document opens on an A4
 * canvas: real headings, alignment, bold/italic/underline and font sizes,
 * edited in place like a word processor. Tables and images render as
 * locked previews and are preserved byte-for-byte on export. Everything
 * runs locally; the file never leaves the browser.
 *
 * Editing model (honest): typing keeps a paragraph's original properties
 * (lists, spacing, styles). Using the toolbar on a paragraph switches it
 * to editor-generated properties (style + alignment) — Word-level extras
 * like numbering are then not carried over, and the page says so.
 */

const SIZES = [
  { size: "1", label: "8 pt" },
  { size: "2", label: "10 pt" },
  { size: "3", label: "12 pt" },
  { size: "4", label: "14 pt" },
  { size: "5", label: "18 pt" },
  { size: "6", label: "24 pt" },
  { size: "7", label: "36 pt" },
] as const;

interface ActiveState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  block: "h1" | "h2" | "h3" | "p";
  align: "left" | "center" | "right" | "justify";
}

function escapeHtmlText(s: string): string { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

export function WordEditor() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [entries, setEntries] = useState<Record<string, Uint8Array> | null>(null);
  const [docXml, setDocXml] = useState<string | null>(null);
  const [canvasHtml, setCanvasHtml] = useState("");
  const [docKey, setDocKey] = useState(0);
  const [stats, setStats] = useState({ paragraphs: 0, words: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [active, setActive] = useState<ActiveState>({
    bold: false,
    italic: false,
    underline: false,
    block: "p",
    align: "left",
  });
  const canvasRef = useRef<HTMLDivElement>(null);

  const updateStats = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const paragraphs = canvas.querySelectorAll("[data-doc], h1, h2, h3, p").length;
    const words = (canvas.innerText.trim().match(/\S+/g) ?? []).length;
    setStats({ paragraphs, words });
  }, []);

  const syncActive = useCallback(() => {
    const sel = document.getSelection();
    if (!sel || !canvasRef.current) return;
    if (!canvasRef.current.contains(sel.anchorNode)) return;
    let node: Node | null = sel.anchorNode;
    let block: HTMLElement | null = null;
    while (node && node !== canvasRef.current) {
      if (node instanceof HTMLElement && node.hasAttribute("data-doc")) {
        block = node;
        break;
      }
      node = node.parentNode;
    }
    try {
      setActive({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
        block: ((block?.tagName.toLowerCase() as ActiveState["block"]) ?? "p"),
        align: ((block?.style.textAlign as ActiveState["align"]) || "left"),
      });
    } catch {
      // queryCommandState can throw on exotic selections — leave state as-is.
    }
  }, []);

  useEffect(() => {
    if (!docXml) return;
    try {
      document.execCommand("defaultParagraphSeparator", false, "p");
    } catch {
      // Older engines without the command still work; Enter may make a div.
    }
    const onSelectionChange = () => syncActive();
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, [docXml, syncActive]);

  function markDirty() {
    const sel = document.getSelection();
    let node: Node | null = sel?.anchorNode ?? null;
    while (node && node !== canvasRef.current) {
      if (node instanceof HTMLElement && node.hasAttribute("data-doc")) {
        node.setAttribute("data-dirty", "1");
        break;
      }
      node = node.parentNode;
    }
  }

  /** The block element containing the caret, if any. */
  function closestBlock(): HTMLElement | null {
    const sel = document.getSelection();
    let node: Node | null = sel?.anchorNode ?? null;
    const canvas = canvasRef.current;
    while (node && node !== canvas) {
      if (node instanceof HTMLElement && /^(H1|H2|H3|P)$/.test(node.tagName) && node.parentElement === canvas) {
        return node;
      }
      node = node.parentNode;
    }
    return null;
  }

  function exec(command: string, value?: string) {
    // Chrome's formatBlock swaps the block element and drops data-*
    // attributes — capture the paragraph's identity first and restore it
    // after the swap so the original <w:pPr> is not lost.
    const before = closestBlock();
    const capturedPpr = before?.getAttribute("data-ppr") ?? null;
    const wasDoc = before?.hasAttribute("data-doc") ?? false;

    canvasRef.current?.focus();
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command, false, value);

    const after = closestBlock();
    if (after) {
      if (command === "formatBlock" && wasDoc) {
        after.setAttribute("data-doc", "1");
        if (capturedPpr) after.setAttribute("data-ppr", capturedPpr);
      }
      after.setAttribute("data-dirty", "1");
    }
    syncActive();
    updateStats();
  }

  function reset() {
    setEntries(null);
    setDocXml(null);
    setDone(null);
  }

  async function onFile(file: File) {
    setError(null);
    setDone(null);
    reset();
    setFileName(file.name);
    if (file.size > MAX_DOCX_BYTES) {
      setError("This file is larger than 25 MB. The editor handles up to 25 MB.");
      return;
    }
    setBusy(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf[0] !== 0x50 || buf[1] !== 0x4b) {
        throw new Error("This is not a .docx file (a .docx is a ZIP archive).");
      }
      const unzipped = unzipSync(buf);
      const xmlBytes = unzipped["word/document.xml"];
      if (!xmlBytes) {
        throw new Error("This ZIP does not contain word/document.xml. It is not a .docx file.");
      }
      const xml = new TextDecoder().decode(xmlBytes);
      if (!isWordDocumentXml(xml)) {
        throw new Error("This file does not contain a Word document body.");
      }
      const canvas = docxToCanvasHtml(xml);
      if (canvas.paragraphCount === 0) {
        throw new Error("This document has no paragraphs to edit.");
      }
      setEntries(unzipped);
      setDocXml(xml);
      setCanvasHtml(canvas.html);
      setDocKey((k) => k + 1);
      setStats({ paragraphs: canvas.paragraphCount, words: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this .docx file.");
      reset();
      setFileName(file.name);
    } finally {
      setBusy(false);
    }
  }

  function readCanvas(): CanvasNode[] {
    const canvas = canvasRef.current;
    if (!canvas) return [];
    const nodes: CanvasNode[] = [];
    for (const node of Array.from(canvas.childNodes)) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = (node.textContent ?? "").trim();
        if (text) {
          const block: CanvasBlock = {
            tag: "p",
            align: null,
            origPpr: null,
            dirty: true,
            inlineHtml: escapeHtmlText(node.textContent ?? ""),
          };
          nodes.push({ type: "block", block });
        }
        continue;
      }
      if (!(node instanceof HTMLElement)) continue;
      const locked = node.getAttribute("data-locked");
      if (locked !== null) {
        nodes.push({ type: "locked", blockIndex: Number(locked) });
        continue;
      }
      if (node instanceof HTMLTableElement && node.hasAttribute("data-tbl")) {
        nodes.push({
          type: "table",
          table: {
            tblIndex: Number(node.getAttribute("data-tbl")),
            tblPr: decodeXmlEntities(node.getAttribute("data-tblpr") ?? ""),
            tblGrid: decodeXmlEntities(node.getAttribute("data-tblgrid") ?? ""),
            rows: Array.from(node.rows).map((tr) => ({
              trPr: decodeXmlEntities(tr.getAttribute("data-trpr") ?? ""),
              cells: Array.from(tr.cells).map((td) => ({
                tcPr: decodeXmlEntities(td.getAttribute("data-tcpr") ?? ""),
                inlineHtml: td.innerHTML,
              })),
            })),
          },
        });
        continue;
      }
      const tag = node.tagName.toLowerCase();
      if (tag !== "h1" && tag !== "h2" && tag !== "h3" && tag !== "p") continue;
      // data-* attributes can be dropped by the browser's formatBlock swap,
      // so a missing data-doc is not an error — the block still serialises
      // (as editor-generated formatting when its identity was lost).
      const pprAttr = node.getAttribute("data-ppr");
      const block: CanvasBlock = {
        tag: tag as CanvasBlock["tag"],
        align: ((node.style.textAlign || "left") as CanvasBlock["align"]),
        origPpr: pprAttr ? decodeXmlEntities(pprAttr) : null,
        dirty: node.getAttribute("data-dirty") === "1" || !pprAttr,
        inlineHtml: node.innerHTML,
      };
      nodes.push({ type: "block", block });
    }
    return nodes;
  }

  async function exportDocx() {
    if (!entries || !docXml || !fileName) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const newXml = serializeDocxBody(docXml, readCanvas());
      const outEntries: Record<string, Uint8Array> = {
        ...entries,
        "word/document.xml": new TextEncoder().encode(newXml),
      };
      const bytes = zipSync(outEntries);
      const outName = fileName.replace(/\.docx$/i, "") + "-edited.docx";
      downloadBlob(new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), outName);
      setDone(`${outName} downloaded — formatting preserved, edited locally.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  function onPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    if (text) document.execCommand("insertText", false, text);
  }

  const wtBtn = (active0: boolean) => `wtBtn${active0 ? " wtActive" : ""}`;

  return (
    <div>
      <FileUpload
        id="wde-file"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        label="Choose a .docx file"
        hint="opens on an editable page, up to 25 MB and 10,000 paragraphs"
        onFile={onFile}
      />

      {busy && <p className="formulaNote">Reading the document…</p>}

      {docXml && (
        <>
          <p className="resultsNote">
            {fileName} — {stats.paragraphs.toLocaleString("en-US")} paragraphs,{" "}
            {stats.words.toLocaleString("en-US")} words. Type directly on the
            page. Tables and images are preserved but not editable here.
          </p>

          <div className="wordToolbar" role="toolbar" aria-label="Formatting">
            <button type="button" className={wtBtn(active.bold)} onClick={() => exec("bold")} aria-label="Bold (Ctrl+B)" title="Bold (Ctrl+B)">
              <b>B</b>
            </button>
            <button type="button" className={wtBtn(active.italic)} onClick={() => exec("italic")} aria-label="Italic (Ctrl+I)" title="Italic (Ctrl+I)">
              <i>I</i>
            </button>
            <button type="button" className={wtBtn(active.underline)} onClick={() => exec("underline")} aria-label="Underline (Ctrl+U)" title="Underline (Ctrl+U)">
              <u>U</u>
            </button>
            <span className="wtSep" aria-hidden="true" />
            <select
              aria-label="Paragraph style"
              value={active.block}
              onChange={(e) => exec("formatBlock", e.target.value)}
            >
              <option value="p">Normal text</option>
              <option value="h1">Heading 1</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
            </select>
            <span className="wtSep" aria-hidden="true" />
            <select
              aria-label="Font size"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) exec("fontSize", e.target.value);
                e.currentTarget.value = "";
              }}
            >
              <option value="" disabled>
                Size
              </option>
              {SIZES.map((s) => (
                <option key={s.size} value={s.size}>
                  {s.label}
                </option>
              ))}
            </select>
            <span className="wtSep" aria-hidden="true" />
            <button type="button" className={wtBtn(active.align === "left")} onClick={() => exec("justifyLeft")} aria-label="Align left" title="Align left">
              ⟸
            </button>
            <button type="button" className={wtBtn(active.align === "center")} onClick={() => exec("justifyCenter")} aria-label="Centre" title="Centre">
              ≡
            </button>
            <button type="button" className={wtBtn(active.align === "right")} onClick={() => exec("justifyRight")} aria-label="Align right" title="Align right">
              ⟹
            </button>
            <button type="button" className={wtBtn(active.align === "justify")} onClick={() => exec("justifyFull")} aria-label="Justify" title="Justify">
              ☰
            </button>
            <span className="wtSep" aria-hidden="true" />
            <button type="button" className="wtBtn" onClick={() => exec("removeFormat")} aria-label="Clear formatting" title="Clear formatting">
              Clear
            </button>
          </div>

          <div className="wordPage">
            <div
              key={docKey}
              ref={canvasRef}
              className="wordCanvas"
              contentEditable
              suppressContentEditableWarning
              spellCheck
              role="textbox"
              aria-multiline="true"
              aria-label="Document page"
              dangerouslySetInnerHTML={{ __html: canvasHtml }}
              onInput={updateStats}
              onPaste={onPaste}
              onKeyUp={syncActive}
              onMouseUp={syncActive}
            />
          </div>

          <div className="btnRow">
            <button className="btn btnPrimary" type="button" onClick={exportDocx} disabled={busy}>
              {busy ? "Exporting…" : "Export .docx"}
            </button>
          </div>
          <p className="formulaNote">
            Tip: Ctrl+B / Ctrl+I / Ctrl+U work as in any word processor. Using
            the style, size or alignment tools switches that paragraph to
            editor-generated formatting; typed edits keep the document's own
            formatting untouched.
          </p>
        </>
      )}

      {error && (
        <p className="errorText" role="alert">
          {error}
        </p>
      )}
      {done && <p className="resultsNote">{done}</p>}
    </div>
  );
}
