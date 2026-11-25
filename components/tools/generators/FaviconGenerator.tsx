"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import { Icon } from "@/components/Icons";
import { downloadBlob } from "../shared/canvas";
import { buildHeadSnippet, buildIco, buildManifest, iconFileName } from "@/lib/tools/favicon.logic";

/**
 * Favicon Generator — paints a letter, emoji or uploaded logo into every
 * icon size natively (16/32/48/180/192/512), shows them at true size, and
 * packages PNGs + a real .ico + site.webmanifest + the <head> snippet into
 * one ZIP. All drawing happens on this device.
 */

type Shape = "square" | "rounded" | "circle";
type Source = "text" | "image";

interface Style {
  shape: Shape;
  radius: number;
  bg: string;
  bg2: string;
  gradient: boolean;
  fg: string;
  accent: boolean;
  padding: number;
  font: "sans" | "serif" | "mono";
  weight: number;
}

const DEFAULT_STYLE: Style = {
  shape: "rounded",
  radius: 22,
  bg: "#14243a",
  bg2: "#2563eb",
  gradient: true,
  fg: "#ffffff",
  accent: true,
  padding: 8,
  font: "sans",
  weight: 700,
};

const SIZES = [16, 32, 48, 180, 192, 512] as const;
const FONT_FAMILY: Record<Style["font"], string> = {
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};

function roundedPath(ctx: CanvasRenderingContext2D, size: number, radius: number) {
  const r = Math.min(size / 2, Math.max(0, radius));
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(size, 0, size, size, r);
  ctx.arcTo(size, size, 0, size, r);
  ctx.arcTo(0, size, 0, 0, r);
  ctx.arcTo(0, 0, size, 0, r);
  ctx.closePath();
}

