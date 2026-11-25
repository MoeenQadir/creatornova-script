/**
 * Client-only canvas helpers shared by every image workspace. Files stay on
 * the device — nothing here performs network access.
 */

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.download = name;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function newCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function loadImageElement(file: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This file could not be decoded as an image."));
    };
    img.src = url;
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error(`The browser could not encode this image as ${mime}.`))),
      mime,
      quality,
    );
  });
}

export interface DecodedImage {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

/** Decodes a file into an offscreen canvas (used as draw source). */
export async function fileToCanvas(file: File | Blob): Promise<DecodedImage> {
  const img = await loadImageElement(file);
  const canvas = newCanvas(img.naturalWidth, img.naturalHeight);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.drawImage(img, 0, 0);
  return { canvas, width: img.naturalWidth, height: img.naturalHeight };
}

export async function fileToImageData(file: File | Blob): Promise<ImageData> {
  const { canvas, width, height } = await fileToCanvas(file);
  const ctx = canvas.getContext("2d")!;
  return ctx.getImageData(0, 0, width, height);
}

/** Runtime probe: can this browser ENCODE the given mime type? */
export function supportsEncode(mime: string): boolean {
  if (typeof document === "undefined") return false;
  const c = newCanvas(1, 1);
  try {
    return c.toDataURL(mime).startsWith(`data:${mime}`);
  } catch {
    return false;
  }
}
