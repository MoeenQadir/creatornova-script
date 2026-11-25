/**
 * Background remover: model settings, tensor preparation and mask helpers.
 * The heavy lifting (download, cache, ONNX Runtime) happens in
 * public/workers/bg-remove.js; this module prepares its input and turns its
 * output into a clean alpha mask. Pure functions here are unit tested.
 */

export type BgModelId = "best" | "quick";
export type BgNorm = "isnet" | "imagenet";

export interface BgModel {
  id: BgModelId;
  label: string;
  /** Plain description for the picker. */
  detail: string;
  url: string;
  bytes: number;
  /** Square input size the model expects. */
  size: number;
  norm: BgNorm;
  credit: string;
}

// Pinned to a commit so the file can never change underneath the site.
export const BG_MODELS: Record<BgModelId, BgModel> = {
  best: {
    id: "best",
    label: "Best quality",
    detail: "Clean edges on people, products, animals and hair. 44 MB, downloaded once.",
    url: "https://huggingface.co/xrds/isnet-general-onnx-int8/resolve/71eff2372ec9c8edbc6ca637ded591423d23b65a/onnx/model_quantized.onnx",
    bytes: 44_229_662,
    size: 1024,
    norm: "isnet",
    credit: "IS-Net (DIS) by Xuebin Qin and others, Apache-2.0; ONNX export by img.ly (MIT), 8-bit version by xrds (MIT)",
  },
  quick: {
    id: "quick",
    label: "Quick",
    detail: "Small 5 MB download and fast on any device. Edges are softer.",
    url: "https://huggingface.co/BritishWerewolf/U-2-Netp/resolve/7112208dbac3a3642496c8d54e2f0f9bb3dc1dc8/onnx/model.onnx",
    bytes: 4_574_861,
    size: 320,
    norm: "imagenet",
    credit: "U²-Net (small) by Xuebin Qin and others, Apache-2.0",
  },
};

const IMAGENET_MEAN = [0.485, 0.456, 0.406];
const IMAGENET_STD = [0.229, 0.224, 0.225];

/** RGBA pixels (size×size) to a normalised 1×3×size×size float tensor. */
export function toModelTensor(rgba: Uint8ClampedArray | Uint8Array, size: number, norm: BgNorm): Float32Array {
  const plane = size * size;
  if (rgba.length < plane * 4) throw new Error("The image data is smaller than the model input.");
  const out = new Float32Array(plane * 3);
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) {
      const v = rgba[i * 4 + c];
      out[c * plane + i] = norm === "isnet" ? (v - 128) / 256 : (v / 255 - IMAGENET_MEAN[c]) / IMAGENET_STD[c];
    }
  }
  return out;
}

/** Stretches raw model output to 0..1 (both models need min-max scaling). */
export function normalizeMask(raw: Float32Array): Float32Array {
  let min = Infinity;
  let max = -Infinity;
  for (const v of raw) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const out = new Float32Array(raw.length);
  const range = max - min;
  if (!(range > 1e-6)) return out;
  for (let i = 0; i < raw.length; i++) out[i] = (raw[i] - min) / range;
  return out;
}

export type EdgeMode = "soft" | "crisp";

/** Crisp edges push half-transparent pixels to fully in or out; soft keeps the model's feathering. */
export function shapeAlpha(value: number, mode: EdgeMode): number {
  const v = Math.min(1, Math.max(0, value));
  if (mode === "soft") return v;
  const t = Math.min(1, Math.max(0, (v - 0.35) / 0.3));
  return t * t * (3 - 2 * t);
}

/** Mask as RGBA pixels with the alpha channel carrying the cut-out. */
export function maskToRgba(mask: Float32Array, mode: EdgeMode): Uint8ClampedArray {
  const out = new Uint8ClampedArray(mask.length * 4);
  for (let i = 0; i < mask.length; i++) out[i * 4 + 3] = Math.round(shapeAlpha(mask[i], mode) * 255);
  return out;
}

