"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { canvasToBlob, downloadBlob, fileToCanvas, newCanvas } from "../shared/canvas";
import { formatBytes } from "@/lib/tools/imagekit.logic";
import { ColorField, DualPane, SliderField, StatCard } from "../shared/Workbench";

/**
 * Image Watermark — overlays a text watermark on a photo with position,
 * opacity, colour, size and optional diagonal tiling. Rendered on canvas,
 * fully on-device.
 */
type Pos = "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right" | "tile";

const PAD = 24;

const POS_LABEL: Record<Pos, string> = {
  center: "centred",
  "top-left": "top left",
  "top-right": "top right",
  "bottom-left": "bottom left",
  "bottom-right": "bottom right",
  tile: "tiled",
};

function drawWatermark(
  canvas: HTMLCanvasElement,
  text: string,
  opts: { size: number; opacity: number; color: string; pos: Pos; rotate: boolean },
): void {
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.globalAlpha = opts.opacity / 100;
  ctx.fillStyle = opts.color;
  ctx.font = `600 ${opts.size}px system-ui, sans-serif`;
  ctx.textBaseline = "middle";

  const m = ctx.measureText(text);

  const stamp = (x: number, y: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate((angle * Math.PI) / 180);
    ctx.fillText(text, -m.width / 2, 0);
    ctx.restore();
  };

  if (opts.pos === "tile") {
    const stepX = m.width + opts.size * 2;
    const stepY = opts.size * 4;
    const angle = opts.rotate ? -30 : 0;
    // Expand the stamp grid so rotated text still covers the corners.
    for (let y = 0; y < canvas.height + stepY; y += stepY) {
      for (let x = 0; x < canvas.width + stepX; x += stepX) {
        stamp(x + stepX / 2, y + stepY / 2, angle);
      }
    }
  } else {
    const positions: Record<Exclude<Pos, "tile">, [number, number, number]> = {
      center: [canvas.width / 2, canvas.height / 2, 0],
      "top-left": [m.width / 2 + PAD, opts.size + PAD, 0],
      "top-right": [canvas.width - m.width / 2 - PAD, opts.size + PAD, 0],
      "bottom-left": [m.width / 2 + PAD, canvas.height - opts.size - PAD, 0],
      "bottom-right": [canvas.width - m.width / 2 - PAD, canvas.height - opts.size - PAD, 0],
    };
    const [x, y, a] = positions[opts.pos];
    stamp(x, y, a);
  }
  ctx.restore();
}

