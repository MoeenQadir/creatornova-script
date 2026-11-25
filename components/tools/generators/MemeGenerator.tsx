"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { MEME_FONTS, layoutMemeText, memeFont, memeSize, type MemeFontId } from "@/lib/tools/meme.logic";
import { FileUpload } from "../shared/FileUpload";
import { canvasToBlob, downloadBlob, fileToCanvas, newCanvas } from "../shared/canvas";
import { ColorField, SegmentedControl, SliderField } from "../shared/Workbench";

interface Options {
  top: string;
  bottom: string;
  fontId: MemeFontId;
  sizePercent: number;
  fill: string;
  stroke: string;
  upper: boolean;
}

function blankCanvas(color: string): HTMLCanvasElement {
  const c = newCanvas(900, 900);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Draws the picture and both captions onto `target`, which already has the final size. */
function drawMeme(target: HTMLCanvasElement, source: HTMLCanvasElement, o: Options): void {
  const ctx = target.getContext("2d")!;
  const { width, height } = target;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  const font = memeFont(o.fontId);
  const measure = (text: string, size: number) => {
    ctx.font = `${font.weight} ${size}px ${font.stack}`;
    return ctx.measureText(text).width;
  };
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  for (const position of ["top", "bottom"] as const) {
    const raw = position === "top" ? o.top : o.bottom;
    const text = o.upper ? raw.toUpperCase() : raw;
    const layout = layoutMemeText(text, position, width, height, o.sizePercent, measure);
    if (!layout) continue;
    ctx.font = `${font.weight} ${layout.fontSize}px ${font.stack}`;
    ctx.lineWidth = Math.max(2, layout.fontSize * 0.14);
    ctx.strokeStyle = o.stroke;
    ctx.fillStyle = o.fill;
    layout.lines.forEach((line, i) => {
      const y = layout.y + i * layout.lineHeight;
      ctx.strokeText(line, width / 2, y);
      ctx.fillText(line, width / 2, y);
    });
  }
}

export function MemeGenerator() {
  const [name, setName] = useState<string | null>(null);
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null);
  const [top, setTop] = useState("WHEN THE CODE WORKS");
  const [bottom, setBottom] = useState("ON THE FIRST TRY");
  const [fontId, setFontId] = useState<MemeFontId>("impact");
  const [sizePercent, setSizePercent] = useState(10);
  const [fill, setFill] = useState("#ffffff");
  const [stroke, setStroke] = useState("#000000");
  const [upper, setUpper] = useState(true);
  const [format, setFormat] = useState<"png" | "jpg">("png");
  const [bg, setBg] = useState("#2563eb");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);

  const options: Options = useMemo(() => ({ top, bottom, fontId, sizePercent, fill, stroke, upper }), [top, bottom, fontId, sizePercent, fill, stroke, upper]);

  async function onFile(file: File) {
    setError(null);
    try {
      const { canvas } = await fileToCanvas(file);
      setSrc(canvas);
      setName(file.name);
    } catch {
      setError("This file could not be decoded as an image.");
    }
  }

  function startBlank() {
    setError(null);
    setSrc(blankCanvas(bg));
    setName("blank-canvas");
  }

  useEffect(() => {
    if (!src || !preview.current) return;
    const full = memeSize(src.width, src.height);
    const scale = Math.min(1, 720 / full.width);
    const pw = Math.max(1, Math.round(full.width * scale));
    const ph = Math.max(1, Math.round(full.height * scale));
    preview.current.width = pw;
    preview.current.height = ph;
    drawMeme(preview.current, src, options);
  }, [src, options]);

  async function save() {
    if (!src) return;
    setBusy(true);
    setError(null);
    try {
      const size = memeSize(src.width, src.height);
      const out = newCanvas(size.width, size.height);
      if (format === "jpg") {
        const ctx = out.getContext("2d")!;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, out.width, out.height);
      }
      drawMeme(out, src, options);
      const blob = await canvasToBlob(out, format === "png" ? "image/png" : "image/jpeg", format === "png" ? undefined : 0.92);
      const base = name && name !== "blank-canvas" ? name.replace(/\.[^.]+$/, "") : "meme";
      downloadBlob(blob, `${base}-meme.${format}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The meme could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wb">
      <FileUpload id="meme-file" accept="image/*" label="Choose a picture" hint="the meme is made locally, never uploaded" onFile={onFile} />

      <div className="wbBar" role="toolbar" aria-label="Meme generator actions">
        <div className="wbGroup">
          <ColorField id="meme-bg" label="Blank canvas" value={bg} onChange={setBg} />
          <button type="button" className="wbBtn" onClick={startBlank}>
            <Icon name="square" size={15} /> Use blank canvas
          </button>
        </div>
        <div className="wbGroup">
          <SegmentedControl
            ariaLabel="Download format"
            value={format}
            onChange={(v) => setFormat(v as "png" | "jpg")}
            options={[
              { value: "png", label: "PNG" },
              { value: "jpg", label: "JPG" },
            ]}
          />
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void save()} disabled={!src || busy}>
            <Icon name="image" size={15} /> {busy ? "Saving…" : "Download meme"}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-[0.85rem] text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="type" size={14} /> Captions
            </span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="meme-top" className="text-[0.82rem] font-semibold text-ink">
                Top text
              </label>
              <textarea id="meme-top" className="input min-h-[3.5rem]" value={top} onChange={(e) => setTop(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="meme-bottom" className="text-[0.82rem] font-semibold text-ink">
                Bottom text
              </label>
              <textarea id="meme-bottom" className="input min-h-[3.5rem]" value={bottom} onChange={(e) => setBottom(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="meme-font" className="text-[0.82rem] font-semibold text-ink">
                Font
              </label>
              <select id="meme-font" className="input" value={fontId} onChange={(e) => setFontId(e.target.value as MemeFontId)}>
                {MEME_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <SliderField id="meme-size" label="Text size" value={sizePercent} min={4} max={20} onChange={setSizePercent} format={(v) => `${v}% of height`} />
            <div className="flex flex-wrap gap-4">
              <ColorField id="meme-fill" label="Text" value={fill} onChange={setFill} />
              <ColorField id="meme-stroke" label="Outline" value={stroke} onChange={setStroke} />
            </div>
            <label className="wbSwitch">
              <input type="checkbox" checked={upper} onChange={(e) => setUpper(e.target.checked)} /> Capital letters
            </label>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="eye" size={14} /> Preview
            </span>
            {src && (
              <span className="wbHint">
                {memeSize(src.width, src.height).width} × {memeSize(src.width, src.height).height} px
              </span>
            )}
          </div>
          <div className="wbPaneBody flex items-center justify-center bg-canvas p-3">
            {src ? (
              <canvas ref={preview} className="h-auto max-w-full rounded-lg border border-line" role="img" aria-label="Meme preview" />
            ) : (
              <div className="wbEmpty">
                <Icon name="image" size={22} />
                <span>Choose a picture or use a blank canvas to see your meme.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="wbHint">
        Only use pictures you have the right to share. Text is drawn with the fonts installed on your device, so the look can vary a little between phones and computers. Large photos are scaled down to 2,400 pixels on the longest side. Nothing is uploaded.
      </p>
    </div>
  );
}
