"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "@/components/tools/shared/FileUpload";
import { downloadBlob } from "@/components/tools/shared/canvas";
import {
  IMAGE_OCR_MAX_BYTES,
  IMAGE_OCR_MAX_FILES,
  imageTextFileName,
  joinImageTexts,
  validateOcrImage,
} from "@/lib/tools/imageocr.logic";
import { ocrImages } from "@/lib/tools/imageocrlocal";
import { DEFAULT_OCR_LANGUAGE, OCR_LANGUAGES, isOcrLanguage, type OcrLanguage } from "@/lib/tools/pdfocr.logic";
import { CopyButton, MeterBar, StatCard } from "../shared/Workbench";

type Result = { name: string; text: string; confidence: number };

export function ImageToText() {
  const [files, setFiles] = useState<File[]>([]);
  const [language, setLanguage] = useState<OcrLanguage>(DEFAULT_OCR_LANGUAGE);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const [status, setStatus] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const run = useRef(0);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  function onFiles(picked: File[]) {
    setError(null);
    setResults([]);
    if (picked.length > IMAGE_OCR_MAX_FILES) {
      setError(`Choose at most ${IMAGE_OCR_MAX_FILES} images at a time — you picked ${picked.length}.`);
      return;
    }
    for (const f of picked) {
      const problem = validateOcrImage(f.name, f.size);
      if (problem) {
        setError(problem);
        return;
      }
    }
    setFiles(picked);
  }

  async function read() {
    if (files.length === 0) return;
    const mine = ++run.current;
    setBusy(true);
    setError(null);
    setResults([]);
    setPercent(2);
    try {
      const out = await ocrImages(files, language, (p, m) => {
        if (run.current !== mine) return;
        setPercent(p);
        setStatus(m);
      });
      if (run.current === mine) {
        setResults(out);
        setPercent(100);
        setStatus("Done");
      }
    } catch (e) {
      if (run.current === mine) setError(`Could not read the text: ${(e as Error).message || "unknown error"}. Check your connection for the first run — the language data is downloaded once.`);
    } finally {
      if (run.current === mine) setBusy(false);
    }
  }

  const combined = results.length ? joinImageTexts(results) : "";
  const words = combined.trim() === "" ? 0 : combined.trim().split(/\s+/).length;
  const avgConfidence = results.length ? Math.round(results.reduce((s, r) => s + r.confidence, 0) / results.length) : 0;

  return (
    <div className="wb">
      <FileUpload
        id="image-to-text"
        accept=".png,.jpg,.jpeg,.webp,.bmp,.gif,image/*"
        label="Choose one or more images"
        hint={`Up to ${IMAGE_OCR_MAX_FILES} images, ${IMAGE_OCR_MAX_BYTES / 1024 / 1024} MB each — screenshots, photos of documents, scans`}
        multiple
        onFiles={onFiles}
        maxSizeBytes={IMAGE_OCR_MAX_BYTES}
      />

      <div className="wbBar" role="toolbar" aria-label="Image to text options">
        <div className="wbGroup">
          <label htmlFor="ocr-lang" className="wbLabel">Language in the image</label>
          <select id="ocr-lang" className="wbBtn appearance-none pr-2" value={language} onChange={(e) => isOcrLanguage(e.target.value) && setLanguage(e.target.value)} disabled={busy}>
            {OCR_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void read()} disabled={busy || files.length === 0}>
            <Icon name="eye" size={15} /> {busy ? "Reading…" : files.length > 1 ? `Extract text from ${files.length} images` : "Extract text"}
          </button>
          <button type="button" className="wbBtn" onClick={() => downloadBlob(new Blob([combined], { type: "text/plain;charset=utf-8" }), results.length === 1 ? imageTextFileName(results[0].name) : "extracted-text.txt")} disabled={!combined}>
            <Icon name="fileText" size={15} /> Download .txt
          </button>
          <CopyButton text={combined} label="Copy text" />
        </div>
      </div>

      {busy && (
        <div className="flex flex-col gap-1" role="status" aria-live="polite">
          <MeterBar label={status || "Working…"} value={percent} showValue />
        </div>
      )}
      {error && <p className="text-[0.82rem] font-semibold text-danger" role="alert">{error}</p>}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="image" size={14} /> Image{files.length > 1 ? "s" : ""}
            </span>
            <span className="wbHint">{files.length ? `${files.length} selected` : "none yet"}</span>
          </div>
          <div className="wbPaneBody flex flex-wrap gap-2 p-3">
            {files.length === 0 ? (
              <div className="wbEmpty">
                <Icon name="image" size={22} />
                <span>Choose images above to read their text.</span>
              </div>
            ) : (
              files.map((f, i) => (
                <figure key={`${f.name}-${i}`} className="m-0 w-28">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previews[i]} alt={f.name} className="h-24 w-28 rounded-lg border border-line object-cover" />
                  <figcaption className="truncate text-[0.7rem] text-muted" title={f.name}>{f.name}</figcaption>
                </figure>
              ))
            )}
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="fileText" size={14} /> Extracted text
            </span>
            <span className="wbHint">editable</span>
          </div>
          <textarea
            className="wbArea min-h-[14rem]"
            aria-label="Extracted text"
            value={combined}
            onChange={(e) => setResults([{ name: results[0]?.name ?? "edited", text: e.target.value, confidence: avgConfidence }])}
            placeholder={busy ? "Reading…" : "The recognised text appears here."}
          />
        </div>
      </div>

      {results.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-3">
          <StatCard emphasis label="Words found" value={words.toLocaleString()} />
          <StatCard label="Characters" value={combined.length.toLocaleString()} />
          <StatCard label="Engine confidence" value={`${avgConfidence}%`} hint={avgConfidence < 70 ? "low. Check the result against the image" : "average over the images"} />
        </div>
      )}

      <p className="wbHint">
        Recognition runs on your device with Tesseract (WebAssembly). Your images are never uploaded. Only the language data for the language you pick is downloaded the first time, then cached by your browser. Pick the language that is printed in the image; clear, high-contrast, upright text works best, and handwriting is read poorly. Always proof-read the result.
      </p>
    </div>
  );
}
