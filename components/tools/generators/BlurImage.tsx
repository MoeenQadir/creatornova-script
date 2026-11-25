"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { applyEffect, hexToRgb, imageSizeProblem, normFromPoints, type BlurMode, type NormRect } from "@/lib/tools/blurimage.logic";
import { FileUpload } from "../shared/FileUpload";
import { canvasToBlob, downloadBlob, fileToCanvas, newCanvas } from "../shared/canvas";
import { ColorField, SegmentedControl, SliderField } from "../shared/Workbench";

const PREVIEW_SIDE = 900;
const MAX_AREAS = 30;

const MODES: { value: BlurMode; label: string }[] = [
  { value: "blur", label: "Blur" },
  { value: "pixelate", label: "Pixelate" },
  { value: "box", label: "Solid box" },
];
const SCOPES: { value: "areas" | "all"; label: string }[] = [
  { value: "areas", label: "Areas I draw" },
  { value: "all", label: "Whole picture" },
];

function downscale(src: HTMLCanvasElement, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = newCanvas(Math.max(1, Math.round(src.width * scale)), Math.max(1, Math.round(src.height * scale)));
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function BlurImage() {
  const [name, setName] = useState<string | null>(null);
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null);
  const [pv, setPv] = useState<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<BlurMode>("blur");
  const [strength, setStrength] = useState(12);
  const [color, setColor] = useState("#000000");
  const [scope, setScope] = useState<"areas" | "all">("areas");
  const [areas, setAreas] = useState<NormRect[]>([]);
  const [draft, setDraft] = useState<NormRect | null>(null);
  const [format, setFormat] = useState<"png" | "jpg">("png");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  async function onFile(file: File) {
    setError(null);
    try {
      const { canvas } = await fileToCanvas(file);
      const problem = imageSizeProblem(canvas.width, canvas.height);
      if (problem) {
        setError(problem);
        return;
      }
      setSrc(canvas);
      setPv(downscale(canvas, PREVIEW_SIDE));
      setName(file.name);
      setAreas([]);
      setDraft(null);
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
    const data = ctx.getImageData(0, 0, c.width, c.height);
    applyEffect(data, { mode, strength, color: hexToRgb(color) }, scope === "all" ? null : areas);
    ctx.putImageData(data, 0, 0);
  }, [pv, mode, strength, color, scope, areas]);

  function point(e: React.PointerEvent): { x: number; y: number } {
    const box = (surface.current ?? e.currentTarget).getBoundingClientRect();
    return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
  }

  function onDown(e: React.PointerEvent<HTMLDivElement>) {
    if (scope !== "areas" || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = point(e);
    setDraft(null);
  }
  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!start.current) return;
    const p = point(e);
    setDraft(normFromPoints(start.current.x, start.current.y, p.x, p.y, 0));
  }
  function onUp(e: React.PointerEvent<HTMLDivElement>) {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const p = point(e);
    const rect = normFromPoints(s.x, s.y, p.x, p.y);
    setDraft(null);
    if (rect) setAreas((a) => (a.length >= MAX_AREAS ? a : [...a, rect]));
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
      applyEffect(data, { mode, strength, color: hexToRgb(color) }, scope === "all" ? null : areas);
      ctx.putImageData(data, 0, 0);
      const blob = await canvasToBlob(out, format === "png" ? "image/png" : "image/jpeg", format === "png" ? undefined : 0.92);
      const base = name ? name.replace(/\.[^.]+$/, "") : "image";
      downloadBlob(blob, `${base}-${mode === "box" ? "covered" : mode === "blur" ? "blurred" : "pixelated"}.${format}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The picture could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  const nothingSelected = scope === "areas" && areas.length === 0;

  return (
    <div className="wb">
      <FileUpload id="blur-file" accept="image/*" label="Choose a picture" hint="the picture is edited here, never uploaded" onFile={onFile} />

      {error && (
        <p className="text-[0.85rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      {src && pv ? (
        <>
          <div className="wbBar" role="toolbar" aria-label="Blur options">
            <div className="wbGroup">
              <span className="wbLabel">Effect</span>
              <SegmentedControl ariaLabel="Effect" value={mode} onChange={setMode} options={MODES} />
            </div>
            <div className="wbGroup">
              <span className="wbLabel">Apply to</span>
              <SegmentedControl ariaLabel="Where to apply the effect" value={scope} onChange={setScope} options={SCOPES} />
            </div>
            {mode === "box" ? (
              <div className="wbGroup">
                <ColorField id="blur-color" label="Box colour" value={color} onChange={setColor} />
              </div>
            ) : (
              <div className="wbGroup">
                <SliderField id="blur-strength" label="Strength" value={strength} min={1} max={50} onChange={setStrength} />
              </div>
            )}
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="image" size={14} /> Preview
              </span>
              <span className="wbHint">
                {src.width} × {src.height} px · {scope === "areas" ? `${areas.length} area${areas.length === 1 ? "" : "s"} selected` : "whole picture"}
              </span>
            </div>
            <div className="wbPaneBody flex flex-col items-center gap-3 p-3">
              <div ref={surface} className="relative inline-block max-w-full">
                <canvas ref={preview} className="block h-auto max-w-full rounded-md border border-line" aria-label="Blur preview" />
                <div
                  className={`absolute inset-0 select-none ${scope === "areas" ? "cursor-crosshair touch-none" : "pointer-events-none"}`}
                  onPointerDown={onDown}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={() => {
                    start.current = null;
                    setDraft(null);
                  }}
                  data-testid="blur-surface"
                >
                  {scope === "areas" &&
                    areas.map((a, i) => (
                      <span key={i} className="pointer-events-none absolute border-2 border-dashed border-action" style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%` }}>
                        <span className="absolute -top-px -left-px bg-action px-1 text-[0.65rem] leading-tight font-bold text-white">{i + 1}</span>
                      </span>
                    ))}
                  {draft && <span className="pointer-events-none absolute border-2 border-white outline outline-1 outline-black" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.w * 100}%`, height: `${draft.h * 100}%` }} />}
                </div>
              </div>
              {scope === "areas" && <p className="text-[0.82rem] text-muted">{nothingSelected ? "Drag on the picture to choose what to hide. Nothing is hidden yet." : "Drag again to add more areas."}</p>}
            </div>
          </div>

          <div className="wbBar" role="toolbar" aria-label="Areas and download">
            <div className="wbGroup">
              <button type="button" className="wbBtn" onClick={() => setAreas((a) => a.slice(0, -1))} disabled={areas.length === 0}>
                Undo last area
              </button>
              <button type="button" className="wbBtn wbBtnDanger" onClick={() => setAreas([])} disabled={areas.length === 0}>
                Clear areas
              </button>
            </div>
            <div className="wbGroup">
              <span className="wbLabel">Save as</span>
              <SegmentedControl ariaLabel="File format" value={format} onChange={setFormat} options={[{ value: "png", label: "PNG" }, { value: "jpg", label: "JPG" }]} />
              <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void save()} disabled={busy}>
                <Icon name="hardDrive" size={15} /> {busy ? "Saving…" : "Download picture"}
              </button>
            </div>
          </div>
          {nothingSelected && <p className="text-[0.82rem] text-muted">No area is selected, so the downloaded picture will be unchanged.</p>}
        </>
      ) : (
        <div className="wbEmpty">
          <Icon name="image" size={22} />
          <span>Choose a picture to blur faces, car plates, addresses or anything else you want to hide.</span>
        </div>
      )}

      <p className="wbHint">
        Blur and pixelate make details unreadable but are not always permanent: strong editing or AI tools can sometimes recover blurred text or faces, especially with a light effect. For passwords, ID numbers and other secrets, use Solid box, which replaces the pixels completely. The saved file is a new image with no metadata copied over. Pictures over 40 megapixels are refused to protect your browser. Nothing is uploaded.
      </p>
    </div>
  );
}
