"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { downloadBlob } from "../shared/canvas";
import { optimizeSvg } from "@/lib/tools/svgopt.logic";
import { CopyButton, MeterBar, StatCard } from "../shared/Workbench";

const EXAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Exported by an editor, full of metadata -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
     width="120" height="120" viewBox="0 0 120 120" inkscape:version="1.2" data-name="badge">
  <metadata>
    <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"></rdf:RDF>
  </metadata>
  <title>Badge</title>
  <desc>A rounded blue square</desc>
  <rect id="rect1" class="shape" x="10" y="10" width="100" height="100" rx="18" fill="#2563EB" />
  <circle id="dot" class="accent" cx="60" cy="60" r="18" fill="#ffffff" />
</svg>`;

export function SvgOptimizer() {
  const [input, setInput] = useState("");

  const { result, error } = useMemo(() => {
    if (input.trim() === "") return { result: null, error: null as string | null };
    if (!/<svg[\s>]/i.test(input)) {
      return { result: null, error: "Paste markup containing an <svg> element." };
    }
    return { result: optimizeSvg(input), error: null as string | null };
  }, [input]);

  const savedBytes = result ? Math.max(0, result.before - result.after) : 0;
  const savedPct = result && result.before > 0 ? Math.max(0, (1 - result.after / result.before) * 100) : 0;

  function download() {
    if (!result) return;
    downloadBlob(new Blob([result.svg], { type: "image/svg+xml" }), "optimized.svg");
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="SVG optimizer actions">
        <div className="wbGroup">
          <span className="wbLabel">Input</span>
          <button type="button" className="wbBtn" onClick={() => setInput(EXAMPLE)}>
            <Icon name="star" size={15} /> Load example
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={result?.svg ?? ""} label="Copy SVG" className="wbBtn wbBtnPrimary" />
          <button type="button" className="wbBtn" onClick={download} disabled={!result}>
            <Icon name="file" size={15} /> Download .svg
          </button>
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => setInput("")}
            disabled={input === ""}
          >
            <Icon name="close" size={15} /> Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        {result ? (
          <>
            <span className={`wbChip ${savedPct > 0 ? "wbChipOk" : "wbChipWarn"}`}>
              {savedPct.toFixed(1)}% smaller
            </span>
            <span className="wbChip">
              {result.before.toLocaleString()} → {result.after.toLocaleString()} bytes
            </span>
            <span className="wbChip">{savedBytes.toLocaleString()} bytes removed</span>
          </>
        ) : (
          <span className="wbChip">paste exported SVG markup to strip editor baggage</span>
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
              <Icon name="code" size={14} /> Original markup
            </span>
            <span className="wbHint">{input.length.toLocaleString()} chars</span>
          </div>
          <div className="wbPaneBody">
            <textarea
              id="svo-in"
              aria-label="SVG markup to optimize"
              className="wbArea"
              spellCheck={false}
              placeholder="<svg …></svg>"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="zap" size={14} /> Optimized
            </span>
            <span className="wbHint">{result ? `${result.after.toLocaleString()} chars` : "read-only"}</span>
          </div>
          <div className="wbPaneBody">
            {result ? (
              <textarea
                id="svo-out"
                aria-label="Optimized SVG markup"
                className="wbArea"
                readOnly
                value={result.svg}
                aria-live="polite"
              />
            ) : (
              <div className="wbEmpty">
                <Icon name="zap" size={22} />
                <span>The cleaned markup appears here as you paste.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {result && (
        <>
          <MeterBar value={savedPct} tone="success" label="Bytes saved" showValue />
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard emphasis label="Saved" value={`${savedPct.toFixed(1)}%`} hint={`${savedBytes.toLocaleString()} bytes`} />
            <StatCard label="Before" value={`${result.before.toLocaleString()} B`} hint="Original input" />
            <StatCard label="After" value={`${result.after.toLocaleString()} B`} hint="Cleaned output" />
            <StatCard
              label="Kept intact"
              value="Paths + styles"
              hint="Only non-rendering data is removed"
            />
          </div>
        </>
      )}

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="scissors" size={14} /> What this removes
          </span>
          <span className="wbHint">conservative by design</span>
        </div>
        <div className="p-3">
          <ul className="grid gap-1 text-[0.8rem] leading-snug text-muted sm:grid-cols-2">
            <li>Comments and the XML declaration</li>
            <li>metadata, title and desc blocks</li>
            <li>Inkscape and Sodipodi editor attributes</li>
            <li>Editor namespace declarations</li>
            <li>id, class and data-name attributes</li>
            <li>Repeated whitespace between elements</li>
          </ul>
          <p className="mt-2 text-[0.74rem] leading-snug text-muted">
            Paths, transforms, fills and inline styles are untouched. This is not a path-rewriting optimiser
            such as SVGO, so the drawing never changes shape. Because ids and classes are removed, check any
            external CSS or <code className="mono">url(#id)</code> reference before shipping the output.
          </p>
        </div>
      </div>

      <p className="wbHint">
        Optimisation runs locally in this tab on every keystroke; the markup is never uploaded.
      </p>
    </div>
  );
}
