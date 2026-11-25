"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileUpload } from "../shared/FileUpload";
import {
  clampQuality,
  colorInfo,
  computeCrop,
  computeResize,
  coverSource,
  formatBytes,
  searchQualityForTarget,
  TARGET_SIZES_KB,
  FORMAT_MIME,
  samplePixel,
  type ColorInfo,
  type ImageFormat,
  type PixelSample,
  type ResizeMode,
} from "@/lib/tools/imagekit.logic";

export type ImageKitMode =
  | "resize"
  | "crop"
  | "rotate"
  | "format"
  | "compress"
  | "pick"
  | "base64";

const CROP_ASPECTS = ["free", "1:1", "4:5", "4:3", "3:2", "16:9", "9:16"] as const;
type CropAspect = (typeof CROP_ASPECTS)[number];
const ASPECT_RATIOS: Record<CropAspect, number | null> = {
  free: null,
  "1:1": 1,
  "4:5": 4 / 5,
  "4:3": 4 / 3,
  "3:2": 3 / 2,
  "16:9": 16 / 9,
  "9:16": 9 / 16,
};

/** Keeps an angle in the slider's range, -180 to 180 degrees. */
function wrapAngle(deg: number): number {
  const n = ((deg % 360) + 360) % 360;
  return n > 180 ? n - 360 : n;
}

/** Lowest JPEG/WebP quality that still looks clean on a photo; below it we shrink pixels instead. */
const MIN_GOOD_QUALITY = 0.4;

/** Exact byte size of a base64 data URL payload. */
function dataUrlBytes(url: string): number {
  const comma = url.indexOf(",");
  const payload = url.length - comma - 1;
  const pad = url.endsWith("==") ? 2 : url.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((payload * 3) / 4) - pad);
}

interface Loupe {
  cssX: number;
  cssY: number;
  hex: string;
}

/**
 * Shared canvas workspace for every image tool. The source image is decoded
 * on-device; every operation runs on a <canvas> — nothing is uploaded.
 *
 * Pick mode: the image is shown full-size on a stage; clicking samples the
 * exact pixel, a magnifier loupe follows the pointer, the EyeDropper API
 * (where available) samples anywhere on screen, and the result carries the
 * full colour breakdown with tints, shades and harmonies.
 */
