import { describe, expect, it } from "vitest";
import {
  BG_MODELS,
  fitPixels,
  maskBounds,
  maskCoverage,
  maskToRgba,
  normalizeMask,
  shapeAlpha,
  toModelTensor,
} from "@/lib/tools/bgRemove";

describe("background remover tensors", () => {
  it("lays pixels out as planar RGB with each model's normalisation", () => {
    // 2×2 image: red, green, blue, white.
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]);
    const isnet = toModelTensor(rgba, 2, "isnet");
    expect(isnet.length).toBe(12);
    expect(isnet[0]).toBeCloseTo((255 - 128) / 256); // R of red
    expect(isnet[1]).toBeCloseTo(-0.5); // R of green
    expect(isnet[4 + 1]).toBeCloseTo((255 - 128) / 256); // G of green
    expect(isnet[8 + 2]).toBeCloseTo((255 - 128) / 256); // B of blue
    const imagenet = toModelTensor(rgba, 2, "imagenet");
    expect(imagenet[0]).toBeCloseTo((1 - 0.485) / 0.229);
    expect(imagenet[4]).toBeCloseTo((0 - 0.456) / 0.224);
    expect(() => toModelTensor(new Uint8ClampedArray(4), 2, "isnet")).toThrow();
  });

  it("pins both models to a fixed revision", () => {
    for (const m of Object.values(BG_MODELS)) {
      expect(m.url).toMatch(/^https:\/\/huggingface\.co\/.+\/resolve\/[0-9a-f]{40}\/.+\.onnx$/);
      expect(m.bytes).toBeGreaterThan(1_000_000);
    }
  });
});

describe("background remover masks", () => {
  it("stretches raw output to 0..1 and survives a flat mask", () => {
    expect(Array.from(normalizeMask(new Float32Array([2, 4, 6])))).toEqual([0, 0.5, 1]);
    expect(Array.from(normalizeMask(new Float32Array([3, 3])))).toEqual([0, 0]);
  });

  it("keeps soft edges or snaps them for crisp edges", () => {
    expect(shapeAlpha(0.5, "soft")).toBe(0.5);
    expect(shapeAlpha(0.2, "crisp")).toBe(0);
    expect(shapeAlpha(0.8, "crisp")).toBe(1);
    expect(shapeAlpha(0.5, "crisp")).toBeCloseTo(0.5);
    expect(shapeAlpha(1.4, "soft")).toBe(1);
    const rgba = maskToRgba(new Float32Array([0, 1]), "soft");
    expect(Array.from(rgba)).toEqual([0, 0, 0, 0, 0, 0, 0, 255]);
  });

  it("finds the subject's box and coverage", () => {
    const size = 10;
    const mask = new Float32Array(size * size);
    for (let y = 2; y < 6; y++) for (let x = 3; x < 8; x++) mask[y * size + x] = 0.9;
    expect(maskBounds(mask, size)).toEqual({ left: 0.3, top: 0.2, right: 0.8, bottom: 0.6 });
    expect(maskCoverage(mask)).toBeCloseTo(0.2);
    expect(maskBounds(new Float32Array(4), 2)).toBeNull();
  });

  it("caps very large photos at 16 megapixels with the same shape", () => {
    expect(fitPixels(4000, 3000)).toEqual({ width: 4000, height: 3000, scaled: false });
    const big = fitPixels(8000, 6000);
    expect(big.scaled).toBe(true);
    expect(big.width * big.height).toBeLessThanOrEqual(16_000_000);
    expect(big.width / big.height).toBeCloseTo(4 / 3, 2);
  });
});
