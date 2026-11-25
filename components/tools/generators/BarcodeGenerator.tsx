"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import { zipSync } from "fflate";
import { Icon } from "@/components/Icons";
import { downloadBlob } from "../shared/canvas";
import {
  BARCODE_FORMATS,
  BARCODE_GROUPS,
  barcodeInfo,
  batchFileBase,
  parseBatchValues,
} from "@/lib/tools/barcode.logic";

/**
 * Barcode Generator — one live preview with real controls (bar width,
 * height, caption, colours, quiet zone), PNG/SVG export, and a batch mode
 * that renders one barcode per line and packs them into a ZIP. JsBarcode
 * draws everything on this device.
 */

interface Options {
  width: number;
  height: number;
  displayValue: boolean;
  fontSize: number;
  margin: number;
  lineColor: string;
  background: string;
}

const DEFAULT_OPTS: Options = {
  width: 2,
  height: 90,
  displayValue: true,
  fontSize: 15,
  margin: 12,
  lineColor: "#0b1220",
  background: "#ffffff",
};

const SAMPLES: Record<string, string> = {
  CODE128: "ACME-2026",
  CODE39: "ASSET-0042",
  EAN13: "5901234123457",
  EAN8: "96385074",
  EAN5: "52495",
  EAN2: "12",
  UPC: "036000291452",
  UPCE: "0123456",
  ITF14: "10012345000017",
  ITF: "123456",
  MSI: "1234567890",
  pharmacode: "1234",
  codabar: "A123456A",
};

const BATCH_SAMPLE = `ACME-0001
ACME-0002
ACME-0003
ACME-0004`;

function renderSvg(value: string, format: string, opts: Options): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  JsBarcode(svg, value, {
    format,
    width: opts.width,
    height: opts.height,
    displayValue: opts.displayValue,
    fontSize: opts.fontSize,
    margin: opts.margin,
    lineColor: opts.lineColor,
    background: opts.background,
  });
  return svg;
}

function svgToPng(svg: SVGSVGElement, scale: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const w = Number(svg.getAttribute("width")) || svg.getBoundingClientRect().width || 300;
    const h = Number(svg.getAttribute("height")) || svg.getBoundingClientRect().height || 120;
    clone.setAttribute("width", String(w));
    clone.setAttribute("height", String(h));
    const data = new XMLSerializer().serializeToString(clone);
    const url = URL.createObjectURL(new Blob([data], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas is unavailable in this browser."));
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encoding failed."))), "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("The barcode could not be rasterised."));
    };
    img.src = url;
  });
}

