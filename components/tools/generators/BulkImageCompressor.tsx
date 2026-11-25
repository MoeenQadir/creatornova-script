"use client";

import { useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { downloadBlob, fileToCanvas } from "../shared/canvas";
import { bulkOutputName, supportsEncode, totalSavings } from "@/lib/tools/bulkimg.logic";
import { formatBytes } from "@/lib/tools/imagekit.logic";
import { DualPane, MeterBar, SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

/**
 * Bulk Image Compressor — re-encodes many images at a chosen quality,
 * entirely on-device. Results are downloadable individually or as a ZIP.
 */
type Format = "jpeg" | "webp";

interface Compressed {
  name: string;
  before: number;
  after: number;
  blob: Blob;
  url: string;
}

export function BulkImageCompressor() {
  const [items, setItems] = useState<{ file: File; name: string }[]>([]);
  const [format, setFormat] = useState<Format>("jpeg");
  const [quality, setQuality] = useState(70);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Compressed[] | null>(null);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  function clearResults() {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
    setResults(null);
  }

  function addFiles(list: File[]) {
    setError(null);
    clearResults();
    const imgs = list.filter((f) => f.type.startsWith("image/"));
    if (imgs.length === 0) {
      setError("Only image files (PNG, JPEG, WebP) can be processed.");
      return;
    }
    setItems((prev) => [...prev, ...imgs.map((f) => ({ file: f, name: f.name }))]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
    clearResults();
  }

  function clearAll() {
    setItems([]);
    clearResults();
    setStatus(null);
    setError(null);
  }

  async function zipAndDownload(list: Compressed[], filename: string) {
    const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
    for (const r of list) entries[r.name] = [new Uint8Array(await r.blob.arrayBuffer()), { level: 0 }];
    downloadBlob(new Blob([zipSync(entries) as BlobPart], { type: "application/zip" }), filename);
  }

  async function compress() {
    if (items.length === 0) return;
    setBusy(true);
    setError(null);
    clearResults();

    if (format === "webp" && !supportsEncode("image/webp")) {
      setError("This browser cannot encode WebP. Use JPEG instead (Chrome and Edge support WebP).");
      setBusy(false);
      return;
    }

    setProgress({ done: 0, total: items.length });
    try {
      const out: { name: string; before: number; after: number; blob: Blob }[] = [];
      const taken = new Set<string>();
      for (let i = 0; i < items.length; i++) {
        setStatus(`Compressing ${items[i].name} (${i + 1} of ${items.length})…`);
        const { canvas } = await fileToCanvas(items[i].file);
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error(`Encoding failed for ${items[i].name}.`))),
            `image/${format}`,
            quality / 100,
          ),
        );
        out.push({
          name: bulkOutputName(items[i].name, format, taken, "-min"),
          before: items[i].file.size,
          after: blob.size,
          blob,
        });
        setProgress({ done: i + 1, total: items.length });
      }
      setStatus(null);
      const withUrls = out.map((item) => {
        const url = URL.createObjectURL(item.blob);
        urlsRef.current.push(url);
        return { ...item, url };
      });
      setResults(withUrls);

      if (withUrls.length === 1) {
        downloadBlob(withUrls[0].blob, withUrls[0].name);
      } else {
        await zipAndDownload(withUrls, "compressed-images.zip");
      }
    } catch (e) {
      setStatus(null);
      setError(e instanceof Error ? e.message : "Compression failed.");
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  const totals = results ? totalSavings(results.map((r) => r.before), results.map((r) => r.after)) : null;
  const queuedBytes = items.reduce((sum, item) => sum + item.file.size, 0);
  const webpOk = typeof document !== "undefined" ? supportsEncode("image/webp") : false;

  return (
    <div className="wb">
      <FileUpload
        id="bic-files"
        accept="image/*"
        label="Add images"
        hint="each pick or drop appends to the batch"
        multiple
        replace={false}
        onFiles={addFiles}
      />

      <div className="wbBar" role="toolbar" aria-label="Compression options">
        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <SegmentedControl<Format>
            options={[
              { value: "jpeg", label: "JPEG", hint: "works in every browser" },
              { value: "webp", label: "WebP", hint: "smaller, needs Chromium to encode" },
            ]}
            value={format}
            onChange={(next) => {
              if (busy) return;
              setFormat(next);
              clearResults();
            }}
            ariaLabel="Output format"
          />
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Quality</span>
          <span className="wbHint tabular-nums">{quality}</span>
        </div>
        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn wbBtnPrimary"
            onClick={() => void compress()}
            disabled={busy || items.length === 0}
          >
            <Icon name="minimize2" size={15} />{" "}
            {busy ? "Compressing…" : `Compress ${items.length || 0} image${items.length === 1 ? "" : "s"}`}
          </button>
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={clearAll}
            disabled={busy || (items.length === 0 && results === null)}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className={`wbChip ${items.length > 0 ? "wbChipOk" : ""}`}>
          {items.length} image{items.length === 1 ? "" : "s"} queued
        </span>
        <span className="wbChip">{formatBytes(queuedBytes)} total</span>
        <span className="wbChip">
          {format.toUpperCase()} · quality {quality}
        </span>
        <span className="wbChip">dimensions unchanged</span>
        {format === "webp" && !webpOk && <span className="wbChip wbChipWarn">WebP encoding unavailable here</span>}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      {progress && (
        <div className="rounded-xl border border-line bg-white p-3">
          <MeterBar
            value={(progress.done / Math.max(1, progress.total)) * 100}
            label={status ?? "Working…"}
            showValue
          />
        </div>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="image" size={14} /> Queued images
          </>
        }
        rightTitle={
          <>
            <Icon name="hardDrive" size={14} /> Batch result
          </>
        }
        leftHint={items.length > 0 ? `${items.length} file${items.length === 1 ? "" : "s"}` : "empty batch"}
        rightHint={results ? `${results.length} output file${results.length === 1 ? "" : "s"}` : "not compressed yet"}
        left={
          items.length === 0 ? (
            <div className="wbPaneBody p-3">
              <div className="wbEmpty">
                <Icon name="upload" size={22} />
                <span>Add images above to build a batch. Picks and drops append to the list.</span>
              </div>
            </div>
          ) : (
            <div className="wbPaneBody flex flex-col gap-3 p-3">
              <SliderField
                id="bic-q"
                label="Quality"
                value={quality}
                min={10}
                max={95}
                disabled={busy}
                onChange={(next) => {
                  setQuality(next);
                  clearResults();
                }}
                format={(v) => `${v}`}
                hint="Lower values shrink more but soften fine detail. 60–80 is a good everyday range."
              />

              <div className="max-h-[280px] overflow-y-auto rounded-lg border border-line">
                <ul className="divide-y divide-line">
                  {items.map((item, i) => (
                    <li key={`${item.name}-${i}`} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate text-[0.8rem] font-semibold text-ink" title={item.name}>
                          {item.name}
                        </span>
                        <span className="text-[0.72rem] tabular-nums text-muted">{formatBytes(item.file.size)}</span>
                      </span>
                      <button
                        type="button"
                        className="wbIconBtn shrink-0"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeItem(i)}
                        disabled={busy}
                      >
                        <Icon name="close" size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="wbHint">
                A fixed byte target isn’t offered: browsers can’t reliably hit an exact size, so the quality slider is the
                honest control here.
              </p>
            </div>
          )
        }
        right={
          results && totals ? (
            <div className="wbPaneBody flex flex-col gap-3 p-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <StatCard label="Before" value={formatBytes(totals.beforeTotal)} />
                <StatCard label="After" value={formatBytes(totals.afterTotal)} emphasis />
                <StatCard
                  label={totals.savedBytes >= 0 ? "Saved" : "Grew"}
                  value={`${Math.abs(totals.percent)}%`}
                  hint={
                    totals.savedBytes >= 0
                      ? formatBytes(totals.savedBytes)
                      : "no reduction at this quality"
                  }
                />
              </div>
              <MeterBar
                value={Math.max(0, Math.min(100, totals.percent))}
                tone={totals.savedBytes >= 0 ? "success" : "warning"}
                label={totals.savedBytes >= 0 ? "Smaller than the originals" : "No size saving at this setting"}
                showValue
              />
              {results.length > 1 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="wbBtn wbBtnPrimary"
                    onClick={() => void zipAndDownload(results, "compressed-images.zip")}
                  >
                    <Icon name="box" size={15} /> Download ZIP again
                  </button>
                  <span className="wbHint">The ZIP was also saved automatically.</span>
                </div>
              ) : (
                <p className="wbHint">The single compressed file was saved automatically — use the card below to save it again.</p>
              )}
            </div>
          ) : (
            <div className="wbPaneBody p-3">
              <div className="wbEmpty">
                <Icon name="hardDrive" size={22} />
                <span>Compress the batch to see total before/after sizes and per-file results.</span>
              </div>
            </div>
          )
        }
      />

      {results && results.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((r) => (
            <div key={r.name} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={r.url} alt={r.name} className="h-36 w-full bg-canvas object-contain" />
              <div className="flex flex-col gap-1 border-t border-line px-2.5 py-2">
                <span className="truncate font-mono text-[0.72rem] text-ink" title={r.name}>
                  {r.name}
                </span>
                <span className="text-[0.72rem] tabular-nums text-muted">
                  {formatBytes(r.before)} → {formatBytes(r.after)}
                </span>
                <span className="text-[0.72rem] text-muted">
                  {r.before > 0
                    ? `${Math.abs(Math.round(((r.before - r.after) / r.before) * 100))}% ${r.after <= r.before ? "smaller" : "larger"}`
                    : "—"}
                </span>
                <button
                  type="button"
                  className="wbBtn mt-1 justify-center px-2 py-1 text-[0.72rem]"
                  onClick={() => downloadBlob(r.blob, r.name)}
                >
                  <Icon name="file" size={13} /> Save file
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="wbHint">
        Every image is decoded and re-encoded in this tab. Nothing is uploaded. Compression keeps the pixel dimensions
        and only changes the encoded quality; PNG sources lose transparency when written as JPEG.
      </p>
    </div>
  );
}
