"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { downloadBlob, fileToCanvas, supportsEncode } from "../shared/canvas";
import { formatBytes } from "@/lib/tools/imagekit.logic";
import { DualPane, MeterBar, SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

/**
 * WebP Converter — decodes any browser-supported image and encodes it as
 * WebP, JPEG or PNG, all locally. Encoding WebP needs Chromium-based
 * browsers (checked at runtime, stated openly when unavailable).
 */
type Format = "webp" | "jpeg" | "png";

const FORMATS: { value: Format; label: string; hint: string }[] = [
  { value: "webp", label: "WebP", hint: "usually the smallest at the same quality" },
  { value: "jpeg", label: "JPEG", hint: "universal, but no transparency" },
  { value: "png", label: "PNG", hint: "lossless and keeps transparency" },
];

interface Converted {
  name: string;
  size: number;
  orig: number;
  blob: Blob;
}

export function WebpConverter() {
  const [name, setName] = useState<string | null>(null);
  const [src, setSrc] = useState<File | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [format, setFormat] = useState<Format>("webp");
  const [quality, setQuality] = useState(85);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Converted | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  async function onFile(file: File) {
    setError(null);
    setResult(null);
    setDims(null);
    setName(file.name);
    setSrc(file);
    try {
      const { width, height } = await fileToCanvas(file);
      setDims({ w: width, h: height });
    } catch {
      setError("This file could not be decoded as an image.");
      setSrc(null);
    }
  }

  useEffect(() => {
    if (!src) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(src);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [src]);

  useEffect(() => {
    if (!result) {
      setResultUrl(null);
      return;
    }
    const url = URL.createObjectURL(result.blob);
    setResultUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  const webpEncode = typeof document !== "undefined" ? supportsEncode("image/webp") : false;

  async function convert() {
    if (!src || !name) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      if (format === "webp" && !webpEncode) {
        throw new Error("This browser cannot encode WebP. Try Chrome or Edge, or pick JPEG/PNG.");
      }
      const { canvas } = await fileToCanvas(src);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Encoding failed."))),
          `image/${format}`,
          format === "png" ? undefined : quality / 100,
        ),
      );
      const dot = name.lastIndexOf(".");
      const base = dot > 0 ? name.slice(0, dot) : name;
      const outName = `${base}.${format}`;
      downloadBlob(blob, outName);
      setResult({ name: outName, size: blob.size, orig: src.size, blob });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Conversion failed.");
    } finally {
      setBusy(false);
    }
  }

  const savedPct = result && result.orig > 0 ? ((result.orig - result.size) / result.orig) * 100 : 0;

  return (
    <div className="wb">
      <FileUpload
        id="webp-file"
        accept="image/*"
        label="Choose an image"
        hint="PNG, JPEG, WebP, GIF (first frame)…"
        onFile={onFile}
      />

      <div className="wbBar" role="toolbar" aria-label="Conversion options">
        <div className="wbGroup">
          <span className="wbLabel">Convert to</span>
          <SegmentedControl
            options={FORMATS}
            value={format}
            onChange={(next) => {
              if (busy) return;
              setFormat(next);
              setResult(null);
            }}
            ariaLabel="Target format"
          />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void convert()} disabled={!src || busy}>
            <Icon name="swap" size={15} /> {busy ? "Converting…" : `Convert to ${format.toUpperCase()}`}
          </button>
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Quality</span>
          <span className="wbHint tabular-nums">{format === "png" ? "lossless" : quality}</span>
        </div>
      </div>

      <div className="wbChips">
        {src ? (
          <>
            <span className="wbChip wbChipOk">{name}</span>
            {dims && (
              <span className="wbChip">
                {dims.w}×{dims.h} px
              </span>
            )}
            <span className="wbChip">{formatBytes(src.size)} original</span>
            <span className="wbChip">{format.toUpperCase()} output</span>
            {!webpEncode && <span className="wbChip wbChipWarn">WebP encoding unavailable in this browser</span>}
          </>
        ) : (
          <span className="wbChip">Pick an image to compare formats</span>
        )}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="image" size={14} /> Source image
          </>
        }
        rightTitle={
          <>
            <Icon name="hardDrive" size={14} /> Converted file
          </>
        }
        leftHint="stays on this device"
        rightHint={result ? "saved automatically" : "no output yet"}
        left={
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {!src ? (
              <div className="wbEmpty">
                <Icon name="image" size={22} />
                <span>Choose an image above to see its dimensions and the size difference.</span>
              </div>
            ) : (
              <>
                {previewUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={previewUrl}
                    alt={name ? `Preview of ${name}` : "Source image preview"}
                    className="max-h-[220px] w-full rounded-lg border border-line bg-canvas object-contain"
                  />
                )}
                <dl className="grid grid-cols-2 gap-2 text-[0.8rem]">
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">File</dt>
                    <dd className="break-all font-mono text-[0.76rem] text-ink">{name}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">Size</dt>
                    <dd className="tabular-nums text-ink">{formatBytes(src.size)}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">Dimensions</dt>
                    <dd className="tabular-nums text-ink">{dims ? `${dims.w} × ${dims.h} px` : "reading…"}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">Source type</dt>
                    <dd className="text-ink">{src.type || "unknown"}</dd>
                  </div>
                </dl>

                {format !== "png" ? (
                  <SliderField
                    id="webp-q"
                    label="Quality"
                    value={quality}
                    min={10}
                    max={100}
                    disabled={busy}
                    onChange={(next) => {
                      setQuality(next);
                      setResult(null);
                    }}
                    format={(v) => `${v}`}
                    hint="Higher keeps more detail; lower makes a smaller file."
                  />
                ) : (
                  <p className="wbHint">PNG output is always lossless, so no quality setting applies.</p>
                )}
              </>
            )}
          </div>
        }
        right={
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {!result ? (
              <div className="wbEmpty">
                <Icon name="hardDrive" size={22} />
                <span>Convert the image to see before/after sizes and the saved percentage.</span>
              </div>
            ) : (
              <>
                {resultUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={resultUrl}
                    alt={`Converted ${result.name}`}
                    className="max-h-[200px] w-full rounded-lg border border-line bg-canvas object-contain"
                  />
                )}
                <div className="grid gap-2 sm:grid-cols-3">
                  <StatCard label="Before" value={formatBytes(result.orig)} />
                  <StatCard label="After" value={formatBytes(result.size)} emphasis />
                  <StatCard
                    label={savedPct >= 0 ? "Saved" : "Grew"}
                    value={`${Math.abs(savedPct).toFixed(1)}%`}
                    hint={formatBytes(Math.abs(result.orig - result.size))}
                  />
                </div>
                <MeterBar
                  value={Math.max(0, Math.min(100, savedPct))}
                  tone={savedPct >= 0 ? "success" : "warning"}
                  label={savedPct >= 0 ? "Smaller than the original" : "No size saving at this setting"}
                  showValue
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-all font-mono text-[0.76rem] text-muted">{result.name}</span>
                  <button
                    type="button"
                    className="wbBtn wbBtnPrimary"
                    onClick={() => downloadBlob(result.blob, result.name)}
                  >
                    <Icon name="file" size={15} /> Save file
                  </button>
                </div>
              </>
            )}
          </div>
        }
      />

      <p className="wbHint">
        Every image is decoded and re-encoded in this tab. Nothing is uploaded. WebP encoding depends on the browser:
        Chromium-based browsers support it, while decoding works everywhere. Lossless WebP is not exposed by the canvas
        encoder, so quality 100 is the closest setting.
      </p>
    </div>
  );
}