export function BarcodeGenerator() {
  const [format, setFormat] = useState("CODE128");
  const [value, setValue] = useState(SAMPLES.CODE128);
  const [opts, setOpts] = useState<Options>(DEFAULT_OPTS);
  const [batch, setBatch] = useState(false);
  const [batchText, setBatchText] = useState(BATCH_SAMPLE);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"svg" | "data" | null>(null);
  const [busy, setBusy] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  const info = barcodeInfo(format);
  const validation = useMemo(() => info.validate(value.trim()), [info, value]);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    if (validation) {
      el.replaceChildren();
      setError(validation);
      return;
    }
    setError(null);
    try {
      JsBarcode(el, value.trim(), {
        format,
        width: opts.width,
        height: opts.height,
        displayValue: opts.displayValue,
        fontSize: opts.fontSize,
        margin: opts.margin,
        lineColor: opts.lineColor,
        background: opts.background,
      });
    } catch (e) {
      el.replaceChildren();
      setError(e instanceof Error ? e.message : "This value cannot be encoded in the chosen format.");
    }
  }, [value, format, opts, validation]);

  const batchValues = useMemo(() => parseBatchValues(batchText), [batchText]);
  const batchErrors = useMemo(
    () => batchValues.map((v) => info.validate(v)).filter((e): e is string => e !== null),
    [batchValues, info],
  );

  function switchFormat(next: string) {
    setFormat(next);
    setValue(SAMPLES[next] ?? "ACME-2026");
  }

  async function copySvg() {
    if (!svgRef.current || validation) return;
    try {
      await navigator.clipboard.writeText(new XMLSerializer().serializeToString(svgRef.current));
      setCopied("svg");
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      /* clipboard blocked */
    }
  }

  async function copyDataUrl() {
    if (!svgRef.current || validation) return;
    try {
      const blob = await svgToPng(svgRef.current, 2);
      const url = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(blob);
      });
      await navigator.clipboard.writeText(url);
      setCopied("data");
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      /* clipboard blocked */
    }
  }

  async function downloadPng(scale = 3) {
    if (!svgRef.current || validation) return;
    try {
      const blob = await svgToPng(svgRef.current, scale);
      downloadBlob(blob, `${format.toLowerCase()}-${value.trim().replace(/[^a-z0-9]+/gi, "-").slice(0, 30) || "barcode"}.png`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "PNG export failed.");
    }
  }

  function downloadSvg() {
    if (!svgRef.current || validation) return;
    const data = new XMLSerializer().serializeToString(svgRef.current);
    downloadBlob(new Blob([data], { type: "image/svg+xml" }), `${format.toLowerCase()}-barcode.svg`);
  }

  async function downloadBatch() {
    if (batchValues.length === 0 || batchErrors.length > 0) return;
    setBusy(true);
    try {
      const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
      for (let i = 0; i < batchValues.length; i++) {
        const svg = renderSvg(batchValues[i], format, opts);
        const png = await svgToPng(svg, 3);
        entries[`${batchFileBase(batchValues[i], i)}.png`] = [new Uint8Array(await png.arrayBuffer()), { level: 0 }];
      }
      downloadBlob(new Blob([zipSync(entries) as BlobPart], { type: "application/zip" }), `${format.toLowerCase()}-batch.zip`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Batch export failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Barcode actions">
        <div className="wbGroup">
          <span className="wbLabel">Format</span>
          <select
            className="wbBtn appearance-none pr-2"
            aria-label="Barcode format"
            value={format}
            onChange={(e) => switchFormat(e.target.value)}
          >
            {BARCODE_GROUPS.map((g) => (
              <optgroup key={g} label={g}>
                {BARCODE_FORMATS.filter((f) => f.group === g).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="wbGroup">
          <div className="wbSeg" role="group" aria-label="Mode">
            <button type="button" className="wbSegBtn" aria-pressed={!batch} onClick={() => setBatch(false)}>
              Single
            </button>
            <button type="button" className="wbSegBtn" aria-pressed={batch} onClick={() => setBatch(true)}>
              Batch
            </button>
          </div>
        </div>

        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn wbBtnPrimary"
            onClick={() => void downloadPng(3)}
            disabled={Boolean(validation)}
          >
            <Icon name="image" size={15} /> PNG
          </button>
          <button type="button" className="wbBtn" onClick={downloadSvg} disabled={Boolean(validation)}>
            <Icon name="fileText" size={15} /> SVG
          </button>
          <button type="button" className="wbBtn" onClick={() => void copySvg()} disabled={Boolean(validation)}>
            <Icon name="copy" size={15} /> {copied === "svg" ? "Copied" : "Copy SVG"}
          </button>
          <button type="button" className="wbBtn" onClick={() => void copyDataUrl()} disabled={Boolean(validation)}>
            {copied === "data" ? "Copied" : "Copy data URL"}
          </button>
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setValue(SAMPLES[format] ?? "ACME-2026")}>
            Sample
          </button>
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setValue("");
              setBatchText("");
            }}
            disabled={value === "" && batchText === ""}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">{info.group}</span>
        <span className="wbChip">{info.accepts}</span>
        {!validation && value.trim() !== "" && (
          <span className="wbChip wbChipOk">{value.trim().length} character{value.trim().length === 1 ? "" : "s"} encoded</span>
        )}
        {validation && <span className="wbChip wbChipBad">invalid value</span>}
        <span className="wbChip">example: {info.example}</span>
      </div>

      {!batch ? (
        <>
          <div className="wbGrid">
            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="barcode" size={14} /> Value
                </span>
                <span className="wbHint">{info.label}</span>
              </div>
              <div className="wbPaneBody flex flex-col gap-3 p-3">
                <input
                  className="input font-mono"
                  aria-label="Value to encode"
                  placeholder={info.example}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  spellCheck={false}
                />
                <p className="wbHint">{info.note}</p>
                {error && (
                  <p className="text-[0.82rem] font-semibold text-danger" role="alert">
                    {error}
                  </p>
                )}
              </div>
            </div>

            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="ruler" size={14} /> Appearance
                </span>
              </div>
              <div className="wbPaneBody grid gap-2 p-3 sm:grid-cols-2">
                <label className="wbHint flex flex-col gap-1">
                  Bar width
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={opts.width}
                    onChange={(e) => setOpts((o) => ({ ...o, width: Number(e.target.value) }))}
                    className="accent-[var(--color-action)]"
                  />
                  <span className="tabular-nums text-ink">{opts.width}px per module</span>
                </label>
                <label className="wbHint flex flex-col gap-1">
                  Height
                  <input
                    type="range"
                    min={40}
                    max={200}
                    step={10}
                    value={opts.height}
                    onChange={(e) => setOpts((o) => ({ ...o, height: Number(e.target.value) }))}
                    className="accent-[var(--color-action)]"
                  />
                  <span className="tabular-nums text-ink">{opts.height}px</span>
                </label>
                <label className="wbHint flex flex-col gap-1">
                  Quiet zone
                  <input
                    type="range"
                    min={0}
                    max={40}
                    step={2}
                    value={opts.margin}
                    onChange={(e) => setOpts((o) => ({ ...o, margin: Number(e.target.value) }))}
                    className="accent-[var(--color-action)]"
                  />
                  <span className="tabular-nums text-ink">{opts.margin}px</span>
                </label>
                <label className="wbHint flex flex-col gap-1">
                  Caption size
                  <input
                    type="range"
                    min={10}
                    max={26}
                    value={opts.fontSize}
                    onChange={(e) => setOpts((o) => ({ ...o, fontSize: Number(e.target.value) }))}
                    className="accent-[var(--color-action)]"
                  />
                  <span className="tabular-nums text-ink">{opts.fontSize}px</span>
                </label>
                <label className="wbSwitch">
                  <input
                    type="checkbox"
                    checked={opts.displayValue}
                    onChange={(e) => setOpts((o) => ({ ...o, displayValue: e.target.checked }))}
                  />
                  Show value under the bars
                </label>
                <div className="flex items-center gap-3">
                  <label className="wbHint flex items-center gap-1.5">
                    Bars
                    <input
                      type="color"
                      aria-label="Bar colour"
                      value={opts.lineColor}
                      onChange={(e) => setOpts((o) => ({ ...o, lineColor: e.target.value }))}
                      className="h-7 w-9 cursor-pointer rounded border border-line bg-white"
                    />
                  </label>
                  <label className="wbHint flex items-center gap-1.5">
                    Background
                    <input
                      type="color"
                      aria-label="Background colour"
                      value={opts.background}
                      onChange={(e) => setOpts((o) => ({ ...o, background: e.target.value }))}
                      className="h-7 w-9 cursor-pointer rounded border border-line bg-white"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="barcode" size={14} /> Preview
              </span>
              <span className="wbHint">PNG exports at 3× for crisp printing</span>
            </div>
            <div className="wbPaneBody flex min-h-[220px] items-center justify-center overflow-auto p-6" style={{ background: opts.background }}>
              <svg ref={svgRef} role="img" aria-label="Barcode preview" />
              {error && <span className="text-[0.85rem] font-semibold text-danger">Preview unavailable</span>}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="wbGrid">
            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="fileText" size={14} /> One value per line
                </span>
                <span className="wbHint">{batchValues.length} value{batchValues.length === 1 ? "" : "s"} · max 200</span>
              </div>
              <textarea
                className="wbArea h-[260px]"
                aria-label="Batch values"
                spellCheck={false}
                placeholder={"ACME-0001\nACME-0002"}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
              />
            </div>

            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="box" size={14} /> Batch export
                </span>
                <span className="wbHint">PNG · 3× scale · ZIP</span>
              </div>
              <div className="wbPaneBody flex flex-col gap-3 p-3">
                {batchErrors.length > 0 ? (
                  <div className="rounded-lg border border-danger/30 bg-danger/5 p-2 text-[0.8rem] text-danger">
                    <strong>{batchErrors.length} value{batchErrors.length === 1 ? "" : "s"} cannot be encoded:</strong>
                    <ul className="mt-1 list-disc pl-5">
                      {batchErrors.slice(0, 4).map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="wbHint">
                    All {batchValues.length} values pass {info.label} validation. Each becomes a numbered PNG inside one ZIP.
                  </p>
                )}
                <button
                  type="button"
                  className="wbBtn wbBtnPrimary"
                  onClick={() => void downloadBatch()}
                  disabled={busy || batchValues.length === 0 || batchErrors.length > 0}
                >
                  <Icon name="box" size={15} /> {busy ? "Rendering…" : `Download ${batchValues.length} PNGs as ZIP`}
                </button>
                <p className="wbHint">
                  Batch uses the current appearance settings ({opts.width}px bars, {opts.height}px tall, {opts.margin}px quiet zone).
                </p>
              </div>
            </div>
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="barcode" size={14} /> Preview
              </span>
              <span className="wbHint">first {Math.min(batchValues.length, 8)} shown</span>
            </div>
            <div className="wbPaneBody grid gap-3 p-3 sm:grid-cols-2">
              {batchValues.slice(0, 8).map((v, i) => (
                <BatchPreview key={`${v}-${i}`} value={v} format={format} opts={opts} invalid={Boolean(info.validate(v))} />
              ))}
              {batchValues.length === 0 && (
                <div className="wbEmpty sm:col-span-2">
                  <Icon name="barcode" size={22} />
                  <span>Paste one value per line to see a preview.</span>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <p className="wbHint">
        Everything is drawn by JsBarcode in this tab. Codes are only as good as the scan target: keep the quiet zone
        (white margin) and print at least 2px per module for phone cameras. A barcode is an identifier, not security —
        never encode a secret you would not print on a box.
      </p>
    </div>
  );
}

function BatchPreview({ value, format, opts, invalid }: { value: string; format: string; opts: Options; invalid: boolean }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || invalid) return;
    try {
      JsBarcode(el, value, {
        format,
        width: Math.max(1, opts.width - 0.5),
        height: 54,
        displayValue: true,
        fontSize: 11,
        margin: 6,
        lineColor: opts.lineColor,
        background: opts.background,
      });
    } catch {
      el.replaceChildren();
    }
  }, [value, format, opts, invalid]);

  return (
    <div className={`overflow-hidden rounded-lg border ${invalid ? "border-danger/40" : "border-line"}`}>
      <div className="flex min-h-[92px] items-center justify-center overflow-auto p-2" style={{ background: opts.background }}>
        {invalid ? <span className="text-[0.78rem] text-danger">invalid value</span> : <svg ref={ref} role="img" aria-label={`Barcode for ${value}`} />}
      </div>
      <div className="truncate border-t border-line bg-canvas px-2 py-1 font-mono text-[0.72rem] text-muted">{value}</div>
    </div>
  );
}
