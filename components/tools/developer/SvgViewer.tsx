"use client";

import { useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { downloadBlob } from "../shared/canvas";
import { svgDimensions } from "@/lib/tools/svgopt.logic";
import { CopyButton, StatCard } from "../shared/Workbench";

const EXAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" width="240" height="120">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2563EB" />
      <stop offset="1" stop-color="#7C3AED" />
    </linearGradient>
  </defs>
  <rect width="240" height="120" rx="14" fill="url(#g)" />
  <circle cx="60" cy="60" r="26" fill="#ffffff" opacity="0.9" />
  <text x="104" y="55" fill="#ffffff" font-family="sans-serif" font-size="18" font-weight="700">Acme</text>
  <text x="104" y="78" fill="#dbeafe" font-family="sans-serif" font-size="12">SVG preview</text>
</svg>`;

/**
 * SVG viewer — renders sanitized markup only (DOMPurify with svg profile),
 * plus reports declared dimensions.
 */
export function SvgViewer() {
  const [source, setSource] = useState("");
  const [html, setHtml] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dims = useMemo(() => {
    if (!source.trim()) return null;
    try {
      return svgDimensions(source);
    } catch {
      return null;
    }
  }, [source]);

  const elementCount = useMemo(() => {
    if (html === "" || typeof DOMParser === "undefined") return 0;
    try {
      const doc = new DOMParser().parseFromString(html, "image/svg+xml");
      return doc.querySelectorAll("*").length;
    } catch {
      return 0;
    }
  }, [html]);

  useEffect(() => {
    setError(null);
    if (!source.trim()) {
      setHtml("");
      return;
    }
    if (!/<svg[\s>]/i.test(source)) {
      setError("That doesn't look like SVG. Paste markup containing an <svg> element.");
      setHtml("");
      return;
    }
    const clean = DOMPurify.sanitize(source, {
      USE_PROFILES: { svg: true, svgFilters: true },
    });
    setHtml(clean);
  }, [source]);

  function onFile(file: File) {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setSource(String(reader.result));
    reader.readAsText(file);
  }

  const bytes = new TextEncoder().encode(source).length;

  function download() {
    if (html === "") return;
    const base = (fileName ?? "drawing").replace(/\.svg$/i, "");
    downloadBlob(new Blob([html], { type: "image/svg+xml" }), `${base || "drawing"}.svg`);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="SVG actions">
        <div className="wbGroup">
          <span className="wbLabel">Source</span>
          <button
            type="button"
            className="wbBtn"
            onClick={() => {
              setFileName(null);
              setSource(EXAMPLE);
            }}
          >
            <Icon name="star" size={15} /> Load example
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={html} label="Copy sanitized SVG" />
          <button type="button" className="wbBtn" onClick={download} disabled={html === ""}>
            <Icon name="file" size={15} /> Download .svg
          </button>
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setSource("");
              setFileName(null);
            }}
            disabled={source === ""}
          >
            <Icon name="close" size={15} /> Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        {source.trim() === "" ? (
          <span className="wbChip">upload a file or paste markup</span>
        ) : (
          <>
            <span className={`wbChip ${html !== "" ? "wbChipOk" : "wbChipBad"}`}>
              {html !== "" ? "renders" : "not renderable"}
            </span>
            <span className="wbChip">
              {dims?.width ?? "?"} × {dims?.height ?? "?"}
            </span>
            <span className="wbChip">{bytes.toLocaleString()} bytes</span>
            {elementCount > 0 && <span className="wbChip">{elementCount} elements</span>}
            {fileName && <span className="wbChip">{fileName}</span>}
          </>
        )}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="code" size={14} /> Markup
            </span>
            <span className="wbHint">.svg or pasted text</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <FileUpload
              id="svg-file"
              accept=".svg,image/svg+xml"
              label="Upload an .svg file"
              hint="or paste the markup below"
              onFile={onFile}
            />
            <div className="flex flex-col gap-1">
              <label htmlFor="svg-in" className="text-[0.82rem] font-semibold text-ink">
                SVG markup
              </label>
              <textarea
                id="svg-in"
                className="textarea mono"
                rows={8}
                placeholder="<svg …></svg>"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </div>
            <p className="text-[0.74rem] leading-snug text-muted">
              Declared size is read from <code className="mono">width</code>/
              <code className="mono">height</code>, falling back to <code className="mono">viewBox</code>.
              An SVG with only a viewBox has no intrinsic size until CSS or a container gives it one.
            </p>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="eye" size={14} /> Sanitized preview
            </span>
            <span className="wbHint">scripts stripped</span>
          </div>
          <div className="wbPaneBody p-3">
            {html === "" ? (
              <div className="wbEmpty">
                <Icon name="image" size={22} />
                <span>Paste an SVG to see it rendered here.</span>
              </div>
            ) : (
              <div
                className="grid max-h-[420px] place-items-center overflow-auto rounded-lg border border-line p-3"
                style={{
                  backgroundImage:
                    "linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)",
                  backgroundSize: "16px 16px",
                  backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
                }}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            )}
            <p className="mt-3 text-[0.74rem] leading-snug text-muted">
              DOMPurify runs with the SVG profile: script elements, event handlers and javascript: URLs are
              removed before anything reaches the page. Content inside <code className="mono">foreignObject</code>{" "}
              is sanitised the same way.
            </p>
          </div>
        </div>
      </div>

      {html !== "" && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard emphasis label="Declared width" value={dims?.width ?? "—"} hint="Attribute or viewBox" />
          <StatCard label="Declared height" value={dims?.height ?? "—"} hint="Attribute or viewBox" />
          <StatCard label="Source size" value={`${bytes.toLocaleString()} B`} hint="As pasted, before cleaning" />
          <StatCard label="Elements" value={elementCount > 0 ? String(elementCount) : "—"} hint="After sanitising" />
        </div>
      )}

      <p className="wbHint">
        The file never leaves your device. It is read with the FileReader API and rendered locally. Only
        the sanitised markup is shown; the download saves that cleaned copy, not the original file.
      </p>
    </div>
  );
}
