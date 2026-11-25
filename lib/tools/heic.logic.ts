/** Helpers for the HEIC converter: validation and output naming (pure, tested). */

export const HEIC_MAX_FILES = 20;
export const HEIC_MAX_BYTES = 60 * 1024 * 1024;

export type HeicOutput = "jpg-90" | "jpg-75" | "png";

export const HEIC_OUTPUTS: Array<{ value: HeicOutput; label: string }> = [
  { value: "jpg-90", label: "JPG, high quality (90%)" },
  { value: "jpg-75", label: "JPG, smaller file (75%)" },
  { value: "png", label: "PNG, lossless" },
];

export function isHeicName(name: string): boolean {
  return /\.(heic|heif)$/i.test(name);
}

export function heicMime(output: HeicOutput): string {
  return output === "png" ? "image/png" : "image/jpeg";
}

export function heicQuality(output: HeicOutput): number {
  return output === "jpg-75" ? 0.75 : output === "jpg-90" ? 0.9 : 1;
}

export function heicExtension(output: HeicOutput): string {
  return output === "png" ? "png" : "jpg";
}

/** photo.HEIC -> photo.jpg (keeps the base name, swaps the extension). */
export function heicOutputName(name: string, output: HeicOutput): string {
  const base = name.replace(/\.[^./\\]+$/, "").replace(/[\\/:*?"<>|]+/g, "_").trim() || "image";
  return `${base}.${heicExtension(output)}`;
}

/** Returns a friendly problem description, or null when the batch is fine. */
export function validateHeicFiles(files: Array<{ name: string; size: number }>): string | null {
  if (files.length === 0) return "Choose at least one HEIC or HEIF photo.";
  if (files.length > HEIC_MAX_FILES) return `Choose at most ${HEIC_MAX_FILES} photos at a time. You picked ${files.length}.`;
  for (const f of files) {
    if (!isHeicName(f.name)) return `${f.name} is not a .heic or .heif file.`;
    if (f.size === 0) return `${f.name} is empty.`;
    if (f.size > HEIC_MAX_BYTES) return `${f.name} is larger than ${HEIC_MAX_BYTES / (1024 * 1024)} MB.`;
  }
  return null;
}

/** Makes names unique inside one zip: a.jpg, a-2.jpg, a-3.jpg. */
export function uniqueName(name: string, used: Set<string>): string {
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let candidate = name;
  let n = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${stem}-${n}${ext}`;
    n++;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}
