/**
 * PDF OCR — validation and output naming. The OCR itself runs in the
 * browser (pdf.js rendering + Tesseract.js WebAssembly, see pdfocrlocal.ts).
 */

import { validateServerPdfFile } from "./serverjob.logic";

/** "report.pdf" -> "report.txt" (the downloaded OCR result). */
export function ocrOutputFileName(inputName: string): string {
  const base = inputName.replace(/\.pdf$/i, "");
  return `${base || "document"}.txt`;
}

/** Validates a file for PDF OCR. Returns an error message, or null. */
export function validateOcrUpload(name: string, sizeBytes: number): string | null {
  return validateServerPdfFile(name, sizeBytes);
}

/**
 * Languages offered for OCR. Codes are Tesseract traineddata names; the
 * browser downloads the matching file from the public CDN on first use.
 * (apps/api/app/core/job_tools.py keeps the same list for the dormant API.)
 */
export const OCR_LANGUAGES = [
  { code: "eng", label: "English" },
  { code: "urd", label: "Urdu" },
  { code: "ara", label: "Arabic" },
  { code: "fra", label: "French" },
  { code: "deu", label: "German" },
  { code: "spa", label: "Spanish" },
  { code: "hin", label: "Hindi" },
] as const;

export type OcrLanguage = (typeof OCR_LANGUAGES)[number]["code"];

export const DEFAULT_OCR_LANGUAGE: OcrLanguage = "eng";

export function isOcrLanguage(value: string): value is OcrLanguage {
  return OCR_LANGUAGES.some((language) => language.code === value);
}
