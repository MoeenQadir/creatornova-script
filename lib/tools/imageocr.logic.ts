/**
 * Image to text (OCR) — validation and naming. Recognition runs in the
 * browser with Tesseract.js; see imageocrlocal.ts.
 */

export const IMAGE_OCR_MAX_BYTES = 25 * 1024 * 1024;
export const IMAGE_OCR_MAX_FILES = 20;

export const IMAGE_OCR_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif"] as const;

export function validateOcrImage(name: string, sizeBytes: number): string | null {
  const lower = name.toLowerCase();
  if (!IMAGE_OCR_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return `"${name}" is not a supported image. Use PNG, JPG, WebP, BMP or GIF.`;
  }
  if (sizeBytes === 0) return `"${name}" is empty.`;
  if (sizeBytes > IMAGE_OCR_MAX_BYTES) {
    return `"${name}" is ${(sizeBytes / 1024 / 1024).toFixed(1)} MB. The limit is ${IMAGE_OCR_MAX_BYTES / 1024 / 1024} MB per image.`;
  }
  return null;
}

/** "scan.png" -> "scan.txt" */
export function imageTextFileName(inputName: string): string {
  const base = inputName.replace(/\.[a-z0-9]+$/i, "").replace(/[\\/:*?"<>|]+/g, "-").trim();
  return `${base || "text"}.txt`;
}

/** Joins per-image text; one image returns just its text. */
export function joinImageTexts(items: Array<{ name: string; text: string }>): string {
  if (items.length === 1) return items[0].text.trim() + "\n";
  return items.map((it) => `--- ${it.name} ---\n${it.text.trim()}`).join("\n\n") + "\n";
}

/** Tidies common OCR artefacts without changing words: trailing spaces, 3+ blank lines. */
export function tidyOcrText(text: string): string {
  return text
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