/** Bounding box of the kept area as fractions of the image (0..1), or null when nothing is kept. */
export function maskBounds(
  mask: Float32Array,
  size: number,
  threshold = 0.15,
): { left: number; top: number; right: number; bottom: number } | null {
  let x0 = size;
  let y0 = size;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (mask[y * size + x] > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  return { left: x0 / size, top: y0 / size, right: (x1 + 1) / size, bottom: (y1 + 1) / size };
}

/** Share of the image the subject covers, 0..1. */
export function maskCoverage(mask: Float32Array, threshold = 0.5): number {
  if (mask.length === 0) return 0;
  let n = 0;
  for (const v of mask) if (v > threshold) n++;
  return n / mask.length;
}

/** Output size that keeps the aspect ratio and stays under `maxPixels` (phones limit canvas size). */
export function fitPixels(width: number, height: number, maxPixels = 16_000_000): { width: number; height: number; scaled: boolean } {
  const pixels = width * height;
  if (pixels <= maxPixels) return { width, height, scaled: false };
  const k = Math.sqrt(maxPixels / pixels);
  return { width: Math.max(1, Math.floor(width * k)), height: Math.max(1, Math.floor(height * k)), scaled: true };
}

export interface BgEngine {
  ort: string;
  wasm: string;
  wasmBytes: number;
}

/** Engine file URLs with their sizes as cache-busting versions. */
export async function bgEngine(): Promise<BgEngine> {
  const res = await fetch("/wasm/bg-engine.json", { cache: "no-cache" });
  if (!res.ok) throw new Error("The background remover engine could not be found. Please reload the page.");
  const m = (await res.json()) as Record<string, number>;
  const ortPath = "/wasm/ort/ort.wasm.bundle.min.mjs";
  const wasmPath = "/wasm/ort/ort-wasm-simd-threaded.wasm";
  const origin = typeof location !== "undefined" ? location.origin : "";
  return {
    ort: `${origin}${ortPath}?v=${m[ortPath] ?? 0}`,
    wasm: `${origin}${wasmPath}?v=${m[wasmPath] ?? 0}`,
    wasmBytes: m[wasmPath] ?? 0,
  };
}

/** Bump when public/workers/bg-remove.js changes so browsers fetch the new copy. */
export const BG_WORKER_URL = "/workers/bg-remove.js?v=3";

export type BgProgress =
  | { stage: "download"; loaded: number; total: number }
  | { stage: "engine" | "model" }
  | { stage: "infer" };

let worker: Worker | null = null;
let nextId = 1;

/** Runs the model on a size×size RGBA image and returns the 0..1 mask. */
export async function predictMask(
  rgba: Uint8ClampedArray,
  model: BgModel,
  onProgress: (p: BgProgress) => void,
): Promise<{ mask: Float32Array; ms: number }> {
  const engine = await bgEngine();
  const tensor = toModelTensor(rgba, model.size, model.norm);
  worker ??= new Worker(BG_WORKER_URL, { type: "module" });
  const w = worker;
  const id = nextId++;
  const files = new Map<string, { loaded: number; total: number }>();
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent) => {
      const msg = event.data as {
        id: number;
        type: string;
        file?: string;
        loaded?: number;
        total?: number;
        stage?: "engine" | "model" | "infer";
        mask?: Float32Array;
        ms?: number;
        message?: string;
      };
      if (msg.id !== id) return;
      if (msg.type === "progress" && msg.file) {
        files.set(msg.file, { loaded: msg.loaded ?? 0, total: msg.total ?? 0 });
        let loaded = 0;
        let total = 0;
        for (const f of files.values()) {
          loaded += f.loaded;
          total += f.total;
        }
        onProgress({ stage: "download", loaded, total });
      } else if (msg.type === "stage" && msg.stage) {
        onProgress({ stage: msg.stage });
      } else if (msg.type === "done" && msg.mask) {
        w.removeEventListener("message", onMessage);
        resolve({ mask: normalizeMask(msg.mask), ms: msg.ms ?? 0 });
      } else if (msg.type === "error") {
        w.removeEventListener("message", onMessage);
        reject(new Error(msg.message || "The background could not be removed."));
      }
    };
    w.addEventListener("message", onMessage);
    w.onerror = (e) => {
      w.removeEventListener("message", onMessage);
      worker = null;
      reject(new Error(e.message || "The background remover stopped unexpectedly. Please reload the page."));
    };
    w.postMessage(
      { id, type: "run", engine, model: { url: model.url, bytes: model.bytes }, tensor, size: model.size },
      [tensor.buffer],
    );
  });
}

/** Model files already in this browser's cache, so the picker can say "saved". */
export async function savedBgModels(): Promise<BgModelId[]> {
  try {
    const cache = await caches.open("tool-models-v1");
    const out: BgModelId[] = [];
    for (const m of Object.values(BG_MODELS)) if (await cache.match(m.url)) out.push(m.id);
    return out;
  } catch {
    return [];
  }
}