function paint(
  canvas: HTMLCanvasElement,
  size: number,
  text: string,
  style: Style,
  image: HTMLImageElement | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = size;
  canvas.height = size;
  ctx.clearRect(0, 0, size, size);

  const radius = style.shape === "circle" ? size / 2 : style.shape === "square" ? 0 : (style.radius / 100) * size;

  ctx.save();
  roundedPath(ctx, size, radius);
  ctx.clip();

  if (style.gradient) {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, style.bg);
    g.addColorStop(1, style.bg2);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = style.bg;
  }
  ctx.fillRect(0, 0, size, size);

  if (style.accent) {
    ctx.beginPath();
    ctx.arc(size * 0.79, size * 0.21, size * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = style.fg;
    ctx.globalAlpha = 0.32;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const inner = size * (1 - (style.padding / 100) * 2);

  if (image) {
    const scale = Math.max(inner / image.width, inner / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
  } else {
    const label = text.trim().slice(0, 2).toUpperCase() || "T";
    let fontSize = inner * (label.length > 1 ? 0.58 : 0.74);
    ctx.fillStyle = style.fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${style.weight} ${fontSize}px ${FONT_FAMILY[style.font]}`;
    let width = ctx.measureText(label).width;
    if (width > inner) {
      fontSize *= inner / width;
      ctx.font = `${style.weight} ${fontSize}px ${FONT_FAMILY[style.font]}`;
      width = ctx.measureText(label).width;
    }
    ctx.fillText(label, size / 2, size * 0.53, inner);
  }

  ctx.restore();
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) =>
        b
          ? b.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)))
          : reject(new Error("PNG encoding failed.")),
      "image/png",
    );
  });
}

export function FaviconGenerator() {
  const [source, setSource] = useState<Source>("text");
  const [letter, setLetter] = useState("T");
  const [style, setStyle] = useState<Style>(DEFAULT_STYLE);
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [imgName, setImgName] = useState<string | null>(null);
  const [siteName, setSiteName] = useState("Acme");
  const [copied, setCopied] = useState<"data" | "html" | "manifest" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const masterRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!imgSrc) {
      imageRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      redraw();
    };
    img.onerror = () => setError("That image could not be decoded. Try a PNG, JPG or SVG.");
    img.src = imgSrc;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgSrc]);

  const redraw = useCallback(() => {
    const canvas = masterRef.current;
    if (!canvas) return;
    paint(canvas, 512, letter, style, source === "image" ? imageRef.current : null);
  }, [letter, style, source]);

  useEffect(() => {
    redraw();
  }, [redraw, imgSrc]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!/^image\/(png|jpeg|webp|svg\+xml|gif)$/.test(file.type)) {
      setError("Use a PNG, JPG, WebP, GIF or SVG image.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImgSrc(String(reader.result));
      setImgName(file.name);
      setSource("image");
    };
    reader.readAsDataURL(file);
  }

  function makeCanvas(size: number): HTMLCanvasElement {
    const c = document.createElement("canvas");
    paint(c, size, letter, style, source === "image" ? imageRef.current : null);
    return c;
  }

  async function downloadOne(size: number) {
    const c = makeCanvas(size);
    const png = await canvasToPng(c);
    downloadBlob(new Blob([png as BlobPart], { type: "image/png" }), iconFileName(size));
  }

  async function downloadIco() {
    const sizes = [16, 32, 48];
    const images = [];
    for (const s of sizes) images.push({ size: s, png: await canvasToPng(makeCanvas(s)) });
    const ico = buildIco(images);
    downloadBlob(new Blob([ico as BlobPart], { type: "image/x-icon" }), "favicon.ico");
  }

  async function downloadZip() {
    setBusy(true);
    setError(null);
    try {
      const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
      const pngs: { size: number; png: Uint8Array }[] = [];
      for (const s of SIZES) {
        const png = await canvasToPng(makeCanvas(s));
        pngs.push({ size: s, png });
        entries[iconFileName(s)] = [png, { level: 0 }];
      }
      const ico = buildIco(pngs.filter((p) => p.size <= 48));
      entries["favicon.ico"] = [ico, { level: 0 }];
      const manifest = buildManifest({
        name: siteName || "My site",
        shortName: (siteName || "Site").slice(0, 12),
        themeColor: style.bg,
        background: style.bg,
        maskable: style.shape !== "square",
      });
      entries["site.webmanifest"] = [new TextEncoder().encode(manifest), { level: 0 }];
      entries["head-snippet.html"] = [new TextEncoder().encode(buildHeadSnippet()), { level: 0 }];
      entries["README.txt"] = [
        new TextEncoder().encode(
          [
            "Favicon package",
            "",
            "1. Upload every file to the root of your website.",
            "2. Paste the tags from head-snippet.html into <head>.",
            "3. Keep the file names exactly as they are. The manifest and tags point at them.",
            "",
            "favicon.ico     legacy browsers and Windows shortcuts (16/32/48)",
            "favicon-16.png  browser tab",
            "favicon-32.png  browser tab / bookmarks",
            "favicon-48.png  Windows site icons",
            "favicon-180.png Apple touch icon (iOS home screen)",
            "favicon-192.png Android home screen",
            "favicon-512.png PWA splash and store listings",
            "",
            "Generated locally in your browser. Nothing was uploaded.",
          ].join("\n"),
        ),
        { level: 0 },
      ];
      downloadBlob(new Blob([zipSync(entries) as BlobPart], { type: "application/zip" }), "favicon-package.zip");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Packaging failed.");
    } finally {
      setBusy(false);
    }
  }

  async function copyDataUrl() {
    try {
      const png = await canvasToPng(makeCanvas(512));
      const url = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(new Blob([png as BlobPart], { type: "image/png" }));
      });
      await navigator.clipboard.writeText(url);
      setCopied("data");
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setError("Clipboard access was blocked by the browser.");
    }
  }

  async function copyText(kind: "html" | "manifest", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setError("Clipboard access was blocked by the browser.");
    }
  }

  const manifest = buildManifest({
    name: siteName || "My site",
    shortName: (siteName || "Site").slice(0, 12),
    themeColor: style.bg,
    background: style.bg,
    maskable: style.shape !== "square",
  });

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Favicon actions">
        <div className="wbGroup">
          <div className="wbSeg" role="group" aria-label="Icon source">
            <button type="button" className="wbSegBtn" aria-pressed={source === "text"} onClick={() => setSource("text")}>
              Letter / emoji
            </button>
            <button type="button" className="wbSegBtn" aria-pressed={source === "image"} onClick={() => setSource("image")}>
              Upload logo
            </button>
          </div>
          {source === "image" && (
            <>
              <button type="button" className="wbBtn" onClick={() => fileRef.current?.click()}>
                <Icon name="upload" size={15} /> {imgName ?? "Choose image"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                className="sr-only"
                tabIndex={-1}
                aria-label="Upload a logo image"
                onChange={(e) => {
                  void onFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </>
          )}
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void downloadZip()} disabled={busy}>
            <Icon name="box" size={15} /> {busy ? "Packaging…" : "Download package"}
          </button>
          <button type="button" className="wbBtn" onClick={() => void downloadIco()}>
            <Icon name="file" size={15} /> .ico
          </button>
          <button type="button" className="wbBtn" onClick={() => void copyDataUrl()}>
            <Icon name="copy" size={15} /> {copied === "data" ? "Copied" : "Copy 512 data URL"}
          </button>
        </div>

        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn"
            onClick={() => {
              setStyle(DEFAULT_STYLE);
              setLetter("T");
              setImgSrc(null);
              setImgName(null);
              setSource("text");
              setError(null);
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="type" size={14} /> Icon content
            </span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {source === "text" ? (
              <>
                <label className="wbHint flex flex-col gap-1">
                  Letter or emoji (1–2 characters)
                  <input
                    className="input"
                    maxLength={2}
                    value={letter}
                    onChange={(e) => setLetter(e.target.value)}
                    placeholder="T"
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {["T", "N", "X", "◆", "●", "▲", "★", "⚡"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`wbIconBtn ${letter === c ? "border-action text-action" : ""}`}
                      onClick={() => setLetter(c)}
                      aria-label={`Use ${c}`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="wbHint flex flex-col gap-1">
                    Font
                    <select
                      className="input h-8 py-1"
                      value={style.font}
                      onChange={(e) => setStyle((s) => ({ ...s, font: e.target.value as Style["font"] }))}
                    >
                      <option value="sans">Sans</option>
                      <option value="serif">Serif</option>
                      <option value="mono">Mono</option>
                    </select>
                  </label>
                  <label className="wbHint flex flex-col gap-1">
                    Weight
                    <select
                      className="input h-8 py-1"
                      value={style.weight}
                      onChange={(e) => setStyle((s) => ({ ...s, weight: Number(e.target.value) }))}
                    >
                      <option value={400}>Regular</option>
                      <option value={600}>Semibold</option>
                      <option value={700}>Bold</option>
                      <option value={800}>Black</option>
                    </select>
                  </label>
                </div>
              </>
            ) : (
              <p className="wbHint">
                {imgSrc
                  ? "Your logo is centre-cropped to a square. Transparent PNGs keep their transparency."
                  : "Choose a PNG, JPG, WebP or SVG. Square images work best; wide logos are cropped from the centre."}
              </p>
            )}
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="palette" size={14} /> Shape &amp; colour
            </span>
          </div>
          <div className="wbPaneBody grid gap-2 p-3 sm:grid-cols-2">
            <label className="wbHint flex flex-col gap-1">
              Shape
              <div className="wbSeg" role="group" aria-label="Shape">
                {(["square", "rounded", "circle"] as const).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    className="wbSegBtn capitalize"
                    aria-pressed={style.shape === sh}
                    onClick={() => setStyle((s) => ({ ...s, shape: sh }))}
                  >
                    {sh}
                  </button>
                ))}
              </div>
            </label>
            <label className="wbHint flex flex-col gap-1">
              Corner radius {style.shape === "rounded" ? `${style.radius}%` : "—"}
              <input
                type="range"
                min={0}
                max={50}
                value={style.radius}
                disabled={style.shape !== "rounded"}
                onChange={(e) => setStyle((s) => ({ ...s, radius: Number(e.target.value) }))}
                className="accent-[var(--color-action)] disabled:opacity-40"
              />
            </label>
            <label className="wbHint flex items-center gap-2">
              Background
              <input
                type="color"
                aria-label="Background colour"
                value={style.bg}
                onChange={(e) => setStyle((s) => ({ ...s, bg: e.target.value }))}
                className="h-8 w-10 cursor-pointer rounded border border-line bg-white"
              />
            </label>
            <label className="wbHint flex items-center gap-2">
              Gradient end
              <input
                type="color"
                aria-label="Gradient end colour"
                value={style.bg2}
                disabled={!style.gradient}
                onChange={(e) => setStyle((s) => ({ ...s, bg2: e.target.value }))}
                className="h-8 w-10 cursor-pointer rounded border border-line bg-white disabled:opacity-40"
              />
              <label className="wbSwitch ml-1">
                <input
                  type="checkbox"
                  checked={style.gradient}
                  onChange={(e) => setStyle((s) => ({ ...s, gradient: e.target.checked }))}
                />
                On
              </label>
            </label>
            <label className="wbHint flex items-center gap-2">
              Foreground
              <input
                type="color"
                aria-label="Foreground colour"
                value={style.fg}
                onChange={(e) => setStyle((s) => ({ ...s, fg: e.target.value }))}
                className="h-8 w-10 cursor-pointer rounded border border-line bg-white"
              />
            </label>
            <label className="wbHint flex flex-col gap-1">
              Padding {style.padding}%
              <input
                type="range"
                min={0}
                max={25}
                value={style.padding}
                onChange={(e) => setStyle((s) => ({ ...s, padding: Number(e.target.value) }))}
                className="accent-[var(--color-action)]"
              />
            </label>
            <label className="wbSwitch sm:col-span-2">
              <input
                type="checkbox"
                checked={style.accent}
                onChange={(e) => setStyle((s) => ({ ...s, accent: e.target.checked }))}
              />
              Accent dot in the top-right corner
            </label>
          </div>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="eye" size={14} /> Preview
          </span>
          <span className="wbHint">true pixel sizes — this is exactly how they render</span>
        </div>
        <div className="wbPaneBody flex flex-wrap items-end gap-6 p-4">
          <div className="flex flex-col items-center gap-2">
            <canvas ref={masterRef} width={512} height={512} aria-label="512px preview" className="h-[150px] w-[150px] rounded-xl shadow-sm" />
            <span className="wbHint tabular-nums">512px</span>
          </div>
          <div className="flex flex-wrap items-end gap-5">
            {([16, 32, 48, 180] as const).map((s) => (
              <SizePreview key={s} size={s} text={letter} style={style} source={source} imageRef={imageRef} version={imgSrc ?? ""} />
            ))}
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2">
            <SizePreview size={16} text={letter} style={style} source={source} imageRef={imageRef} version={imgSrc ?? ""} />
            <span className="text-[0.8rem] font-semibold text-ink">Your site — tab mockup</span>
          </div>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="code" size={14} /> &lt;head&gt; snippet
            </span>
            <button type="button" className="wbBtn" onClick={() => void copyText("html", buildHeadSnippet())}>
              {copied === "html" ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="max-h-[200px] overflow-auto bg-white p-3 font-mono text-[0.76rem] leading-relaxed text-ink">{buildHeadSnippet()}</pre>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="globe" size={14} /> site.webmanifest
            </span>
            <button type="button" className="wbBtn" onClick={() => void copyText("manifest", manifest)}>
              {copied === "manifest" ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="border-b border-line px-3 py-2">
            <input
              className="input h-8 py-1 text-[0.82rem]"
              aria-label="Site name"
              placeholder="Site name"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
            />
          </div>
          <pre className="max-h-[160px] overflow-auto bg-white p-3 font-mono text-[0.76rem] leading-relaxed text-ink">{manifest}</pre>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="file" size={14} /> Individual files
          </span>
          <span className="wbHint">the ZIP also contains favicon.ico, the manifest and the snippet</span>
        </div>
        <div className="wbPaneBody flex flex-wrap gap-1.5 p-3">
          {SIZES.map((s) => (
            <button key={s} type="button" className="wbBtn" onClick={() => void downloadOne(s)}>
              {s}×{s} PNG
            </button>
          ))}
          <button type="button" className="wbBtn" onClick={() => void downloadIco()}>
            favicon.ico (16/32/48)
          </button>
        </div>
      </div>

      <p className="wbHint">
        Every size is drawn natively: a 16px icon is painted at 16px, not squashed from 512, so it stays sharp. The .ico
        is a real multi-image container for legacy browsers and Windows shortcuts. Nothing leaves your device.
      </p>
    </div>
  );
}

function SizePreview({
  size,
  text,
  style,
  source,
  imageRef,
  version,
}: {
  size: number;
  text: string;
  style: Style;
  source: Source;
  imageRef: React.RefObject<HTMLImageElement | null>;
  version: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    paint(c, size, text, style, source === "image" ? imageRef.current : null);
  }, [size, text, style, source, imageRef, version]);

  return (
    <div className="flex flex-col items-center gap-1">
      <canvas
        ref={ref}
        width={size}
        height={size}
        aria-label={`${size}px favicon`}
        style={{ width: size, height: size, borderRadius: style.shape === "circle" ? "50%" : style.shape === "square" ? 0 : Math.round((style.radius / 100) * size) }}
        className="shadow-sm"
      />
      <span className="wbHint tabular-nums">{size}px</span>
    </div>
  );
}
