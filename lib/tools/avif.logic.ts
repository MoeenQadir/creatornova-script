/**
 * AVIF Converter — filename helpers and upload validation. The conversion
 * itself runs in the browser (see avifencode.ts); this file holds the
 * pure, testable rules: which filenames are accepted (formats every
 * browser can decode) and what the downloaded .avif will be called.
 */

import { MAX_JOB_FILE_BYTES } from "./serverjob.logic";

export const AVIF_INPUT_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".bmp",
] as const;
export const AVIF_OUTPUT_EXTENSION = ".avif";

/** True for filenames ending in an accepted image extension (case-insensitive). */
export function isAcceptedAvifFilename(filename: string): boolean {
  const lower = filename.trim().toLowerCase();
  return AVIF_INPUT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/** "photo.png" -> "photo.avif"; no extension -> "image.avif". */
export function avifOutputFileName(inputName: string): string {
  const base = inputName.replace(/\.[^.]*$/, "");
  return `${base || "image"}.avif`;
}

/** Validates a file for AVIF conversion. Returns an error message, or null. */
export function validateAvifUpload(name: string, sizeBytes: number): string | null {
  if (!name.trim()) return "Choose a file first.";
  if (!isAcceptedAvifFilename(name)) {
    return "Only image files are accepted — choose a .jpg, .png, .webp, .gif or .bmp file.";
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return "That file looks empty.";
  if (sizeBytes > MAX_JOB_FILE_BYTES) {
    return "That file is larger than the 100 MB limit for this tool.";
  }
  return null;
}
