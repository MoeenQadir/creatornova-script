"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { ColorField, MeterBar, SegmentedControl } from "../shared/Workbench";
import { coverSource } from "@/lib/tools/imagekit.logic";
import {
  BG_MODELS,
  fitPixels,
  maskBounds,
  maskCoverage,
  maskToRgba,
  predictMask,
  savedBgModels,
  type BgModelId,
  type BgProgress,
  type EdgeMode,
} from "@/lib/tools/bgRemove";

type Backdrop = "transparent" | "color" | "blur" | "image";

const COLORS = [
  { hex: "#ffffff", label: "White" },
  { hex: "#f3f4f6", label: "Light grey" },
  { hex: "#dbeafe", label: "Light blue" },
  { hex: "#2563eb", label: "Blue" },
  { hex: "#dc2626", label: "Red" },
  { hex: "#111827", label: "Black" },
];

const MODEL_PREF = "tn-bg-model";
const PREVIEW_MAX = 1400;

interface Source {
  img: HTMLImageElement;
  url: string;
  name: string;
  width: number;
  height: number;
}

interface Result {
  mask: Float32Array;
  size: number;
  ms: number;
  model: BgModelId;
}

function loadImage(file: File): Promise<Source> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  return img.decode().then(
    () => ({ img, url, name: file.name, width: img.naturalWidth, height: img.naturalHeight }),
    () => {
      URL.revokeObjectURL(url);
      throw new Error(
        /\.hei[cf]$/i.test(file.name)
          ? "This browser cannot open HEIC photos. Convert it to JPG first, then come back."
          : "This file could not be opened as an image. Try a JPG, PNG or WebP.",
      );
    },
  );
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Your browser could not create a drawing surface.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return [c, ctx];
}

function formatMb(bytes: number) {
  if (bytes < 1e6) return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
  return `${(bytes / 1e6).toFixed(bytes < 10e6 ? 1 : 0)} MB`;
}

