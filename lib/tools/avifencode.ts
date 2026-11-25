/**
 * In-browser AVIF encoding (libavif compiled to WebAssembly via
 * @jsquash/avif). The image is decoded by the browser, drawn to a canvas
 * and encoded to AVIF in this tab — nothing is uploaded.
 *
 * Only the single-threaded encoder is used: the multi-threaded build needs
 * cross-origin isolation headers, which the site does not set.
 */

export const AVIF_WASM_URL = "/wasm/avif_enc.wasm";

/** Largest image (in pixels) we encode in one go — keeps the tab responsive. */
export const AVIF_MAX_PIXELS = 36_000_000;

export type AvifModuleLike = {
  encode: (
    data: BufferSource,
    width: number,
    height: number,
    options: Record<string, unknown>,
  ) => Uint8Array | null;
};

export type AvifLoader = () => Promise<AvifModuleLike>;

let customLoader: AvifLoader | null = null;
let cached: Promise<AvifModuleLike> | null = null;

/** Test hook: load the wasm from disk instead of from /wasm/. */
export function setAvifLoader(loader: AvifLoader | null): void {
  customLoader = loader;
  cached = null;
}

async function loadEncoder(): Promise<AvifModuleLike> {
  if (customLoader) return customLoader();
  if (!cached) {
    cached = (async () => {
      const factory = (await import("@jsquash/avif/codec/enc/avif_enc.js")).default as unknown as (
        opts: Record<string, unknown>,
      ) => Promise<AvifModuleLike>;
      return factory({ noInitialRun: true, locateFile: () => AVIF_WASM_URL });
    })();
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}

/** Encoder settings used by the converter (quality 1-100). */
export function avifOptions(quality: number): Record<string, unknown> {
  const q = Math.min(100, Math.max(1, Math.round(quality)));
  return {
    quality: q,
    qualityAlpha: -1,
    denoiseLevel: 0,
    tileColsLog2: 0,
    tileRowsLog2: 0,
    speed: 6,
    subsample: 1,
    chromaDeltaQ: false,
    sharpness: 0,
    tune: 0,
    enableSharpYUV: false,
    bitDepth: 8,
    lossless: false,
  };
}

/** Encodes raw RGBA pixels (length = width*height*4) to an AVIF file. */
export async function encodeAvif(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  quality = 80,
): Promise<Uint8Array> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error("The image has no pixels to encode.");
  }
  if (rgba.length !== width * height * 4) {
    throw new Error("Pixel data does not match the image size.");
  }
  if (width * height > AVIF_MAX_PIXELS) {
    throw new Error(
      `This image is larger than ${Math.round(AVIF_MAX_PIXELS / 1_000_000)} megapixels — resize it first.`,
    );
  }
  const encoder = await loadEncoder();
  const out = encoder.encode(
    new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength) as unknown as BufferSource,
    width,
    height,
    avifOptions(quality),
  );
  if (!out) throw new Error("AVIF encoding failed for this image.");
  // The module returns a view into wasm memory — copy it out.
  return new Uint8Array(out);
}

/** Decodes any browser-readable image file to RGBA pixels. */
export async function decodeToRgba(file: Blob): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Your browser could not read this image. Try a JPG, PNG or WebP file.");
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser.");
    ctx.drawImage(bitmap, 0, 0);
    const img = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    return { data: img.data, width: img.width, height: img.height };
  } finally {
    bitmap.close();
  }
}

/** File to AVIF bytes — the one call the tool UI makes. */
export async function convertFileToAvif(file: Blob, quality = 80): Promise<Uint8Array> {
  const { data, width, height } = await decodeToRgba(file);
  return encodeAvif(data, width, height, quality);
}
