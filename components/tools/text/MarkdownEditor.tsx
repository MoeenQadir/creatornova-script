"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { Icon } from "@/components/Icons";
import { downloadBlob } from "../shared/canvas";
import { CopyButton } from "../shared/Workbench";

const DEFAULT_MARKDOWN =
  "# Hello\n\nWrite **markdown** on the left. The sanitized preview updates on the right.\n\n- Lists\n- Are\n- Easy\n";

/**
 * Markdown → sanitized HTML. Rendering happens only on the client because
 * DOMPurify needs a DOM; the SSR output is the editor pane alone.
 */
export function MarkdownEditor() {
  const [markdown, setMarkdown] = useState(DEFAULT_MARKDOWN);
  const [html, setHtml] = useState("");
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const rawHtml = useMemo(() => {
    try {
      return marked.parse(markdown, { async: false });
    } catch {
      return "";
    }
  }, [markdown]);

  // Sanitize in an effect so this component can SSR safely.
  useEffect(() => {
    setHtml(DOMPurify.sanitize(rawHtml));
  }, [rawHtml]);

  const words = useMemo(() => {
    const trimmed = markdown.trim();
    return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
  }, [markdown]);
  const lines = useMemo(() => (markdown === "" ? 0 : markdown.split("\n").length), [markdown]);
  const headings = useMemo(() => (markdown.match(/^#{1,6}\s+/gm) ?? []).length, [markdown]);

  function replaceSelection(next: string, selectionStart: number, selectionEnd: number) {
    setMarkdown(next);
    requestAnimationFrame(() => {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(selectionStart, selectionEnd);
    });
  }

  function wrapSelection(before: string, after: string, placeholder: string) {
    const el = editorRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = markdown.slice(start, end) || placeholder;
    const next = markdown.slice(0, start) + before + selected + after + markdown.slice(end);
    replaceSelection(next, start + before.length, start + before.length + selected.length);
  }

  function prefixLines(prefix: string) {
    const el = editorRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const lineStart = markdown.lastIndexOf("\n", start - 1) + 1;
    const nextBreak = markdown.indexOf("\n", end);
    const lineEnd = nextBreak === -1 ? markdown.length : nextBreak;
    const blockLines = markdown.slice(lineStart, lineEnd).split("\n");
    const nextBlock = blockLines
      .map((line) => (line.startsWith(prefix) ? line.slice(prefix.length) : prefix + line))
      .join("\n");
    const next = markdown.slice(0, lineStart) + nextBlock + markdown.slice(lineEnd);
    replaceSelection(next, lineStart + nextBlock.length, lineStart + nextBlock.length);
  }

  function downloadMarkdown() {
    downloadBlob(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), "document.md");
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Markdown editor actions">
        <div className="wbGroup">
          <span className="wbLabel">Format</span>
          <button
            type="button"
            className="wbIconBtn"
            aria-label="Bold"
            title="Bold (**text**)"
            onClick={() => wrapSelection("**", "**", "bold text")}
          >
            <strong className="text-[0.82rem]">B</strong>
          </button>
          <button
            type="button"
            className="wbIconBtn"
            aria-label="Italic"
            title="Italic (*text*)"
            onClick={() => wrapSelection("*", "*", "italic text")}
          >
            <em className="text-[0.82rem]">I</em>
          </button>
          <button
            type="button"
            className="wbIconBtn"
            aria-label="Heading"
            title="Heading (## )"
            onClick={() => prefixLines("## ")}
          >
            <Icon name="hash" size={14} />
          </button>
          <button
            type="button"
            className="wbIconBtn"
            aria-label="Link"
            title="Link ([text](url))"
            onClick={() => wrapSelection("[", "](https://example.com)", "link text")}
          >
            <Icon name="link" size={14} />
          </button>
          <button
            type="button"
            className="wbIconBtn"
            aria-label="Bulleted list"
            title="Bulleted list (- )"
            onClick={() => prefixLines("- ")}
          >
            <Icon name="alignLeft" size={14} />
          </button>
          <button
            type="button"
            className="wbIconBtn"
            aria-label="Inline code"
            title="Inline code (`code`)"
            onClick={() => wrapSelection("`", "`", "code")}
          >
            <Icon name="code" size={14} />
          </button>
          <button
            type="button"
            className="wbIconBtn"
            aria-label="Block quote"
            title="Block quote (> )"
            onClick={() => prefixLines("> ")}
          >
            <span className="text-[0.9rem] leading-none">❝</span>
          </button>
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setMarkdown(DEFAULT_MARKDOWN)}>
            <Icon name="bookOpen" size={15} /> Load example
          </button>
        </div>

        <div className="wbGroup">
          <CopyButton text={markdown} label="Copy Markdown" />
          <CopyButton text={html} label="Copy HTML" />
          <button type="button" className="wbBtn" onClick={downloadMarkdown} disabled={!markdown}>
            <Icon name="fileText" size={15} /> .md
          </button>
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => setMarkdown("")}
            disabled={markdown === ""}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">{words.toLocaleString()} words</span>
        <span className="wbChip">{markdown.length.toLocaleString()} characters</span>
        <span className="wbChip">{lines.toLocaleString()} lines</span>
        <span className="wbChip">{headings.toLocaleString()} headings</span>
        <span className="wbChip wbChipOk">Sanitized preview</span>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="fileText" size={14} /> Markdown
            </span>
            <span className="wbHint">format buttons insert at the cursor</span>
          </div>
          <div className="wbPaneBody">
            <label htmlFor="md-in" className="sr-only">
              Markdown source
            </label>
            <textarea
              id="md-in"
              ref={editorRef}
              className="wbArea"
              spellCheck={false}
              placeholder="# Start writing"
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="eye" size={14} /> Preview
            </span>
            <span className="wbHint">scripts and event handlers stripped</span>
          </div>
          <div className="wbPaneBody">
            {html !== "" ? (
              <div
                className="exampleBox prose min-h-[320px] max-h-[520px] overflow-auto [&_a]:text-action [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-line-strong [&_blockquote]:pl-3 [&_blockquote]:text-muted [&_code]:rounded [&_code]:bg-canvas [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] [&_h3]:mt-4 [&_h3]:text-[1.05rem] [&_h3]:font-semibold [&_h3]:text-primary [&_hr]:my-4 [&_hr]:border-line [&_pre]:my-3 [&_pre]:overflow-auto [&_pre]:rounded-lg [&_pre]:bg-canvas [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[0.82rem] [&_table]:w-full [&_td]:border [&_td]:border-line [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-line [&_th]:px-2 [&_th]:py-1"
                // Sanitized output only — DOMPurify strips scripts and event handlers.
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ) : (
              <div className="wbEmpty min-h-[320px] justify-center">
                <Icon name="eye" size={22} />
                <span>Preview appears here as you write Markdown.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="wbHint">
        Rendered with the marked parser and sanitized with DOMPurify before it touches the page —
        scripts, event handlers and dangerous URLs are stripped. Everything runs in this tab; the
        .md download is created locally with a Blob.
      </p>
    </div>
  );
}
