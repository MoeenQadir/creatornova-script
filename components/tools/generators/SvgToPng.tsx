"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "@/components/tools/shared/FileUpload";
import { canvasToBlob, downloadBlob, newCanvas } from "@/components/tools/shared/canvas";
import {
  FORMATS,
  MAX_SVG_BYTES,
  ensureNamespace,
  isSvgText,
  outputFileName,
  outputSize,
  parseSvgSize,
  type OutputFormat,
} from "@/lib/tools/svg2png.logic";
import { formatBytes } from "@/lib/tools/imagekit.logic";
import { SegmentedControl, StatCard, type SegOption } from "../shared/Workbench";

const SCALES: SegOption<string>[] = [
  { value: "1", label: "1×" },
  { value: "2", label: "2×" },
  { value: "3", label: "3×" },
  { value: "4", label: "4×" },
  { value: "width", label: "Width" },
];

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120"><rect width="240" height="120" rx="16" fill="#2563eb"/><circle cx="60" cy="60" r="32" fill="#fbbf24"/><text x="110" y="70" font-family="Arial, sans-serif" font-size="30" fill="#fff" font-weight="700">SVG</text></svg>`;

export function SvgToPng() {
  const [svg, setSvg] = useState("");
  const [fileName, setFileName] = useState("image.svg");
  const [format, setFormat] = useState<OutputFormat>("png");
  const [scale, setScale] = useState("2");
  const [width, setWidth] = useState("1024");
  const [background, setBackground] = useState("#ffffff");
  const [transparent, setTransparent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function onFile(file: File) {
    setError(null);
    setMessage(null);
    if (file.size > MAX_SVG_BYTES) {
      setError(`This SVG is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_SVG_BYTES)}.`);
      return;
    }
    const text = await file.text();
    if (!isSvgText(text)) {
      setError("This does not look like an SVG file (no <svg> element found).");
      return;
    }
    setSvg(text);
    setFileName(file.name);
  }

  const natural = useMemo(() => {
    if (!svg) return null;
    try {
      return parseSvgSize(svg);
    } catch (e) {
      return null;
    }
  }, [svg]);

  const size = useMemo(() => {
    if (!natural) return null;
    try {
      return {
        value: outputSize(natural, scale === "width" ? { kind: "width", width: Number(width) } : { kind: "scale", scale: Number(scale) }),
        error: null as string | null,
      };
    } catch (e) {
      return { value: null, error: (e as Error).message };
    }
  }, [natural, scale, width]);

  const previewUrl = useMemo(() => (svg ? URL.createObjectURL(new Blob([ensureNamespace(svg)], { type: "image/svg+xml" })) : null), [svg]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const jpegLike = format === "jpeg";
  const fmt = FORMATS.find((f) => f.value === format)!;

  async function convert() {
    if (!svg || !size?.value) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const { width: w, height: h } = size.value;
      const img = new Image();
      const url = URL.createObjectURL(new Blob([ensureNamespace(svg)], { type: "image/svg+xml;charset=utf-8" }));
      try {
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("The browser could not draw this SVG. Check that it is valid and does not rely on external files or fonts."));
          img.src = url;
        });
      } finally {
        URL.revokeObjectURL(url);
      }
      const canvas = newCanvas(w, h);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Your browser could not create a drawing canvas.");
      if (jpegLike || !transparent) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      const blob = await canvasToBlob(canvas, fmt.mime, format === "png" ? undefined : 0.92);
      downloadBlob(blob, outputFileName(fileName, fmt.ext));
      setMessage(`Saved ${outputFileName(fileName, fmt.ext)} — ${w}×${h} px, ${formatBytes(blob.size)}.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wb">
      <FileUpload id="svg-to-png" accept=".svg,image/svg+xml" label="Choose an SVG" hint="or drop it here. It is converted on your device" onFile={(f) => void onFile(f)} maxSizeBytes={MAX_SVG_BYTES} />

      <div className="wbBar" role="toolbar" aria-label="SVG conversion options">
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => { setSvg(SAMPLE_SVG); setFileName("sample.svg"); setError(null); setMessage(null); }}>
            <Icon name="flask" size={15} /> Use a sample SVG
          </button>
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Format</span>
          <select className="wbBtn appearance-none pr-2" aria-label="Output format" value={format} onChange={(e) => setFormat(e.target.value as OutputFormat)}>
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Size</span>
          <SegmentedControl options={SCALES} value={scale} onChange={setScale} ariaLabel="Output size" />
          {scale === "width" && (
            <label className="flex items-center gap-1 text-[0.85rem] font-semibold">
              <input className="input w-24 tabular-nums" type="number" min={1} max={16384} aria-label="Output width in pixels" value={width} onChange={(e) => setWidth(e.target.value)} /> px
            </label>
          )}
        </div>
        {format === "png" || format === "webp" ? (
          <div className="wbGroup">
            <label className="flex items-center gap-1.5 text-[0.85rem] font-semibold">
              <input type="checkbox" className="h-4 w-4 accent-[var(--color-action)]" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />
              Transparent background
            </label>
          </div>
        ) : null}
        {(jpegLike || !transparent) && (
          <div className="wbGroup">
            <label htmlFor="svg-bg" className="wbLabel">Background</label>
            <input id="svg-bg" type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="h-8 w-12 cursor-pointer rounded-md border border-line bg-white p-0.5" />
          </div>
        )}
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void convert()} disabled={!svg || busy || !size?.value}>
            <Icon name="image" size={15} /> {busy ? "Converting…" : `Download ${fmt.ext.toUpperCase()}`}
          </button>
        </div>
      </div>

      {error && <p className="text-[0.82rem] font-semibold text-danger" role="alert">{error}</p>}
      {size?.error && <p className="text-[0.82rem] font-semibold text-danger" role="alert">{size.error}</p>}
      {message && <p className="wbChip wbChipOk" role="status">{message}</p>}

      {svg && previewUrl ? (
        <>
          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="eye" size={14} /> Preview
              </span>
              <span className="wbHint">{fileName}</span>
            </div>
            <div
              className="wbPaneBody flex items-center justify-center p-4"
              style={{ backgroundImage: "repeating-conic-gradient(#e5e7eb 0% 25%, #ffffff 0% 50%)", backgroundSize: "16px 16px" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt={`Preview of ${fileName}`} className="max-h-72 max-w-full" style={{ background: jpegLike || !transparent ? background : undefined }} />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <StatCard label="SVG size" value={natural ? `${Math.round(natural.width)} × ${Math.round(natural.height)}` : "—"} hint={natural?.source === "default" ? "no size in the file, 300×150 assumed" : natural?.source === "viewBox" ? "taken from viewBox" : "from width/height"} />
            <StatCard emphasis label="Output size" value={size?.value ? `${size.value.width} × ${size.value.height}` : "—"} hint="pixels" />
            <StatCard label="Format" value={fmt.ext.toUpperCase()} hint={jpegLike ? "flattened onto the background colour" : transparent ? "transparency kept" : "background colour applied"} />
          </div>
        </>
      ) : (
        <div className="wbEmpty">
          <Icon name="image" size={22} />
          <span>Choose an SVG to preview it and export a PNG, JPG or WebP at any size.</span>
        </div>
      )}

      <p className="wbHint">
        SVGs are drawn by your browser, so they must be self-contained: external images, linked stylesheets and web fonts do not load while an SVG is rendered as an image, and text then falls back to a system font. Scripts never run. Maximum output is 16,384 px per side. Nothing is uploaded.
      </p>
    </div>
  );
}
