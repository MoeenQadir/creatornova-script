"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { canvasToBlob, downloadBlob, newCanvas } from "../shared/canvas";
import { applyAdjustments, sharpen, type Adjustments } from "@/lib/tools/photofix.logic";
import { formatBytes } from "@/lib/tools/imagekit.logic";
import { DualPane, SliderField, StatCard } from "../shared/Workbench";

/**
 * Photo Enhancer — classical (non-AI) adjustments: brightness, contrast,
 * saturation, colour temperature and sharpening, applied to raw pixels and
 * previewed live. Runs entirely on-device.
 */
const DEFAULTS: Adjustments & { sharpenAmount: number } = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  sharpenAmount: 0,
};

export function PhotoEnhancer() {
  const [name, setName] = useState<string | null>(null);
  const [isPng, setIsPng] = useState(false);
  const sourceData = useRef<ImageData | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [adj, setAdj] = useState(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ name: string; size: number } | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  async function onFile(file: File) {
    setError(null);
    setResult(null);
    setName(file.name);
    setIsPng(/\.png$/i.test(file.name) || file.type === "image/png");
    try {
      // Decode via an image element to keep the pristine pixels for re-edits.
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("This file could not be decoded as an image."));
        img.src = url;
      });
      URL.revokeObjectURL(url);

      const canvas = newCanvas(img.naturalWidth, img.naturalHeight);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      sourceData.current = ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight);
      setDims({ w: img.naturalWidth, h: img.naturalHeight });
      setAdj(DEFAULTS);
      redraw(DEFAULTS);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this image.");
    }
  }

  /** Renders source + adjustments into the preview canvas. */
  function redraw(settings: typeof adj) {
    if (!sourceData.current || !previewRef.current) return;
    const src = sourceData.current;
    const preview = previewRef.current;
    const maxW = 720;
    const scale = Math.min(1, maxW / src.width);
    preview.width = Math.round(src.width * scale);
    preview.height = Math.round(src.height * scale);
    const ctx = preview.getContext("2d")!;
    const work = new ImageData(new Uint8ClampedArray(src.data), src.width, src.height);
    applyAdjustments(work.data, settings);
    if (settings.sharpenAmount > 0) {
      sharpen(work.data, work.width, work.height, settings.sharpenAmount);
    }
    // Put full-res result, then scale visually via CSS/canvas draw.
    const tmp = newCanvas(work.width, work.height);
    tmp.getContext("2d")!.putImageData(work, 0, 0);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(tmp, 0, 0, preview.width, preview.height);
  }

  function update(patch: Partial<typeof adj>) {
    const next = { ...adj, ...patch };
    setAdj(next);
    redraw(next);
  }

  // The preview canvas mounts together with the first decoded photo, so paint
  // it once it exists (the call inside onFile runs before that commit).
  useEffect(() => {
    if (dims) redraw(adj);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dims]);

  async function save() {
    if (!sourceData.current || !name) return;
    setBusy(true);
    setError(null);
    try {
      const work = new ImageData(
        new Uint8ClampedArray(sourceData.current.data),
        sourceData.current.width,
        sourceData.current.height,
      );
      applyAdjustments(work.data, adj);
      if (adj.sharpenAmount > 0) sharpen(work.data, work.width, work.height, adj.sharpenAmount);
      const full = newCanvas(work.width, work.height);
      full.getContext("2d")!.putImageData(work, 0, 0);
      const blob = await canvasToBlob(full, isPng ? "image/png" : "image/jpeg", isPng ? undefined : 0.92);
      const dot = name.lastIndexOf(".");
      const outName = `${dot > 0 ? name.slice(0, dot) : name}-enhanced${isPng ? ".png" : ".jpg"}`;
      downloadBlob(blob, outName);
      setResult({ name: outName, size: blob.size });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enhancement failed.");
    } finally {
      setBusy(false);
    }
  }

  const sliders: { key: keyof typeof adj; label: string; min: number; max: number }[] = [
    { key: "brightness", label: "Brightness", min: -100, max: 100 },
    { key: "contrast", label: "Contrast", min: -100, max: 100 },
    { key: "saturation", label: "Saturation", min: -100, max: 100 },
    { key: "temperature", label: "Temperature (cool ↔ warm)", min: -100, max: 100 },
    { key: "sharpenAmount", label: "Sharpen", min: 0, max: 100 },
  ];

  const values = [adj.brightness, adj.contrast, adj.saturation, adj.temperature, adj.sharpenAmount];
  const activeCount = values.filter((v) => v !== 0).length;
  const neutral = activeCount === 0;

  return (
    <div className="wb">
      <FileUpload
        id="pe-file"
        accept="image/*"
        label="Choose a photo"
        hint="adjusted locally, never uploaded"
        onFile={onFile}
      />

      <div className="wbBar" role="toolbar" aria-label="Enhancement options">
        <div className="wbGroup">
          <span className="wbLabel">Adjustments</span>
          <span className="wbHint tabular-nums">{neutral ? "neutral" : `${activeCount} of 5`}</span>
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => update(DEFAULTS)} disabled={!dims || neutral || busy}>
            <Icon name="rotateCw" size={15} /> Reset
          </button>
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void save()} disabled={busy || !dims}>
            <Icon name="zap" size={15} />
            {busy ? "Processing…" : "Apply & download"}
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className={`wbChip ${dims ? "wbChipOk" : ""}`}>
          <Icon name="image" size={12} />
          <span className="max-w-[16rem] truncate" title={name ?? undefined}>
            {dims && name ? name : "no photo loaded"}
          </span>
        </span>
        <span className="wbChip">{dims ? `${dims.w}×${dims.h} px` : "—"}</span>
        <span className={`wbChip ${neutral ? "" : "wbChipOk"}`}>
          {neutral ? "all sliders neutral" : `${activeCount} adjustment${activeCount === 1 ? "" : "s"} active`}
        </span>
        <span className="wbChip">
          {dims ? (isPng ? "PNG · lossless export" : "JPEG · quality 0.92") : "format follows the source"}
        </span>
        {adj.sharpenAmount > 0 && <span className="wbChip wbChipWarn">sharpening adds processing time</span>}
        {result && <span className="wbChip wbChipOk">exported</span>}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="palette" size={14} /> Adjustments
          </>
        }
        rightTitle={
          <>
            <Icon name="eye" size={14} /> Live preview
          </>
        }
        leftHint={neutral ? "neutral" : `${activeCount} active`}
        rightHint={dims ? "preview at up to 720 px wide" : "waiting for a file"}
        left={
          dims ? (
            <div className="wbPaneBody flex flex-col gap-3 p-3">
              {sliders.map((s) => (
                <SliderField
                  key={s.key}
                  id={`pe-${s.key}`}
                  label={s.label}
                  value={adj[s.key]}
                  min={s.min}
                  max={s.max}
                  disabled={busy}
                  onChange={(v) => update({ [s.key]: v })}
                  format={(v) => (v > 0 ? `+${v}` : `${v}`)}
                />
              ))}

              <p className="wbHint">
                Classical filters only (no AI upscaling). Sharpening uses a 3×3 unsharp kernel; large photos may take a
                moment per change.
              </p>
            </div>
          ) : (
            <div className="wbPaneBody p-3">
              <div className="wbEmpty">
                <Icon name="upload" size={22} />
                <span>Choose a photo above to preview the adjustments and tune the sliders.</span>
              </div>
            </div>
          )
        }
        right={
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {dims ? (
              <>
                <div className="flex justify-center overflow-hidden rounded-lg border border-line bg-canvas p-2">
                  <canvas ref={previewRef} className="max-w-full rounded" aria-label="Enhancement preview" />
                </div>

                {result ? (
                  <div className="grid gap-2 sm:grid-cols-3">
                    <StatCard
                      label="Saved file"
                      value={
                        <span className="block truncate text-[0.82rem]" title={result.name}>
                          {result.name}
                        </span>
                      }
                      hint="downloaded to this device"
                      copyValue={result.name}
                    />
                    <StatCard label="File size" value={formatBytes(result.size)} />
                    <StatCard
                      label="Format"
                      value={isPng ? "PNG" : "JPEG"}
                      hint={isPng ? "lossless" : "quality 0.92"}
                    />
                  </div>
                ) : (
                  <p className="wbHint">
                    Nothing is exported yet. Apply &amp; download writes the adjusted photo at its original resolution.
                  </p>
                )}
              </>
            ) : (
              <div className="wbEmpty">
                <Icon name="eye" size={22} />
                <span>The live preview appears here once a photo is loaded.</span>
              </div>
            )}
          </div>
        }
      />

      <p className="wbHint">
        The photo never leaves this tab: pixels are adjusted in-browser and re-encoded for the download. JPEG exports
        lose a little quality at quality 0.92, PNG exports stay lossless. Reset returns every slider to neutral. There
        is no undo history beyond that or loading another photo.
      </p>
    </div>
  );
}