export function ImageKit({
  mode,
  initialFormat,
  accept = "image/*",
  hint = "PNG, JPEG or WebP",
}: {
  mode: ImageKitMode;
  /** Output format preselected in format mode (landing pages such as PNG to JPG). */
  initialFormat?: ImageFormat;
  accept?: string;
  hint?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pickCanvasRef = useRef<HTMLCanvasElement>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement>(null);
  const pickDataRef = useRef<Uint8ClampedArray | null>(null);
  const imgRef = useRef<HTMLImageElement | ImageBitmap | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [originalBytes, setOriginalBytes] = useState(0);
  const [sourceMime, setSourceMime] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [outUrl, setOutUrl] = useState("");
  const [outName, setOutName] = useState("");
  const [outInfo, setOutInfo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const [copiedColor, setCopiedColor] = useState("");

  // resize
  const [rMode, setRMode] = useState<ResizeMode>("fitWidth");
  const [rW, setRW] = useState(800);
  const [rH, setRH] = useState(600);
  const [rLock, setRLock] = useState(true);
  const [rPct, setRPct] = useState(50);
  const [rPreset, setRPreset] = useState("");
  // crop — interactive drag box in image coordinates
  const [crop, setCrop] = useState({ x: 0, y: 0, width: 200, height: 200 });
  const [aspect, setAspect] = useState<CropAspect>("free");
  const cropDragRef = useRef<null | {
    mode: "new" | "move" | "resize";
    handle: string;
    startX: number;
    startY: number;
    orig: { x: number; y: number; width: number; height: number };
  }>(null);
  // rotate — arbitrary angle + flips
  const [angleDeg, setAngleDeg] = useState(90);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  // format + compress
  const [format, setFormat] = useState<ImageFormat>(initialFormat ?? "webp");
  const [compressFormat, setCompressFormat] = useState<ImageFormat>("jpeg");
  const [quality, setQuality] = useState(80);
  // Compress to a target size ("under 100 KB"), the way upload forms ask for it.
  const [cmpBy, setCmpBy] = useState<"quality" | "target">("quality");
  const [targetKb, setTargetKb] = useState(100);
  const [working, setWorking] = useState(false);
  const [comparePos, setComparePos] = useState(50);
  // pick
  const [picked, setPicked] = useState<{ source: string; x: number | null; y: number | null; hex: string } | null>(null);
  const [pickHistory, setPickHistory] = useState<string[]>([]);
  const [loupe, setLoupe] = useState<Loupe | null>(null);
  // base64
  const [b64, setB64] = useState("");
  const [b64Mode, setB64Mode] = useState<"dataurl" | "css" | "html" | "markdown">("dataurl");

  const canExportFormat = mode === "pick" || mode === "base64" ? false : true;
  const supportsEyedropper = typeof window !== "undefined" && "EyeDropper" in window;

  function releaseBitmap() {
    const current = imgRef.current;
    if (typeof ImageBitmap !== "undefined" && current instanceof ImageBitmap) {
      current.close();
    }
    imgRef.current = null;
  }

  function acceptDimensions(w: number, h: number) {
    setDims({ w, h });
    setCrop({ x: 0, y: 0, width: w, height: h });
    setLoaded(true);
  }

  function onFile(file: File) {
    setError(null);
    setOutUrl("");
    setB64("");
    setPicked(null);
    setPickHistory([]);
    setLoupe(null);
    pickDataRef.current = null;
    setFileName(file.name);
    setOriginalBytes(file.size);
    setSourceMime(file.type);
    setLoaded(false);
    releaseBitmap();

    // The data URL doubles as the on-page preview; for base64 mode it IS
    // the output. createImageBitmap (EXIF-safe) does the pixel decode in
    // parallel where available.
    const reader = new FileReader();
    reader.onerror = () => setError("Could not read that file.");
    reader.onload = () => {
      const src = String(reader.result);
      setSourceUrl(src);
      if (mode === "base64") {
        setB64(src);
        setOutInfo(`${formatBytes(file.size)} original · ${formatBytes(src.length)} as data URL`);
      }
      if (!imgRef.current && mode !== "base64") {
        const img = new Image();
        img.onerror = () => setError("That file could not be decoded as an image.");
        img.onload = () => {
          imgRef.current = img;
          acceptDimensions(img.naturalWidth, img.naturalHeight);
        };
        img.src = src;
      }
    };

    if (mode === "base64") {
      reader.readAsDataURL(file);
      return;
    }

    // createImageBitmap applies the EXIF orientation before we ever draw the
    // pixels, so portrait photos taken on a phone are not silently rotated.
    if (typeof createImageBitmap === "function") {
      createImageBitmap(file, { imageOrientation: "from-image" })
        .then((bitmap) => {
          imgRef.current = bitmap;
          acceptDimensions(bitmap.width, bitmap.height);
        })
        .catch(() => {
          // reader.onload already fell back to an <img> decode.
        });
    }
    reader.readAsDataURL(file);
  }

  useEffect(() => () => releaseBitmap(), []);

  // Pick mode: draw the image onto the visible stage once and cache the
  // full-resolution pixel data for instant sampling on click.
  useEffect(() => {
    if (mode !== "pick" || !loaded || !imgRef.current) return;
    const canvas = pickCanvasRef.current;
    if (!canvas) return;
    canvas.width = dims.w;
    canvas.height = dims.h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(imgRef.current, 0, 0);
    try {
      pickDataRef.current = ctx.getImageData(0, 0, dims.w, dims.h).data;
    } catch {
      pickDataRef.current = null;
    }
  }, [mode, loaded, dims.w, dims.h]);

  const resizePreview = useMemo(() => {
    if (mode !== "resize" || !loaded) return null;
    try {
      return computeResize({ originalWidth: dims.w, originalHeight: dims.h, mode: rMode, width: rW, height: rH, percent: rPct });
    } catch {
      return null;
    }
  }, [mode, loaded, dims, rMode, rW, rH, rPct]);

  const cropPreview = useMemo(() => {
    if (mode !== "crop" || !loaded) return null;
    return computeCrop({ originalWidth: dims.w, originalHeight: dims.h, ...crop });
  }, [mode, loaded, dims, crop]);
  /* ---------- interactive crop box ---------- */

  const stageRef = useRef<HTMLDivElement>(null);

  function stagePoint(e: { clientX: number; clientY: number }): { x: number; y: number } | null {
    const stage = stageRef.current;
    if (!stage || dims.w === 0) return null;
    const rect = stage.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * dims.w,
      y: ((e.clientY - rect.top) / rect.height) * dims.h,
    };
  }

  function clampBox(box: { x: number; y: number; width: number; height: number }) {
    const width = Math.max(1, Math.min(box.width, dims.w));
    const height = Math.max(1, Math.min(box.height, dims.h));
    return {
      x: Math.max(0, Math.min(box.x, dims.w - width)),
      y: Math.max(0, Math.min(box.y, dims.h - height)),
      width,
      height,
    };
  }

  function fitAspect(
    box: { x: number; y: number; width: number; height: number },
    anchorX: "left" | "right",
    anchorY: "top" | "bottom",
  ) {
    const ratio = ASPECT_RATIOS[aspect];
    if (!ratio) return clampBox(box);
    let width = Math.min(box.width, dims.w);
    let height = width / ratio;
    if (height > dims.h) {
      height = dims.h;
      width = height * ratio;
    }
    const x = anchorX === "left" ? box.x : box.x + box.width - width;
    const y = anchorY === "top" ? box.y : box.y + box.height - height;
    return clampBox({ x, y, width, height });
  }

  function cropStageDown(e: React.PointerEvent<HTMLDivElement>) {
    if (mode !== "crop" || !loaded) return;
    const p = stagePoint(e);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const inside = p.x >= crop.x && p.x <= crop.x + crop.width && p.y >= crop.y && p.y <= crop.y + crop.height;
    if (inside) {
      cropDragRef.current = { mode: "move", handle: "", startX: p.x, startY: p.y, orig: { ...crop } };
      return;
    }
    const sx = Math.max(0, Math.min(p.x, dims.w));
    const sy = Math.max(0, Math.min(p.y, dims.h));
    cropDragRef.current = { mode: "new", handle: "se", startX: sx, startY: sy, orig: { x: sx, y: sy, width: 0, height: 0 } };
    setCrop({ x: sx, y: sy, width: 0, height: 0 });
  }

  function cropStageMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = cropDragRef.current;
    if (!drag || mode !== "crop") return;
    const p = stagePoint(e);
    if (!p) return;
    const dx = p.x - drag.startX;
    const dy = p.y - drag.startY;
    const o = drag.orig;
    if (drag.mode === "move") {
      setCrop(clampBox({ x: o.x + dx, y: o.y + dy, width: o.width, height: o.height }));
      return;
    }
    if (drag.mode === "new") {
      const box = {
        x: Math.min(drag.startX, p.x),
        y: Math.min(drag.startY, p.y),
        width: Math.abs(p.x - drag.startX),
        height: Math.abs(p.y - drag.startY),
      };
      setCrop(fitAspect(box, box.x === drag.startX ? "left" : "right", box.y === drag.startY ? "top" : "bottom"));
      return;
    }
    // resize with the anchor on the opposite side
    let x = o.x;
    let y = o.y;
    let width = o.width;
    let height = o.height;
    if (drag.handle.includes("w")) {
      x = Math.max(0, o.x + dx);
      width = o.width + (o.x - x);
    }
    if (drag.handle.includes("e")) width = Math.max(1, o.width + dx);
    if (drag.handle.includes("n")) {
      y = Math.max(0, o.y + dy);
      height = o.height + (o.y - y);
    }
    if (drag.handle.includes("s")) height = Math.max(1, o.height + dy);
    const anchorX = drag.handle.includes("w") ? "right" : "left";
    const anchorY = drag.handle.includes("n") ? "bottom" : "top";
    setCrop(fitAspect({ x, y, width, height }, anchorX, anchorY));
  }

  function cropStageUp() {
    cropDragRef.current = null;
  }

  function cropHandleDown(e: React.PointerEvent<HTMLSpanElement>, handle: string) {
    if (mode !== "crop") return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget.parentElement?.parentElement as HTMLDivElement)?.setPointerCapture?.(e.pointerId);
    const p = stagePoint(e);
    if (!p) return;
    cropDragRef.current = { mode: "resize", handle, startX: p.x, startY: p.y, orig: { ...crop } };
  }

  /* ---------- live rotate / resize previews ---------- */

  const rotPrevRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (mode !== "rotate" || !loaded || !imgRef.current) return;
    const c = rotPrevRef.current;
    if (!c) return;
    const rad = (angleDeg * Math.PI) / 180;
    const w = Math.round(dims.w * Math.abs(Math.cos(rad)) + dims.h * Math.abs(Math.sin(rad)));
    const h = Math.round(dims.w * Math.abs(Math.sin(rad)) + dims.h * Math.cos(rad));
    const scale = Math.min(1, 360 / Math.max(w, h, 1));
    c.width = Math.max(1, Math.round(w * scale));
    c.height = Math.max(1, Math.round(h * scale));
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(rad);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(imgRef.current, (-dims.w / 2) * scale, (-dims.h / 2) * scale, dims.w * scale, dims.h * scale);
    ctx.restore();
  }, [mode, loaded, angleDeg, flipH, flipV, dims]);

  const rsPrevRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (mode !== "resize" || !loaded || !imgRef.current || !resizePreview) return;
    const c = rsPrevRef.current;
    if (!c) return;
    const scale = Math.min(1, 360 / Math.max(resizePreview.width, resizePreview.height, 1));
    c.width = Math.max(1, Math.round(resizePreview.width * scale));
    c.height = Math.max(1, Math.round(resizePreview.height * scale));
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    if (rMode === "cover") {
      const src = coverSource(dims.w, dims.h, resizePreview.width, resizePreview.height);
      ctx.drawImage(imgRef.current, src.sx, src.sy, src.sw, src.sh, 0, 0, c.width, c.height);
    } else ctx.drawImage(imgRef.current, 0, 0, c.width, c.height);
  }, [mode, loaded, resizePreview, dims, rMode]);


  function canvasPoint(e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } {
    const canvas = pickCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.min(dims.w - 1, Math.max(0, Math.round((e.clientX - rect.left) * scaleX)));
    const y = Math.min(dims.h - 1, Math.max(0, Math.round((e.clientY - rect.top) * scaleY)));
    return { x, y };
  }

  function sampleAt(x: number, y: number): string | null {
    const data = pickDataRef.current;
    if (!data) return null;
    try {
      const s: PixelSample = samplePixel(data, dims.w, x, y);
      return s.hex;
    } catch {
      return null;
    }
  }

  function rememberPick(hex: string, source: string, x: number | null, y: number | null) {
    setPicked({ source, x, y, hex });
    setPickHistory((prev) => [hex, ...prev.filter((h) => h.toLowerCase() !== hex.toLowerCase())].slice(0, 12));
  }

  function pickFromCanvas(e: React.MouseEvent<HTMLCanvasElement>) {
    const { x, y } = canvasPoint(e);
    const hex = sampleAt(x, y);
    if (hex) rememberPick(hex, "image", x, y);
  }

  function moveLoupe(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = pickCanvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const { x, y } = canvasPoint(e);
    const hex = sampleAt(x, y) ?? "#000000";
    const lc = loupeCanvasRef.current;
    if (lc) {
      const lctx = lc.getContext("2d");
      if (lctx) {
        lctx.imageSmoothingEnabled = false;
        lctx.clearRect(0, 0, lc.width, lc.height);
        lctx.drawImage(img, x - 5, y - 5, 11, 11, 0, 0, lc.width, lc.height);
        lctx.strokeStyle = "#ffffff";
        lctx.lineWidth = 2;
        lctx.beginPath();
        lctx.moveTo(lc.width / 2 - 10, lc.height / 2);
        lctx.lineTo(lc.width / 2 + 10, lc.height / 2);
        lctx.moveTo(lc.width / 2, lc.height / 2 - 10);
        lctx.lineTo(lc.width / 2, lc.height / 2 + 10);
        lctx.stroke();
        lctx.strokeStyle = "#111827";
        lctx.lineWidth = 1;
        lctx.strokeRect(0.5, 0.5, lc.width - 1, lc.height - 1);
      }
    }
    const rect = canvas.getBoundingClientRect();
    setLoupe({
      cssX: Math.min(e.clientX - rect.left + 18, rect.width - 104),
      cssY: Math.min(e.clientY - rect.top + 18, rect.height - 120),
      hex,
    });
  }

  async function pickFromScreen() {
    try {
      type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };
      const ctor = (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper;
      if (!ctor) return;
      const result = await new ctor().open();
      rememberPick(result.sRGBHex, "screen", null, null);
    } catch {
      // User dismissed the eyedropper — nothing to do.
    }
  }

  async function copyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedColor(key);
      setTimeout(() => setCopiedColor(""), 1400);
    } catch {
      // Clipboard unavailable — the value stays selectable.
    }
  }

  function process() {
    const img = imgRef.current;
    setError(null);
    setCopied("");
    if (!img) return;

    const canvas = canvasRef.current ?? document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    try {
      let w = dims.w;
      let h = dims.h;

      if (mode === "resize" && resizePreview) {
        w = resizePreview.width;
        h = resizePreview.height;
      }
      if (mode === "crop" && cropPreview) {
        w = cropPreview.width;
        h = cropPreview.height;
      }
      if (mode === "rotate") {
        const rad = (angleDeg * Math.PI) / 180;
        w = Math.round(dims.w * Math.abs(Math.cos(rad)) + dims.h * Math.abs(Math.sin(rad)));
        h = Math.round(dims.w * Math.abs(Math.sin(rad)) + dims.h * Math.abs(Math.cos(rad)));
      }

      if (w * h > 100_000_000) {
        throw new Error(
          "This image is too large to process in one pass. Resize it first, then run the operation again.",
        );
      }

      // Resize, crop and rotate keep the input format. Format and compress use the chosen one.
      const keepFormat: ImageFormat = sourceMime === "image/jpeg" ? "jpeg" : sourceMime === "image/webp" ? "webp" : "png";
      const targetFormat: ImageFormat =
        mode === "compress" ? compressFormat : mode === "format" ? format : keepFormat;

      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      // JPEG has no transparency, and a rotated image needs a background for its corners.
      if (targetFormat === "jpeg" || mode === "rotate") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.imageSmoothingEnabled = true;

      if (mode === "resize") {
        ctx.imageSmoothingQuality = "high";
        if (rMode === "cover") {
          const src = coverSource(dims.w, dims.h, w, h);
          ctx.drawImage(img, src.sx, src.sy, src.sw, src.sh, 0, 0, w, h);
        } else ctx.drawImage(img, 0, 0, w, h);
      } else if (mode === "crop" && cropPreview) {
        ctx.drawImage(img, cropPreview.x, cropPreview.y, cropPreview.width, cropPreview.height, 0, 0, w, h);
      } else if (mode === "rotate") {
        const rad = (angleDeg * Math.PI) / 180;
        ctx.translate(w / 2, h / 2);
        ctx.rotate(rad);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, -dims.w / 2, -dims.h / 2);
      } else {
        // format / compress: draw at original size.
        ctx.drawImage(img, 0, 0);
      }

      let q = mode === "compress" ? clampQuality(quality) : undefined;
      const mime = FORMAT_MIME[targetFormat];
      let targetNote = "";
      if (mode === "compress" && cmpBy === "target") {
        const target = Math.max(1, targetKb) * 1000;
        const encodeSize = (quality: number) => dataUrlBytes(canvas.toDataURL(mime, quality));
        const drawAt = (scale: number) => {
          w = Math.max(16, Math.round(dims.w * scale));
          h = Math.max(16, Math.round(dims.h * scale));
          canvas.width = w;
          canvas.height = h;
          ctx.clearRect(0, 0, w, h);
          if (targetFormat === "jpeg") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, w, h);
          }
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, w, h);
        };
        // Below about quality 40 photos turn blocky. A slightly smaller image at a
        // decent quality looks better than a full-size one full of artefacts, so
        // shrink the pixels until the target fits at that quality or better.
        let scale = 1;
        let found = searchQualityForTarget(encodeSize, target);
        let best = found ? { ...found, scale } : null;
        for (let round = 0; round < 7 && !(found && found.quality >= MIN_GOOD_QUALITY); round++) {
          const guess = scale * Math.sqrt(target / encodeSize(MIN_GOOD_QUALITY + 0.05)) * 0.97;
          scale = Math.min(scale * 0.95, Math.max(scale * 0.3, guess));
          if (dims.w * scale < 16 || dims.h * scale < 16) break;
          drawAt(scale);
          found = searchQualityForTarget(encodeSize, target);
          if (found && (!best || found.quality >= MIN_GOOD_QUALITY || found.quality > best.quality)) best = { ...found, scale };
        }
        if (!best) throw new Error("This image cannot get that small. Try a larger target size.");
        if (scale !== best.scale) drawAt(best.scale);
        q = best.quality;
        targetNote =
          w !== dims.w
            ? ` · fits under ${targetKb} KB, resized from ${dims.w}×${dims.h} to stay sharp`
            : ` · fits under ${targetKb} KB at full size`;
      }
      const url = canvas.toDataURL(mime, q);
      const actualMime = url.slice(5, url.indexOf(";"));
      const actualExt =
        actualMime === "image/jpeg" ? "jpg" : (actualMime.split("/")[1] || "png");
      const bytes = dataUrlBytes(url);
      const change =
        originalBytes > 0
          ? bytes <= originalBytes
            ? ` · ${Math.round(((originalBytes - bytes) / originalBytes) * 100)}% smaller`
            : ` · ${Math.round(((bytes - originalBytes) / originalBytes) * 100)}% larger`
          : "";
      const base = (fileName ?? "image").replace(/\.[^.]+$/, "");

      setOutUrl(url);
      setOutName(
        mode === "compress"
          ? `${base}-compressed.${actualExt}`
          : `${base}-${mode === "format" ? "converted" : mode}.${actualExt}`,
      );
      setOutInfo(
        `${w}×${h} · ${actualExt.toUpperCase()}${mode === "compress" ? ` q${Math.round((q ?? 0) * 100)}` : ""} · ${formatBytes(bytes)}${change}${targetNote}` +
          (actualMime !== mime
            ? ` · your browser cannot encode ${targetFormat.toUpperCase()}, so it produced ${actualExt.toUpperCase()} instead`
            : ""),
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function copyB64() {
    try {
      await navigator.clipboard.writeText(b64);
      setCopied("b64");
      setTimeout(() => setCopied(""), 1500);
    } catch {
      // Clipboard unavailable — data URL stays selectable.
    }
  }

  function download() {
    const a = document.createElement("a");
    a.download = outName;
    a.href = outUrl;
    a.click();
  }

  /* ---------- colour result panel ---------- */

  function ColorRow({ label, value }: { label: string; value: string }) {
    return (
      <div className="colorRow">
        <span className="colorRowLabel">{label}</span>
        <code className="colorRowValue">{value}</code>
        <button
          type="button"
          className="btn btnSecondary colorCopyBtn"
          onClick={() => copyText(value, label)}
          aria-label={`Copy ${label} value`}
        >
          {copiedColor === label ? "Copied" : "Copy"}
        </button>
      </div>
    );
  }

  function Swatch({ hex, onClick, title }: { hex: string; onClick?: () => void; title?: string }) {
    const info = colorInfo(hex);
    return (
      <button
        type="button"
        className="swatch"
        style={{ background: hex, color: info.textOn }}
        onClick={onClick}
        title={title ?? hex}
        aria-label={`Colour ${hex}${onClick ? " — pick it" : ""}`}
      >
        {hex}
      </button>
    );
  }

  const info: ColorInfo | null = picked ? colorInfo(picked.hex) : null;

  return (
    <div>
      <div className="wsSplit">
      <div className="wsLeft">
      <FileUpload
        id={`img-file-${mode}`}
        accept={accept}
        label="Choose an image (stays on your device)"
        hint={hint}
        onFile={onFile}
      />
      {fileName && dims.w > 0 && (
        <p className="resultsNote">
          {fileName} — {dims.w}×{dims.h}px
        </p>
      )}

      {loaded && mode === "resize" && (
        <>
          <div className="field">
            <div className="statLabel">Live output preview</div>
            <canvas ref={rsPrevRef} className="imgPreview" />
          </div>
          <div className="field">
            <label>Social media and documents</label>
            <div className="chipRow" role="group" aria-label="Social media and document sizes">
              {[
                { id: "ig-post", label: "Instagram post", w: 1080, h: 1080 },
                { id: "ig-portrait", label: "Instagram portrait", w: 1080, h: 1350 },
                { id: "story", label: "Story / Reel / Status", w: 1080, h: 1920 },
                { id: "fb-post", label: "Facebook / link share", w: 1200, h: 630 },
                { id: "yt-thumb", label: "YouTube thumbnail", w: 1280, h: 720 },
                { id: "x-post", label: "X (Twitter) post", w: 1600, h: 900 },
                { id: "li-banner", label: "LinkedIn banner", w: 1584, h: 396 },
                { id: "dp", label: "Profile picture", w: 500, h: 500 },
                { id: "passport", label: "Passport photo 35×45 mm", w: 413, h: 531 },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip${rPreset === p.id ? " chipActive" : ""}`}
                  aria-pressed={rPreset === p.id}
                  title={`${p.w}×${p.h} px, filled edge to edge`}
                  onClick={() => {
                    setRPreset(p.id);
                    setRMode("cover");
                    setRW(p.w);
                    setRH(p.h);
                    setOutUrl("");
                  }}
                >
                  {p.label} <span className="chipHint">{p.w}×{p.h}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Screen sizes</label>
            <div className="chipRow" role="group" aria-label="Screen size presets">
              {[
                { w: 1920, h: 1080 },
                { w: 1280, h: 720 },
                { w: 800, h: 600 },
                { w: 640, h: 480 },
              ].map((p) => (
                <button
                  key={`${p.w}x${p.h}`}
                  type="button"
                  className={`chip${rPreset === `${p.w}x${p.h}` ? " chipActive" : ""}`}
                  aria-pressed={rPreset === `${p.w}x${p.h}`}
                  onClick={() => {
                    setRPreset(`${p.w}x${p.h}`);
                    setRMode("fitInside");
                    setRW(p.w);
                    setRH(p.h);
                    setOutUrl("");
                  }}
                >
                  {p.w}×{p.h}
                </button>
              ))}
              {[25, 50, 75].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className={`chip${rMode === "percent" && rPct === pct ? " chipActive" : ""}`}
                  aria-pressed={rMode === "percent" && rPct === pct}
                  onClick={() => {
                    setRPreset("");
                    setRMode("percent");
                    setRPct(pct);
                    setOutUrl("");
                  }}
                >
                  {pct}%
                </button>
              ))}
              <button
                type="button"
                className={`chip${rLock ? " chipActive" : ""}`}
                aria-pressed={rLock}
                onClick={() => setRLock((v) => !v)}
                title="Keep the original aspect ratio when one side changes"
              >
                Lock ratio
              </button>
            </div>
          </div>
          <div className="field">
            <label>Resize mode</label>
            <div className="radioRow" role="radiogroup" aria-label="Resize mode">
              <label><input type="radio" name="rs-mode" checked={rMode === "fitWidth"} onChange={() => { setRMode("fitWidth"); setRPreset(""); }} />By width</label>
              <label><input type="radio" name="rs-mode" checked={rMode === "fitHeight"} onChange={() => { setRMode("fitHeight"); setRPreset(""); }} />By height</label>
              <label><input type="radio" name="rs-mode" checked={rMode === "fitInside"} onChange={() => { setRMode("fitInside"); setRPreset(""); }} />Fit inside box</label>
              <label><input type="radio" name="rs-mode" checked={rMode === "cover"} onChange={() => setRMode("cover")} />Fill box (trim edges)</label>
              <label><input type="radio" name="rs-mode" checked={rMode === "percent"} onChange={() => { setRMode("percent"); setRPreset(""); }} />By percentage</label>
              <label><input type="radio" name="rs-mode" checked={rMode === "exact"} onChange={() => { setRMode("exact"); setRPreset(""); }} />Stretch to size</label>
            </div>
          </div>
          {rMode === "percent" && (
            <div className="field">
              <label htmlFor="rs-pct">Scale (%)</label>
              <input id="rs-pct" className="input" type="number" inputMode="numeric" min="1" max="1000" value={rPct} onChange={(e) => setRPct(Number(e.target.value))} />
            </div>
          )}
          {rMode !== "percent" && (<>
          <div className="field">
            <label htmlFor="rs-w">Width (px)</label>
            <input id="rs-w" className="input" type="number" inputMode="numeric" min="1" value={rW} onChange={(e) => { const w = Number(e.target.value); setRW(w); if (rLock && rMode !== "cover" && dims.w > 0) setRH(Math.max(1, Math.round((w * dims.h) / dims.w))); }} />
          </div>
          <div className="field">
            <label htmlFor="rs-h">Height (px)</label>
            <input id="rs-h" className="input" type="number" inputMode="numeric" min="1" value={rH} onChange={(e) => { const h = Number(e.target.value); setRH(h); if (rLock && rMode !== "cover" && dims.h > 0) setRW(Math.max(1, Math.round((h * dims.w) / dims.h))); }} />
          </div>
          </>)}
          {resizePreview && (
            <p className="resultsNote">
              Output: <strong>{resizePreview.width}×{resizePreview.height}</strong> — {resizePreview.note}
            </p>
          )}
        </>
      )}

      {loaded && mode === "crop" && (
        <>
          <div className="field">
            <label>Aspect ratio</label>
            <div className="chipRow" role="group" aria-label="Aspect ratio">
              {CROP_ASPECTS.map((a) => (
                <button
                  key={a}
                  type="button"
                  className={`chip${aspect === a ? " chipActive" : ""}`}
                  aria-pressed={aspect === a}
                  onClick={() => {
                    setAspect(a);
                    // Show the new shape straight away: the largest box of that ratio, centred.
                    const ratio = ASPECT_RATIOS[a];
                    if (ratio && dims.w > 0) {
                      const width = Math.min(dims.w, dims.h * ratio);
                      const height = width / ratio;
                      setCrop({ x: Math.round((dims.w - width) / 2), y: Math.round((dims.h - height) / 2), width: Math.round(width), height: Math.round(height) });
                    }
                  }}
                >
                  {a === "free" ? "Free" : a}
                </button>
              ))}
            </div>
          </div>
          <p className="formulaNote">
            Drag on the image to draw the crop box; drag inside it to move, use
            the corner handles to resize. Output: <strong>{cropPreview ? `${cropPreview.width}×${cropPreview.height}` : "…"}</strong>
          </p>
          <div className="statGrid">
            {(["x", "y", "width", "height"] as const).map((k) => (
              <div className="stat" key={k}>
                <label htmlFor={`cr-${k}`} className="statLabel">{k}</label>
                <input
                  id={`cr-${k}`}
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={crop[k]}
                  onChange={(e) =>
                    setCrop((prev) => {
                      const next = { ...prev, [k]: Number(e.target.value) };
                      const ratio = ASPECT_RATIOS[aspect];
                      if (ratio && (k === "width" || k === "height")) {
                        if (k === "width") next.height = Math.round(next.width / ratio);
                        else next.width = Math.round(next.height * ratio);
                      }
                      return next;
                    })
                  }
                />
              </div>
            ))}
          </div>
        </>
      )}

      {loaded && mode === "rotate" && (
        <>
          <div className="field">
            <label htmlFor="rot-angle">Angle: {angleDeg}°</label>
            <input
              id="rot-angle"
              type="range"
              min={-180}
              max={180}
              value={angleDeg}
              onChange={(e) => setAngleDeg(Number(e.target.value))}
              style={{ width: "100%" }}
            />
            <div className="chipRow" role="group" aria-label="Quick rotation">
              {[-90, -45, 0, 45, 90, 180].map((a) => (
                <button key={a} type="button" className={`chip${angleDeg === a ? " chipActive" : ""}`} aria-pressed={angleDeg === a} onClick={() => setAngleDeg(a)}>
                  {a}°
                </button>
              ))}
              <button type="button" className="chip" onClick={() => setAngleDeg((v) => wrapAngle(v + 90))}>
                Turn right 90°
              </button>
              <button type="button" className="chip" onClick={() => setAngleDeg((v) => wrapAngle(v - 90))}>
                Turn left 90°
              </button>
            </div>
          </div>
          <div className="field">
            <label>Flip</label>
            <div className="chipRow" role="group" aria-label="Flip">
              <button type="button" className={`chip${flipH ? " chipActive" : ""}`} aria-pressed={flipH} onClick={() => setFlipH((v) => !v)}>
                Flip horizontal
              </button>
              <button type="button" className={`chip${flipV ? " chipActive" : ""}`} aria-pressed={flipV} onClick={() => setFlipV((v) => !v)}>
                Flip vertical
              </button>
            </div>
          </div>
          <div className="field">
            <div className="statLabel">Live preview</div>
            <canvas ref={rotPrevRef} className="imgPreview" />
            <p className="formulaNote">
              Non-90° angles expand the canvas and fill the corners white.
            </p>
          </div>
        </>
      )}

      {loaded && (mode === "format" || mode === "compress") && (
        <>
          {mode === "format" && (
            <div className="field">
              <label>Output format</label>
              <div className="radioRow" role="radiogroup" aria-label="Format">
                <label><input type="radio" name="fmt" checked={format === "png"} onChange={() => { setFormat("png"); setOutUrl(""); }} />PNG (lossless)</label>
                <label><input type="radio" name="fmt" checked={format === "jpeg"} onChange={() => { setFormat("jpeg"); setOutUrl(""); }} />JPEG</label>
                <label><input type="radio" name="fmt" checked={format === "webp"} onChange={() => { setFormat("webp"); setOutUrl(""); }} />WebP</label>
              </div>
            </div>
          )}
          {mode === "compress" && (
            <>
              <div className="field">
                <label>Output format</label>
                <div className="radioRow" role="radiogroup" aria-label="Compression format">
                  <label><input type="radio" name="cmp-fmt" checked={compressFormat === "jpeg"} onChange={() => setCompressFormat("jpeg")} />JPEG (most compatible)</label>
                  <label><input type="radio" name="cmp-fmt" checked={compressFormat === "webp"} onChange={() => setCompressFormat("webp")} />WebP (smaller)</label>
                </div>
              </div>
              <div className="field">
                <label>How to compress</label>
                <div className="radioRow" role="radiogroup" aria-label="How to compress">
                  <label><input type="radio" name="cmp-by" checked={cmpBy === "target"} onChange={() => { setCmpBy("target"); setOutUrl(""); }} />To a file size (e.g. under 100 KB)</label>
                  <label><input type="radio" name="cmp-by" checked={cmpBy === "quality"} onChange={() => { setCmpBy("quality"); setOutUrl(""); }} />By quality</label>
                </div>
              </div>
              {cmpBy === "target" && (
                <div className="field">
                  <label htmlFor="cmp-target">Maximum file size (KB)</label>
                  <div className="chipRow" role="group" aria-label="Common size limits">
                    {TARGET_SIZES_KB.map((kb) => (
                      <button
                        key={kb}
                        type="button"
                        className={`chip${targetKb === kb ? " chipActive" : ""}`}
                        aria-pressed={targetKb === kb}
                        onClick={() => { setTargetKb(kb); setOutUrl(""); }}
                      >
                        {kb >= 1000 ? `${kb / 1000} MB` : `${kb} KB`}
                      </button>
                    ))}
                  </div>
                  <input id="cmp-target" className="input mt-2" type="number" inputMode="numeric" min="5" value={targetKb} onChange={(e) => { setTargetKb(Math.max(1, Number(e.target.value) || 0)); setOutUrl(""); }} />
                  <p className="formulaNote">
                    Handy for forms that say &ldquo;photo must be under 50 KB&rdquo;. The tool finds the best quality that fits and only shrinks the pixel size if it has to.
                    {originalBytes > 0 && targetKb * 1000 >= originalBytes ? " Your image is already smaller than this." : ""}
                  </p>
                </div>
              )}
              {cmpBy === "quality" && (<>
              <div className="field">
                <label>Quality preset</label>
                <div className="radioRow" role="radiogroup" aria-label="Quality preset">
                  {[
                    { q: 85, label: "High, 85" },
                    { q: 75, label: "Balanced, 75" },
                    { q: 60, label: "Small, 60" },
                  ].map((preset) => (
                    <label key={preset.q}>
                      <input
                        type="radio"
                        name="cmp-preset"
                        checked={quality === preset.q}
                        onChange={() => setQuality(preset.q)}
                      />
                      {preset.label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="field">
                <label htmlFor="cmp-q">Quality: {quality}</label>
                <input id="cmp-q" type="range" min={1} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} style={{ width: "100%" }} />
                <p className="formulaNote">
                  Compression re-encodes as {compressFormat === "jpeg" ? "JPEG" : "WebP"} at the chosen
                  quality: smaller files, some detail loss by design. EXIF orientation is applied
                  before encoding, and metadata (including GPS and camera details) is stripped.
                </p>
              </div>
              </>)}
            </>
          )}
        </>
      )}

      {loaded && canExportFormat && (
        <div className="btnRow">
          <button
            type="button"
            className="btn btnPrimary"
            disabled={working}
            onClick={() => {
              setWorking(true);
              // Let the button repaint before the (synchronous) encoding work.
              window.setTimeout(() => {
                process();
                setWorking(false);
              }, 30);
            }}
          >
            {working ? "Working…" : mode === "format" ? "Convert image" : mode === "compress" ? "Compress image" : mode === "resize" ? "Resize image" : "Process image"}
          </button>
        </div>
      )}

      {error && (
        <p className="errorText" role="alert">
          {error}
        </p>
      )}
      </div>

      <div className="wsRight">
      {/* Live source preview for every operating mode; crop gets an
          interactive drag stage instead of a static image. */}
      {loaded && mode === "crop" && !outUrl && (
        <div
          ref={stageRef}
          className="cropStage"
          onPointerDown={cropStageDown}
          onPointerMove={cropStageMove}
          onPointerUp={cropStageUp}
          style={{ touchAction: "none" }}
        >
          <img src={sourceUrl} alt="Crop canvas" draggable={false} className="pickCanvas" style={{ cursor: "crosshair" }} />
          <div
            className="cropBox"
            style={{
              left: `${(crop.x / dims.w) * 100}%`,
              top: `${(crop.y / dims.h) * 100}%`,
              width: `${(crop.width / dims.w) * 100}%`,
              height: `${(crop.height / dims.h) * 100}%`,
            }}
          >
            <span className="cropGrid" aria-hidden="true" />
            {["nw", "ne", "sw", "se", "n", "s", "e", "w"].map((h) => (
              <span
                key={h}
                className={`cropHandle cropHandle-${h}`}
                onPointerDown={(e) => cropHandleDown(e, h)}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      )}
      {loaded && mode !== "pick" && mode !== "crop" && !outUrl && sourceUrl && (
        <div className="result">
          <div className="statLabel">Original — {dims.w}×{dims.h}px</div>
          <img src={sourceUrl} alt="Source image preview" className="imgPreview" />
        </div>
      )}

      {outUrl && (mode === "resize" || mode === "crop" || mode === "rotate" || mode === "format") && (
        <div className="result" role="status">
          <div className="statLabel">Result</div>
          <img src={outUrl} alt="Result preview" className="imgPreview" />
          <div className="formulaNote">{outInfo}</div>
          <div className="btnRow">
            <button type="button" className="btn btnPrimary" onClick={download}>
              Download {outName.split(".").pop()?.toUpperCase()}
            </button>
            <button type="button" className="btn btnSecondary" onClick={() => setOutUrl("")}>
              Back to editing
            </button>
          </div>
        </div>
      )}

      {loaded && mode === "pick" && (
        <>
          <div className="pickStage">
            <canvas
              ref={pickCanvasRef}
              className="pickCanvas"
              onMouseDown={pickFromCanvas}
              onMouseMove={moveLoupe}
              onMouseLeave={() => setLoupe(null)}
              role="img"
              aria-label="Image. Click anywhere to pick a colour"
            />
            {loupe && (
              <div className="loupe" style={{ left: loupe.cssX, top: loupe.cssY }} aria-hidden="true">
                <canvas ref={loupeCanvasRef} width={88} height={88} />
                <span className="loupeHex">{loupe.hex}</span>
              </div>
            )}
          </div>
          <p className="formulaNote">Click anywhere on the image to pick that exact pixel.</p>
          {supportsEyedropper && (
            <div className="btnRow">
              <button type="button" className="btn btnSecondary" onClick={pickFromScreen}>
                Pick from screen (eyedropper)
              </button>
            </div>
          )}
        </>
      )}

      {mode === "pick" && info && picked && (
        <div className="result" role="status">
          <div
            className="colorHero"
            style={{ background: info.hex, color: info.textOn }}
          >
            <span className="colorHeroHex">{info.hex}</span>
            {picked.x !== null && picked.y !== null && (
              <span className="colorHeroXY">
                pixel {picked.x}, {picked.y} · {picked.source}
              </span>
            )}
          </div>
          <ColorRow label="HEX" value={info.hex} />
          <ColorRow label="RGB" value={info.rgb} />
          <ColorRow label="HSL" value={info.hsl} />
          <ColorRow label="CMYK" value={info.cmyk} />
          <div className="statLabel">Tints (toward white) and shades (toward black)</div>
          <div className="swatchRow">
            {[...info.tints].reverse().map((h) => (
              <Swatch key={h} hex={h} onClick={() => rememberPick(h, "tint", null, null)} />
            ))}
            <Swatch hex={info.hex} />
            {info.shades.map((h) => (
              <Swatch key={h} hex={h} onClick={() => rememberPick(h, "shade", null, null)} />
            ))}
          </div>
          <div className="statLabel">Harmonies</div>
          <div className="swatchRow">
            <Swatch hex={info.complementary} onClick={() => rememberPick(info.complementary, "harmony", null, null)} title={`Complementary ${info.complementary}`} />
            {info.analogous.map((h) => (
              <Swatch key={h} hex={h} onClick={() => rememberPick(h, "harmony", null, null)} title={`Analogous ${h}`} />
            ))}
            {info.triadic.map((h) => (
              <Swatch key={h} hex={h} onClick={() => rememberPick(h, "harmony", null, null)} title={`Triadic ${h}`} />
            ))}
          </div>
          {pickHistory.length > 1 && (
            <>
              <div className="statLabel">Picked this session</div>
              <div className="swatchRow">
                {pickHistory.map((h) => (
                  <Swatch key={h} hex={h} onClick={() => rememberPick(h, "history", null, null)} />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {loaded && mode === "base64" && (
        <>
          <div className="field">
            <label>Output format</label>
            <div className="chipRow" role="group" aria-label="Base64 output format">
              {([
                { id: "dataurl", label: "Data URL" },
                { id: "css", label: "CSS" },
                { id: "html", label: "HTML" },
                { id: "markdown", label: "Markdown" },
              ] as const).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className={`chip${b64Mode === o.id ? " chipActive" : ""}`}
                  aria-pressed={b64Mode === o.id}
                  onClick={() => setB64Mode(o.id)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="b64-out">Encoded image</label>
            <textarea
              id="b64-out"
              className="textarea mono"
              rows={6}
              readOnly
              value={
                b64Mode === "css"
                  ? `background-image: url("${b64}");`
                  : b64Mode === "html"
                    ? `<img src="${b64}" alt="">`
                    : b64Mode === "markdown"
                      ? `![image](${b64})`
                      : b64
              }
              aria-live="polite"
            />
          </div>
          {outInfo && <p className="resultsNote">{outInfo}</p>}
          <div className="btnRow">
            <button type="button" className="btn btnPrimary" onClick={copyB64}>
              {copied === "b64" ? "Copied!" : "Copy data URL"}
            </button>
          </div>
        </>
      )}

      {outUrl && mode === "compress" && (
        <>
          <div className="result" role="status">
            <div className="statLabel">Before / after — drag the slider</div>
            <div className="compareWrap">
              <img src={sourceUrl} alt="Original" className="compareImg" />
              <img
                src={outUrl}
                alt="Compressed result"
                className="compareImg compareResult"
                style={{ clipPath: `inset(0 0 0 ${comparePos}%)` }}
              />
              <div className="compareDivider" style={{ left: `${comparePos}%` }} aria-hidden="true" />
              <input
                type="range"
                className="compareRange"
                min={0}
                max={100}
                value={comparePos}
                onChange={(e) => setComparePos(Number(e.target.value))}
                aria-label="Compare original and compressed"
              />
              <span className="compareLabel compareLabelL">Original</span>
              <span className="compareLabel compareLabelR">Compressed</span>
            </div>
            <div className="formulaNote">{outInfo}</div>
          </div>
          <div className="btnRow">
            <button type="button" className="btn btnPrimary" onClick={download}>
              Download
            </button>
          </div>
        </>
      )}
      </div>
      </div>

      <p className="formulaNote">
        Decoding and processing happen on a canvas in your browser. The file is
        never uploaded. EXIF orientation is applied before resizing, cropping or
        compressing so phone photos keep their intended direction; re-encoding
        strips metadata such as GPS and camera details. Transparency is
        flattened to white for JPEG output.
      </p>
    </div>
  );
}
