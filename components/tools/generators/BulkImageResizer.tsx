"use client";

import { useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { downloadBlob, fileToCanvas, newCanvas } from "../shared/canvas";
import { bulkDims, bulkOutputName, totalSavings, type BulkMode } from "@/lib/tools/bulkimg.logic";
import { formatBytes } from "@/lib/tools/imagekit.logic";
import { DualPane, MeterBar, SegmentedControl, SliderField, StatCard } from "../shared/Workbench";

/**
 * Bulk Image Resizer — resizes many images with one rule (cap the longest
 * side, or scale by percent). PNGs stay PNG, JPEGs stay JPEG, so quality
 * semantics are predictable. Output as files or one ZIP.
 */
interface Resized {
  name: string;
  dims: string;
  before: number;
  after: number;
  blob: Blob;
  url: string;
}

export function BulkImageResizer() {
  const [items, setItems] = useState<{ file: File; name: string }[]>([]);
  const [mode, setMode] = useState<BulkMode>("maxSide");
  const [value, setValue] = useState(1024);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Resized[] | null>(null);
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

  function tag(): string {
    return mode === "maxSide" ? `-w${value}` : `-${value}pc`;
  }

  async function zipAndDownload(list: Resized[], filename: string) {
    const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
    for (const r of list) entries[r.name] = [new Uint8Array(await r.blob.arrayBuffer()), { level: 0 }];
    downloadBlob(new Blob([zipSync(entries) as BlobPart], { type: "application/zip" }), filename);
  }

  async function resize() {
    if (items.length === 0) return;
    setBusy(true);
    setError(null);
    clearResults();
    setProgress({ done: 0, total: items.length });
    try {
      const out: { name: string; dims: string; before: number; after: number; blob: Blob }[] = [];
      const taken = new Set<string>();
      for (let i = 0; i < items.length; i++) {
        setStatus(`Resizing ${items[i].name} (${i + 1} of ${items.length})…`);
        const { canvas, width, height } = await fileToCanvas(items[i].file);
        const t = bulkDims(width, height, mode, value);
        const target = newCanvas(t.width, t.height);
        const ctx = target.getContext("2d")!;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(canvas, 0, 0, t.width, t.height);

        const isPng = items[i].file.type === "image/png";
        const mime = isPng ? "image/png" : "image/jpeg";
        const blob = await new Promise<Blob>((resolve, reject) =>
          target.toBlob(
            (b) => (b ? resolve(b) : reject(new Error(`Encoding failed for ${items[i].name}.`))),
            mime,
            isPng ? undefined : 0.9,
          ),
        );
        out.push({
          name: bulkOutputName(items[i].name, isPng ? "png" : "jpg", taken, tag()),
          dims: `${width}×${height} → ${t.width}×${t.height}`,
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
        await zipAndDownload(withUrls, "resized-images.zip");
      }
    } catch (e) {
      setStatus(null);
      setError(e instanceof Error ? e.message : "Resize failed.");
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  const totals = results ? totalSavings(results.map((r) => r.before), results.map((r) => r.after)) : null;
  const queuedBytes = items.reduce((sum, item) => sum + item.file.size, 0);
  const ruleLabel = mode === "maxSide" ? `longest side ≤ ${value} px` : `scale to ${value}%`;
  const sliderMax = mode === "maxSide" ? Math.max(4096, Math.ceil(value / 500) * 500) : 200;

  return (
    <div className="wb">
      <FileUpload
        id="bir-files"
        accept="image/*"
        label="Add images"
        hint="each pick or drop appends to the batch"
        multiple
        replace={false}
        onFiles={addFiles}
      />

      <div className="wbBar" role="toolbar" aria-label="Resize options">
        <div className="wbGroup">
          <span className="wbLabel">Rule</span>
          <SegmentedControl<"maxSide" | "percent">
            options={[
              { value: "maxSide", label: "Cap longest side" },
              { value: "percent", label: "Scale %" },
            ]}
            value={(mode === "percent" ? "percent" : "maxSide")}
            onChange={(next) => {
              if (busy) return;
              setMode(next);
              setValue(next === "percent" ? 50 : 1024);
              clearResults();
            }}
            ariaLabel="Resize rule"
          />
        </div>
        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn wbBtnPrimary"
            onClick={() => void resize()}
            disabled={busy || items.length === 0}
          >
            <Icon name="scale" size={15} />{" "}
            {busy ? "Resizing…" : `Resize ${items.length || 0} image${items.length === 1 ? "" : "s"}`}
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
        <span className="wbChip">{ruleLabel}</span>
        <span className="wbChip">aspect ratio preserved</span>
        <span className="wbChip">PNG stays PNG · others → JPEG</span>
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
            <Icon name="chart" size={14} /> Batch result
          </>
        }
        leftHint={items.length > 0 ? `${items.length} file${items.length === 1 ? "" : "s"}` : "empty batch"}
        rightHint={results ? `${results.length} output file${results.length === 1 ? "" : "s"}` : "not resized yet"}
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
              <div className="flex flex-col gap-1">
                <label htmlFor="bir-value" className="text-[0.82rem] font-semibold text-ink">
                  {mode === "maxSide" ? "Longest side (px)" : "Scale percent (1–200)"}
                </label>
                <input
                  id="bir-value"
                  className="input tabular-nums"
                  type="number"
                  inputMode="numeric"
                  min={mode === "maxSide" ? 8 : 1}
                  max={mode === "maxSide" ? 10000 : 200}
                  value={value}
                  disabled={busy}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    if (!Number.isFinite(next)) return;
                    setValue(Math.min(mode === "maxSide" ? 10000 : 200, Math.max(mode === "maxSide" ? 8 : 1, next)));
                    clearResults();
                  }}
                />
              </div>

              <SliderField
                id="bir-slider"
                label="Drag to adjust"
                value={value}
                min={mode === "maxSide" ? 8 : 1}
                max={sliderMax}
                step={mode === "maxSide" ? 8 : 1}
                disabled={busy}
                onChange={(next) => {
                  setValue(next);
                  clearResults();
                }}
                format={(v) => (mode === "maxSide" ? `${v} px` : `${v}%`)}
                hint={
                  mode === "maxSide"
                    ? "Caps the longest side; smaller images are left at their original size."
                    : "Below 100% shrinks, above 100% enlarges, both dimensions scale together."
                }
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
                  hint={`${results.length} file${results.length === 1 ? "" : "s"}`}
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
                  <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void zipAndDownload(results, "resized-images.zip")}>
                    <Icon name="box" size={15} /> Download ZIP again
                  </button>
                  <span className="wbHint">The ZIP was also saved automatically.</span>
                </div>
              ) : (
                <p className="wbHint">The single resized file was saved automatically — use the card below to save it again.</p>
              )}
            </div>
          ) : (
            <div className="wbPaneBody p-3">
              <div className="wbEmpty">
                <Icon name="chart" size={22} />
                <span>Resize the batch to see total before/after sizes and per-file results.</span>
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
                <span className="text-[0.72rem] text-muted">{r.dims}</span>
                <span className="text-[0.72rem] tabular-nums text-muted">
                  {formatBytes(r.before)} → {formatBytes(r.after)}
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
        Each image is decoded, resized and re-encoded on your device. Nothing is uploaded. The longest-side rule caps
        large photos and leaves smaller ones alone; the percent rule scales both dimensions and can enlarge when set
        above 100%. PNG sources stay PNG and everything else is written as JPEG at quality 0.9.
      </p>
    </div>
  );
}
