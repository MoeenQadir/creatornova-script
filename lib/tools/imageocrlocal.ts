/**
 * In-browser image OCR with Tesseract.js (WebAssembly). Images never leave
 * the device; only the language model is downloaded once and then cached.
 * Shares the self-hosted worker/core with PDF OCR (see pdfocrlocal.ts).
 */
import type { OcrLanguage } from "./pdfocr.logic";
import { tidyOcrText } from "./imageocr.logic";

const WORKER_PATH = "/wasm/tesseract/worker.min.js";
const CORE_PATH = "/wasm/tesseract";

export type OcrProgress = (percent: number, message: string) => void;

export async function ocrImages(
  files: File[],
  language: OcrLanguage,
  progress: OcrProgress,
): Promise<Array<{ name: string; text: string; confidence: number }>> {
  const { createWorker } = await import("tesseract.js");
  progress(4, "Loading the OCR engine and language data…");
  const worker = await createWorker(language, 1, {
    workerPath: WORKER_PATH,
    corePath: CORE_PATH,
    workerBlobURL: false,
    logger: () => undefined,
  });
  try {
    const results: Array<{ name: string; text: string; confidence: number }> = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      progress(10 + (i / files.length) * 88, `Reading ${file.name} (${i + 1} of ${files.length})…`);
      const { data } = await worker.recognize(file);
      results.push({ name: file.name, text: tidyOcrText(data.text ?? ""), confidence: Math.round(data.confidence ?? 0) });
    }
    progress(99, "Preparing your text…");
    return results;
  } finally {
    await worker.terminate();
  }
}
