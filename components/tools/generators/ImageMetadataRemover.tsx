"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { canvasToBlob, downloadBlob, fileToCanvas } from "../shared/canvas";
import { formatBytes } from "@/lib/tools/imagekit.logic";
import { DualPane, MeterBar, StatCard } from "../shared/Workbench";

/**
 * Image Metadata Remover — re-encodes pixels through a canvas, which drops
 * EXIF/GPS/maker metadata by construction. The trade-off (a fresh encode,
 * quality 92 for JPEG) is stated openly rather than hidden.
 */
interface Cleaned {
  name: string;
  before: number;
  after: number;
  blob: Blob;
}

export function ImageMetadataRemover() {
  const [name, setName] = useState<string | null>(null);
  const [src, setSrc] = useState<File | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Cleaned | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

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

  async function clean() {
    if (!src || !name) return;
    setBusy(true);
    setError(null);
    try {
      const { canvas } = await fileToCanvas(src);
      const keepPng = /\.png$/i.test(name) || src.type === "image/png";
      const blob = await canvasToBlob(canvas, keepPng ? "image/png" : "image/jpeg", keepPng ? undefined : 0.92);
      const dot = name.lastIndexOf(".");
      const outName = `${dot > 0 ? name.slice(0, dot) : name}-clean${keepPng ? ".png" : ".jpg"}`;
      downloadBlob(blob, outName);
      setResult({ name: outName, before: src.size, after: blob.size, blob });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cleaning failed.");
    } finally {
      setBusy(false);
    }
  }

  const details: [string, string][] = src
    ? [
        ["File name", name ?? src.name],
        ["MIME type", src.type || "unknown"],
        ["File size", formatBytes(src.size)],
        ["Dimensions", dims ? `${dims.w} × ${dims.h} px` : "reading…"],
        ["Last modified", new Date(src.lastModified).toLocaleString()],
        ["EXIF / GPS / camera tags", "Not exposed by the browser, removed by re-encoding"],
      ]
    : [];

  const delta = result ? result.before - result.after : 0;
  const deltaPct = result && result.before > 0 ? (delta / result.before) * 100 : 0;

  return (
    <div className="wb">
      <FileUpload
        id="imr-file"
        accept="image/*"
        label="Choose an image"
        hint="cleaned locally, never uploaded"
        onFile={onFile}
      />

      <div className="wbBar" role="toolbar" aria-label="Metadata removal actions">
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void clean()} disabled={!src || busy}>
            <Icon name="eraser" size={15} /> {busy ? "Cleaning…" : "Strip metadata & download"}
          </button>
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <span className="wbHint">
            {src && (/\.png$/i.test(src.name) || src.type === "image/png") ? "PNG, lossless" : "JPEG, quality 92"}
          </span>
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
            <span className="wbChip">{formatBytes(src.size)}</span>
            <span className="wbChip">pixels redrawn, metadata gone</span>
          </>
        ) : (
          <span className="wbChip">No image chosen yet</span>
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
            <Icon name="search" size={14} /> Detected file details
          </>
        }
        rightTitle={
          <>
            <Icon name="shield" size={14} /> Cleaned file
          </>
        }
        leftHint="what the browser can see"
        rightHint={result ? "saved automatically" : "no output yet"}
        left={
          !src ? (
            <div className="wbPaneBody p-3">
              <div className="wbEmpty">
                <Icon name="image" size={22} />
                <span>Choose an image above to inspect its visible file details.</span>
              </div>
            </div>
          ) : (
            <div className="wbPaneBody flex flex-col gap-3 p-3">
              {previewUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewUrl}
                  alt={name ? `Preview of ${name}` : "Image preview"}
                  className="max-h-[200px] w-full rounded-lg border border-line bg-canvas object-contain"
                />
              )}
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="wbTable">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {details.map(([label, value]) => (
                      <tr key={label}>
                        <td className="whitespace-nowrap text-muted">{label}</td>
                        <td className="break-words">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        }
        right={
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {!result ? (
              <div className="wbEmpty">
                <Icon name="shield" size={22} />
                <span>Strip the metadata to get a fresh file with no EXIF, GPS or camera tags.</span>
              </div>
            ) : (
              <>
                <div className="grid gap-2 sm:grid-cols-3">
                  <StatCard label="Before" value={formatBytes(result.before)} />
                  <StatCard label="After" value={formatBytes(result.after)} emphasis />
                  <StatCard
                    label={delta >= 0 ? "Saved" : "Grew"}
                    value={`${Math.abs(deltaPct).toFixed(1)}%`}
                    hint={formatBytes(Math.abs(delta))}
                  />
                </div>
                <MeterBar
                  value={Math.max(0, Math.min(100, deltaPct))}
                  tone={delta >= 0 ? "success" : "warning"}
                  label={delta >= 0 ? "Smaller than the original" : "Larger after re-encoding"}
                  showValue
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-all font-mono text-[0.76rem] text-muted">{result.name}</span>
                  <button
                    type="button"
                    className="wbBtn wbBtnPrimary"
                    onClick={() => downloadBlob(result.blob, result.name)}
                  >
                    <Icon name="file" size={15} /> Save cleaned file
                  </button>
                </div>
                <p className="wbHint">
                  All metadata is gone because the pixels were redrawn on a fresh canvas. The image keeps its
                  dimensions, but a JPEG re-encode can change fine detail slightly. Keep the original if you need a
                  bit-exact copy.
                </p>
              </>
            )}
          </div>
        }
      />

      <p className="wbHint">
        The File API does not expose EXIF, GPS or maker-note fields to a web page, so this table lists what can be seen
        (name, type, size, dimensions, modified date). The export is metadata-free by construction: a canvas carries no
        container metadata at all. Nothing is uploaded.
      </p>
    </div>
  );
}