export function BackgroundRemover() {
  const [source, setSource] = useState<Source | null>(null);
  const [modelId, setModelId] = useState<BgModelId>("best");
  const [saved, setSaved] = useState<BgModelId[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<BgProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [edge, setEdge] = useState<EdgeMode>("soft");
  const [backdrop, setBackdrop] = useState<Backdrop>("transparent");
  const [color, setColor] = useState("#ffffff");
  const [blur, setBlur] = useState(14);
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [trim, setTrim] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [comparePos, setComparePos] = useState(50);
  const [status, setStatus] = useState("");
  const bgInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const pref = localStorage.getItem(MODEL_PREF);
      if (pref === "best" || pref === "quick") setModelId(pref);
    } catch {
      // Storage blocked: keep the default.
    }
    void savedBgModels().then(setSaved);
  }, []);

  useEffect(() => () => { if (source) URL.revokeObjectURL(source.url); }, [source]);

  const run = useCallback(
    async (src: Source, id: BgModelId) => {
      const model = BG_MODELS[id];
      setBusy(true);
      setError(null);
      setStatus("");
      setProgress({ stage: "engine" });
      try {
        const [, ctx] = makeCanvas(model.size, model.size);
        ctx.drawImage(src.img, 0, 0, model.size, model.size);
        const rgba = ctx.getImageData(0, 0, model.size, model.size).data;
        const out = await predictMask(rgba, model, setProgress);
        setResult({ mask: out.mask, size: model.size, ms: out.ms, model: id });
        setSaved((s) => (s.includes(id) ? s : [...s, id]));
        if (maskCoverage(out.mask) < 0.005) {
          setStatus("No clear subject was found. Try the other quality setting, or a photo where the subject stands out more.");
        }
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
        setProgress(null);
      }
    },
    [],
  );

  async function onFile(file: File) {
    setError(null);
    setResult(null);
    setPreviewUrl("");
    setStatus("");
    try {
      const src = await loadImage(file);
      setSource(src);
      // Start straight away when the model is already on this device.
      if (saved.includes(modelId)) void run(src, modelId);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function pickModel(id: BgModelId) {
    setModelId(id);
    try {
      localStorage.setItem(MODEL_PREF, id);
    } catch {
      // Not remembered; fine.
    }
  }

  /** Draws the finished picture. `maxSide` limits the preview size; downloads use full size. */
  const render = useCallback(
    (maxSide: number | null, forceOpaque = false): HTMLCanvasElement | null => {
      if (!source || !result) return null;
      const full = fitPixels(source.width, source.height);
      const k = maxSide ? Math.min(1, maxSide / Math.max(full.width, full.height)) : 1;
      const W = Math.max(1, Math.round(full.width * k));
      const H = Math.max(1, Math.round(full.height * k));

      // Mask at model resolution, scaled up with smoothing so edges stay soft.
      const [maskCanvas, mctx] = makeCanvas(result.size, result.size);
      const md = mctx.createImageData(result.size, result.size);
      md.data.set(maskToRgba(result.mask, edge));
      mctx.putImageData(md, 0, 0);

      const [cut, cctx] = makeCanvas(W, H);
      cctx.drawImage(source.img, 0, 0, W, H);
      cctx.globalCompositeOperation = "destination-in";
      cctx.drawImage(maskCanvas, 0, 0, W, H);

      const [out, octx] = makeCanvas(W, H);
      const mode: Backdrop = backdrop === "transparent" && forceOpaque ? "color" : backdrop;
      if (mode === "color") {
        octx.fillStyle = backdrop === "transparent" ? "#ffffff" : color;
        octx.fillRect(0, 0, W, H);
      } else if (mode === "blur") {
        // Shrink and enlarge again: a strong, even blur that works in every browser.
        const f = Math.max(2, blur);
        const [small, sctx] = makeCanvas(Math.max(1, Math.round(W / f)), Math.max(1, Math.round(H / f)));
        sctx.drawImage(source.img, 0, 0, small.width, small.height);
        const [mid, mdx] = makeCanvas(Math.max(1, Math.round(W / Math.sqrt(f))), Math.max(1, Math.round(H / Math.sqrt(f))));
        mdx.drawImage(small, 0, 0, mid.width, mid.height);
        octx.drawImage(mid, 0, 0, W, H);
      } else if (mode === "image" && bgImage) {
        const s = coverSource(bgImage.naturalWidth, bgImage.naturalHeight, W, H);
        octx.drawImage(bgImage, s.sx, s.sy, s.sw, s.sh, 0, 0, W, H);
      }
      octx.drawImage(cut, 0, 0);

      if (!trim) return out;
      const b = maskBounds(result.mask, result.size);
      if (!b) return out;
      const pad = Math.round(Math.max(W, H) * 0.03);
      const x0 = Math.max(0, Math.floor(b.left * W) - pad);
      const y0 = Math.max(0, Math.floor(b.top * H) - pad);
      const x1 = Math.min(W, Math.ceil(b.right * W) + pad);
      const y1 = Math.min(H, Math.ceil(b.bottom * H) + pad);
      const [trimmed, tctx] = makeCanvas(x1 - x0, y1 - y0);
      tctx.drawImage(out, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
      return trimmed;
    },
    [source, result, edge, backdrop, color, blur, bgImage, trim],
  );

  // Redraw the preview whenever a setting changes.
  useEffect(() => {
    if (!result || !source) return;
    let cancelled = false;
    let url = "";
    const canvas = render(PREVIEW_MAX);
    canvas?.toBlob((blob) => {
      if (cancelled || !blob) return;
      url = URL.createObjectURL(blob);
      setPreviewUrl(url);
    }, "image/png");
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [render, result, source]);

  const baseName = (source?.name ?? "image").replace(/\.[^.]+$/, "");
  const full = source ? fitPixels(source.width, source.height) : null;

  function download(type: "png" | "jpg") {
    const canvas = render(null, type === "jpg");
    if (!canvas) return;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${baseName}-no-background.${type}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatus(`Saved ${canvas.width}×${canvas.height} ${type.toUpperCase()}, ${formatMb(blob.size)}.`);
      },
      type === "png" ? "image/png" : "image/jpeg",
      0.92,
    );
  }

  async function onBgImage(file: File | undefined) {
    if (!file) return;
    try {
      const src = await loadImage(file);
      setBgImage(src.img);
      setBackdrop("image");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const model = BG_MODELS[modelId];
  const pct =
    progress?.stage === "download" && progress.total > 0 ? (progress.loaded / progress.total) * 100 : progress?.stage === "infer" ? 100 : 0;
  const progressLabel = !progress
    ? ""
    : progress.stage === "download"
      ? `Downloading the AI model, ${formatMb(progress.loaded)} of ${formatMb(progress.total)} (only the first time)`
      : progress.stage === "engine"
        ? "Getting the engine ready…"
        : progress.stage === "model"
          ? "Loading the model…"
          : "Finding the subject…";

  return (
    <div className="wb">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
        <section className="wbPane min-w-0" aria-labelledby="bg-result-title">
          <div className="wbPaneHead">
            <span className="wbPaneTitle" id="bg-result-title">
              <Icon name="image" size={14} /> {result ? "Result" : "Your photo"}
            </span>
            {source && (
              <span className="wbHint">
                {source.width}×{source.height} px
              </span>
            )}
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {!source && (
              <FileUpload
                id="bg-file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif"
                label="Choose a photo (it stays on your device)"
                hint="JPG, PNG or WebP. People, products, pets, cars, logos."
                onFile={onFile}
              />
            )}

            {source && !result && (
              <div className="flex flex-col items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={source.url} alt="Your photo" className="max-h-[26rem] max-w-full rounded-xl border border-line object-contain" />
                {busy ? (
                  <div className="w-full max-w-md" role="status">
                    <MeterBar value={pct} label={progressLabel} />
                    {progress?.stage === "infer" && model.id === "best" && (
                      <p className="mt-1 text-[0.74rem] text-muted">On a phone or older computer this can take up to a minute. The page stays usable.</p>
                    )}
                  </div>
                ) : (
                  <button type="button" className="wbBtn wbBtnPrimary min-h-11 px-5 text-[0.95rem]" onClick={() => void run(source, modelId)}>
                    <Icon name="sparkles" size={16} /> Remove background{" "}
                    {!saved.includes(modelId) && <span className="font-normal opacity-90">({formatMb(model.bytes)} download, once)</span>}
                  </button>
                )}
              </div>
            )}

            {source && result && (
              <>
                {trim ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  previewUrl && <img src={previewUrl} alt="Photo with the background removed" className="compareImg mx-auto max-h-[32rem] w-auto rounded-xl" />
                ) : (
                  <div className="compareWrap">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={source.url} alt="Original photo" className="compareImg" />
                    {previewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={previewUrl}
                        alt="Photo with the background removed"
                        className="compareImg compareResult"
                        style={{ clipPath: `inset(0 0 0 ${comparePos}%)` }}
                      />
                    )}
                    <div className="compareDivider" style={{ left: `${comparePos}%` }} aria-hidden="true" />
                    <input
                      type="range"
                      className="compareRange"
                      min={0}
                      max={100}
                      value={comparePos}
                      onChange={(e) => setComparePos(Number(e.target.value))}
                      aria-label="Compare the original and the result"
                    />
                    <span className="compareLabel compareLabelL">Original</span>
                    <span className="compareLabel compareLabelR">Result</span>
                  </div>
                )}
                <p className="text-center text-[0.74rem] text-muted">
                  Done in {(result.ms / 1000).toFixed(1)} s with the{" "}
                  {BG_MODELS[result.model].label.toLowerCase()} model. Nothing was uploaded.
                </p>
              </>
            )}

            {error && (
              <p className="text-[0.85rem] font-semibold text-danger" role="alert">
                {error}
                {/hei[cf]/i.test(error) && (
                  <>
                    {" "}
                    <Link href="/tools/heic-to-jpg" className="underline">
                      Open HEIC to JPG
                    </Link>
                  </>
                )}
              </p>
            )}
            {status && (
              <p className="text-[0.8rem] text-muted" role="status">
                {status}
              </p>
            )}
            {source && (
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  className="wbBtn"
                  disabled={busy}
                  onClick={() => {
                    setSource(null);
                    setResult(null);
                    setPreviewUrl("");
                    setError(null);
                    setStatus("");
                  }}
                >
                  <Icon name="upload" size={14} /> Another photo
                </button>
                {result && result.model !== modelId && (
                  <button type="button" className="wbBtn" disabled={busy} onClick={() => void run(source, modelId)}>
                    Run again with {model.label.toLowerCase()}
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="wbPane min-w-0 self-start lg:sticky lg:top-24" aria-labelledby="bg-options-title">
          <div className="wbPaneHead">
            <span className="wbPaneTitle" id="bg-options-title">
              <Icon name="sparkles" size={14} /> Options
            </span>
          </div>
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Quality">
              <span className="text-[0.82rem] font-semibold text-ink">Quality</span>
              {(["best", "quick"] as const).map((id) => {
                const m = BG_MODELS[id];
                const on = modelId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={busy}
                    onClick={() => pickModel(id)}
                    className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition ${
                      on ? "border-action bg-action/10 ring-1 ring-action/30" : "border-line-strong bg-white hover:border-action"
                    }`}
                  >
                    <span className={`text-[0.85rem] font-semibold ${on ? "text-action-hover" : "text-ink"}`}>
                      {m.label}
                      {saved.includes(id) && <span className="ml-1.5 text-[0.72rem] font-normal text-ink">· saved on this device</span>}
                    </span>
                    <span className={`text-[0.74rem] leading-snug ${on ? "text-ink" : "text-muted"}`}>{m.detail}</span>
                  </button>
                );
              })}
            </div>

            <fieldset className="flex flex-col gap-2" disabled={!result}>
              <legend className="mb-1 text-[0.82rem] font-semibold text-ink">Background</legend>
              <div className="chipRow" role="group" aria-label="Background">
                {(
                  [
                    ["transparent", "Transparent"],
                    ["color", "Colour"],
                    ["blur", "Blur original"],
                    ["image", "Your image"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`chip${backdrop === id ? " chipActive" : ""}`}
                    aria-pressed={backdrop === id}
                    onClick={() => (id === "image" && !bgImage ? bgInput.current?.click() : setBackdrop(id))}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {backdrop === "color" && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Background colour">
                    {COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.label}
                        aria-label={c.label}
                        aria-pressed={color === c.hex}
                        onClick={() => setColor(c.hex)}
                        className={`size-9 rounded-full border-2 ${color === c.hex ? "border-ink ring-2 ring-action/40" : "border-white shadow-[0_0_0_1px_var(--color-line)]"}`}
                        style={{ background: c.hex }}
                      />
                    ))}
                  </div>
                  <ColorField id="bg-color" label="Any colour" value={color} onChange={setColor} />
                </div>
              )}
              {backdrop === "blur" && (
                <label className="flex flex-col gap-1 text-[0.8rem] font-semibold text-ink" htmlFor="bg-blur">
                  Blur strength
                  <input id="bg-blur" type="range" min={4} max={40} value={blur} onChange={(e) => setBlur(Number(e.target.value))} className="accent-[var(--color-action)]" />
                </label>
              )}
              {backdrop === "image" && bgImage && (
                <button type="button" className="wbBtn self-start" onClick={() => bgInput.current?.click()}>
                  <Icon name="upload" size={14} /> Change background image
                </button>
              )}
              <input
                ref={bgInput}
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label="Choose a background image"
                onChange={(e) => {
                  void onBgImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </fieldset>

            <fieldset className="flex flex-col gap-2" disabled={!result}>
              <legend className="mb-1 text-[0.82rem] font-semibold text-ink">Edges</legend>
              <SegmentedControl<EdgeMode>
                ariaLabel="Edges"
                value={edge}
                onChange={setEdge}
                options={[
                  { value: "soft", label: "Soft (hair, fur)" },
                  { value: "crisp", label: "Crisp (products)" },
                ]}
              />
              <label className="flex items-center gap-2 text-[0.8rem] text-ink">
                <input type="checkbox" checked={trim} onChange={(e) => setTrim(e.target.checked)} /> Trim empty space around the subject
              </label>
            </fieldset>

            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="wbBtn wbBtnPrimary justify-center" disabled={!result} onClick={() => download("png")}>
                  <Icon name="download" size={15} /> PNG
                </button>
                <button type="button" className="wbBtn wbBtnPrimary justify-center" disabled={!result} onClick={() => download("jpg")}>
                  <Icon name="download" size={15} /> JPG
                </button>
              </div>
              <p className="text-[0.74rem] leading-snug text-muted">
                {full
                  ? `Full size, ${full.width}×${full.height} px${full.scaled ? " (very large photos are reduced to 16 megapixels)" : ""}, free and without a watermark.`
                  : "Downloads are full size, free and without a watermark."}{" "}
                PNG keeps transparency; JPG puts it on white.
              </p>
            </div>
          </div>
        </section>
      </div>
      <p className="wbHint">
        The AI model runs inside this browser tab on your own device. Your photo is never uploaded. The model is downloaded once from Hugging Face and kept on this device.
        Models: {BG_MODELS.best.credit}. {BG_MODELS.quick.credit}.
      </p>
    </div>
  );
}
