"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  DEFAULT_FILTERS,
  FILTER_LIMITS,
  FILTER_PRESETS,
  applyFilters,
  filterSizeProblem,
  isUnchanged,
  presetSettings,
  type FilterSettings,
} from "@/lib/tools/imagefilters.logic";
import { FileUpload } from "../shared/FileUpload";
import { canvasToBlob, downloadBlob, fileToCanvas, newCanvas, supportsEncode } from "../shared/canvas";
import { SegmentedControl, SliderField } from "../shared/Workbench";

const PREVIEW_SIDE = 900;

type OutFormat = "png" | "jpg" | "webp";

const SLIDERS: { key: Exclude<keyof FilterSettings, "threshold">; label: string; suffix: string }[] = [
  { key: "brightness", label: "Brightness", suffix: "%" },
  { key: "contrast", label: "Contrast", suffix: "%" },
  { key: "saturation", label: "Saturation", suffix: "%" },
  { key: "hue", label: "Hue shift", suffix: "°" },
  { key: "warmth", label: "Warmth", suffix: "" },
  { key: "grayscale", label: "Grayscale", suffix: "%" },
  { key: "sepia", label: "Sepia", suffix: "%" },
  { key: "invert", label: "Invert", suffix: "%" },
];

function downscale(src: HTMLCanvasElement, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = newCanvas(Math.max(1, Math.round(src.width * scale)), Math.max(1, Math.round(src.height * scale)));
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

function matchingPreset(s: FilterSettings): string | null {
  for (const p of FILTER_PRESETS) {
    const t = presetSettings(p.id);
    if ((Object.keys(t) as (keyof FilterSettings)[]).every((k) => t[k] === s[k])) return p.id;
  }
  return null;
}

export function ImageFilters({
  initialPreset = "original",
  inputId = "filters-file",
  emptyText = "Choose a picture, pick a look, then fine tune it with the sliders.",
  fileName = "filtered",
}: {
  initialPreset?: string;
  inputId?: string;
  emptyText?: string;
  fileName?: string;
}) {
  const [name, setName] = useState<string | null>(null);
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null);
  const [pv, setPv] = useState<HTMLCanvasElement | null>(null);
  const [settings, setSettings] = useState<FilterSettings>(() => presetSettings(initialPreset));
  const [compare, setCompare] = useState(false);
  const [format, setFormat] = useState<OutFormat>("png");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canWebp, setCanWebp] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setCanWebp(supportsEncode("image/webp"));
  }, []);

  async function onFile(file: File) {
    setError(null);
    try {
      const { canvas } = await fileToCanvas(file);
      const problem = filterSizeProblem(canvas.width, canvas.height);
      if (problem) {
        setError(problem);
        return;
      }
      setSrc(canvas);
      setPv(downscale(canvas, PREVIEW_SIDE));
      setName(file.name);
      setCompare(false);
    } catch {
      setError("This file could not be decoded as an image.");
    }
  }

  useEffect(() => {
    const c = preview.current;
    if (!pv || !c) return;
    c.width = pv.width;
    c.height = pv.height;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(pv, 0, 0);
    if (compare) return;
    const data = ctx.getImageData(0, 0, c.width, c.height);
    applyFilters(data.data, settings);
    ctx.putImageData(data, 0, 0);
  }, [pv, settings, compare]);

  function change<K extends keyof FilterSettings>(key: K, value: FilterSettings[K]) {
    setSettings((s) => ({ ...s, [key]: value }));
  }

  async function save() {
    if (!src) return;
    setBusy(true);
    setError(null);
    try {
      const out = newCanvas(src.width, src.height);
      const ctx = out.getContext("2d")!;
      if (format === "jpg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, out.width, out.height);
      }
      ctx.drawImage(src, 0, 0);
      const data = ctx.getImageData(0, 0, out.width, out.height);
      applyFilters(data.data, settings);
      ctx.putImageData(data, 0, 0);
      const mime = format === "png" ? "image/png" : format === "jpg" ? "image/jpeg" : "image/webp";
      const blob = await canvasToBlob(out, mime, format === "png" ? undefined : 0.92);
      const base = name ? name.replace(/\.[^.]+$/, "") : "image";
      downloadBlob(blob, `${base}-${fileName}.${format}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The picture could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  const active = matchingPreset(settings);
  const unchanged = isUnchanged(settings);
  const formats: { value: OutFormat; label: string }[] = [
    { value: "png", label: "PNG" },
    { value: "jpg", label: "JPG" },
    ...(canWebp ? [{ value: "webp" as OutFormat, label: "WebP" }] : []),
  ];

  return (
    <div className="wb">
      <FileUpload id={inputId} accept="image/*" label="Choose a picture" hint="JPG, PNG, WebP, GIF or BMP, edited here, never uploaded" onFile={onFile} />

      {error && (
        <p className="text-[0.85rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      {src && pv ? (
        <>
          <div className="wbBar" role="toolbar" aria-label="Looks">
            <div className="wbGroup flex flex-wrap items-center gap-2">
              <span className="wbLabel">Look</span>
              <div className="wbChips">
                {FILTER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`wbChip ${active === p.id ? "wbChipOk" : ""}`}
                    aria-pressed={active === p.id}
                    onClick={() => setSettings(presetSettings(p.id))}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="wbPane min-w-0">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="image" size={14} /> {compare ? "Original" : "Preview"}
                </span>
                <span className="wbHint">
                  {src.width} × {src.height} px
                </span>
              </div>
              <div className="wbPaneBody flex items-center justify-center p-3">
                <canvas ref={preview} className="block h-auto max-w-full rounded-md border border-line" aria-label={compare ? "Original picture" : "Filtered preview"} />
              </div>
            </div>

            <div className="wbPane min-w-0">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="palette" size={14} /> Adjust
                </span>
                <button type="button" className="wbBtn" onClick={() => setSettings({ ...DEFAULT_FILTERS })} disabled={unchanged}>
                  Reset
                </button>
              </div>
              <div className="wbPaneBody flex flex-col gap-3 p-3">
                {SLIDERS.map((s) => (
                  <SliderField
                    key={s.key}
                    id={`filter-${s.key}`}
                    label={s.label}
                    value={settings[s.key]}
                    min={FILTER_LIMITS[s.key].min}
                    max={FILTER_LIMITS[s.key].max}
                    onChange={(v) => change(s.key, v)}
                    format={(v) => `${v}${s.suffix}`}
                  />
                ))}
                <label className="flex items-center gap-2 text-[0.88rem] font-semibold">
                  <input
                    type="checkbox"
                    checked={settings.threshold !== null}
                    onChange={(e) => change("threshold", e.target.checked ? 128 : null)}
                  />
                  Pure black and white (no greys)
                </label>
                {settings.threshold !== null && (
                  <SliderField
                    id="filter-threshold"
                    label="Black and white cut-off"
                    value={settings.threshold}
                    min={1}
                    max={254}
                    onChange={(v) => change("threshold", v)}
                    hint="Pixels brighter than this turn white, the rest turn black."
                  />
                )}
              </div>
            </div>
          </div>

          <div className="wbBar" role="toolbar" aria-label="Compare and download">
            <div className="wbGroup flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-[0.88rem] font-semibold">
                <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
                Show the original
              </label>
            </div>
            <div className="wbGroup flex flex-wrap items-center gap-2">
              <span className="wbLabel">Save as</span>
              <SegmentedControl ariaLabel="File format" value={format} onChange={setFormat} options={formats} />
              <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void save()} disabled={busy}>
                <Icon name="hardDrive" size={15} /> {busy ? "Saving…" : `Download ${format.toUpperCase()}`}
              </button>
            </div>
          </div>
          {unchanged && <p className="text-[0.82rem] text-muted">No filter is applied yet, so the downloaded picture will look the same as the original.</p>}
        </>
      ) : (
        <div className="wbEmpty">
          <Icon name="image" size={22} />
          <span>{emptyText}</span>
        </div>
      )}

      <p className="wbHint">
        Every filter follows the CSS filter definitions, so the result matches what a browser draws, and it is applied at the full resolution of your picture when you download. Transparent areas stay transparent in PNG and WebP and become white in JPG. The saved file is a new image without the original camera metadata. Pictures over 60 megapixels are refused to protect your browser. Nothing is uploaded.
      </p>
    </div>
  );
}