export function ImageWatermark() {
  const [name, setName] = useState<string | null>(null);
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null);
  const [text, setText] = useState("© My Studio");
  const [size, setSize] = useState(48);
  const [opacity, setOpacity] = useState(50);
  const [color, setColor] = useState("#ffffff");
  const [pos, setPos] = useState<Pos>("bottom-right");
  const [rotateTile, setRotateTile] = useState(true);
  const [quality, setQuality] = useState(92);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ name: string; size: number } | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  async function onFile(file: File) {
    setError(null);
    setResult(null);
    setName(file.name);
    try {
      const { canvas } = await fileToCanvas(file);
      setSrc(canvas);
    } catch {
      setError("This file could not be decoded as an image.");
    }
  }

  // Redraw the preview whenever any control changes.
  useEffect(() => {
    if (!src || !previewRef.current) return;
    const maxW = 720;
    const scale = Math.min(1, maxW / src.width);
    const pw = Math.round(src.width * scale);
    const ph = Math.round(src.height * scale);

    const preview = previewRef.current;
    preview.width = pw;
    preview.height = ph;
    const ctx = preview.getContext("2d")!;
    ctx.drawImage(src, 0, 0, pw, ph);

    const uiScale = size * scale;
    const off = newCanvas(pw, ph);
    drawWatermark(off, text || " ", { size: uiScale, opacity, color, pos, rotate: rotateTile });
    ctx.drawImage(off, 0, 0);
  }, [src, text, size, opacity, color, pos, rotateTile]);

  async function save() {
    if (!src || !name) return;
    setBusy(true);
    setError(null);
    try {
      const out = newCanvas(src.width, src.height);
      const ctx = out.getContext("2d")!;
      ctx.drawImage(src, 0, 0);
      drawWatermark(out, text || " ", { size, opacity, color, pos, rotate: rotateTile });
      const isPng = /\.png$/i.test(name);
      const mime = isPng ? "image/png" : "image/jpeg";
      const blob = await canvasToBlob(out, mime, isPng ? undefined : quality / 100);
      const dot = name.lastIndexOf(".");
      const outName = `${dot > 0 ? name.slice(0, dot) : name}-watermarked${isPng ? ".png" : ".jpg"}`;
      downloadBlob(blob, outName);
      setResult({ name: outName, size: blob.size });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Watermarking failed.");
    } finally {
      setBusy(false);
    }
  }

  const pngSource = /\.png$/i.test(name ?? "");
  const emptyText = text.trim() === "";

  return (
    <div className="wb">
      <FileUpload
        id="iwm-file"
        accept="image/*"
        label="Choose an image"
        hint="watermarked locally, never uploaded"
        onFile={onFile}
      />

      <div className="wbBar" role="toolbar" aria-label="Watermark options">
        <div className="wbGroup">
          <span className="wbLabel">Placement</span>
          <select
            id="iwm-pos"
            className="select"
            aria-label="Watermark placement"
            value={pos}
            disabled={!src || busy}
            onChange={(e) => setPos(e.target.value as Pos)}
          >
            <option value="bottom-right">Bottom right</option>
            <option value="bottom-left">Bottom left</option>
            <option value="center">Centred</option>
            <option value="top-left">Top left</option>
            <option value="top-right">Top right</option>
            <option value="tile">Tiled (repeating)</option>
          </select>
        </div>

        <div className="wbGroup">
          <label className="wbSwitch" htmlFor="iwm-tile">
            <input
              id="iwm-tile"
              type="checkbox"
              checked={rotateTile}
              onChange={(e) => setRotateTile(e.target.checked)}
              disabled={pos !== "tile" || busy}
            />
            Diagonal tiling
          </label>
        </div>

        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn wbBtnPrimary"
            onClick={() => void save()}
            disabled={busy || !src || emptyText}
          >
            <Icon name="droplet" size={15} />
            {busy ? "Saving…" : "Apply & download"}
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className={`wbChip ${src ? "wbChipOk" : ""}`}>
          <Icon name="image" size={12} />
          <span className="max-w-[16rem] truncate" title={name ?? undefined}>
            {src ? name : "no image loaded"}
          </span>
        </span>
        <span className="wbChip">{src ? `${src.width}×${src.height} px` : "—"}</span>
        <span className="wbChip">{POS_LABEL[pos]}</span>
        <span className="wbChip">
          {size} px · {opacity}% opacity
        </span>
        <span className="wbChip">{pngSource ? "PNG · lossless export" : `JPEG · quality ${quality}`}</span>
        {pos === "tile" && <span className="wbChip">diagonal tiling {rotateTile ? "on" : "off"}</span>}
        {emptyText && <span className="wbChip wbChipWarn">watermark text is empty</span>}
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
            <Icon name="type" size={14} /> Watermark
          </>
        }
        rightTitle={
          <>
            <Icon name="eye" size={14} /> Live preview
          </>
        }
        leftHint={src ? POS_LABEL[pos] : "no image"}
        rightHint={src ? "preview at up to 720 px wide" : "waiting for a file"}
        left={
          src ? (
            <div className="wbPaneBody flex flex-col gap-3 p-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="iwm-text" className="text-[0.82rem] font-semibold text-ink">
                  Watermark text
                </label>
                <input
                  id="iwm-text"
                  className="input"
                  value={text}
                  placeholder="© Your name"
                  disabled={busy}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>

              <SliderField
                id="iwm-size"
                label="Size"
                value={size}
                min={8}
                max={160}
                disabled={busy}
                onChange={setSize}
                format={(v) => `${v} px`}
                hint="Sized in pixels of the exported image, so it keeps its proportion on every photo."
              />

              <SliderField
                id="iwm-op"
                label="Opacity"
                value={opacity}
                min={5}
                max={100}
                disabled={busy}
                onChange={setOpacity}
                format={(v) => `${v}%`}
                hint="Lower values stay readable without hiding the photo underneath."
              />

              <ColorField id="iwm-color" label="Colour" value={color} onChange={setColor} disabled={busy} />

              {pngSource ? (
                <p className="wbHint">PNG source: the export is written as lossless PNG, so there is no quality slider.</p>
              ) : (
                <SliderField
                  id="iwm-q"
                  label="JPEG quality"
                  value={quality}
                  min={60}
                  max={100}
                  disabled={busy}
                  onChange={setQuality}
                  format={(v) => `${v}`}
                  hint="Only used for JPEG exports: higher keeps more detail and makes a larger file."
                />
              )}

              <p className="wbHint">
                Placement applies to the full-resolution export; the preview is scaled down to fit this pane.
              </p>
            </div>
          ) : (
            <div className="wbPaneBody p-3">
              <div className="wbEmpty">
                <Icon name="upload" size={22} />
                <span>Choose an image above to preview the watermark and adjust its settings.</span>
              </div>
            </div>
          )
        }
        right={
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {src ? (
              <>
                <div className="flex justify-center overflow-hidden rounded-lg border border-line bg-canvas p-2">
                  <canvas ref={previewRef} className="max-w-full rounded" aria-label="Watermark preview" />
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
                      value={pngSource ? "PNG" : "JPEG"}
                      hint={pngSource ? "lossless" : `quality ${quality}`}
                    />
                  </div>
                ) : (
                  <p className="wbHint">
                    Nothing is exported yet. Apply &amp; download bakes the watermark into a new file at the original
                    resolution.
                  </p>
                )}
              </>
            ) : (
              <div className="wbEmpty">
                <Icon name="eye" size={22} />
                <span>The live preview appears here once an image is loaded.</span>
              </div>
            )}
          </div>
        }
      />

      <p className="wbHint">
        The photo is decoded, watermarked and re-encoded in this tab. Nothing is uploaded. The watermark is baked into
        the exported pixels, so keep the original if you need a clean copy. JPEG exports re-encode the image, which
        loses a little quality; PNG exports stay lossless. EXIF metadata is not carried over, and there is no undo
        history beyond changing the settings or loading another image.
      </p>
    </div>
  );
}
