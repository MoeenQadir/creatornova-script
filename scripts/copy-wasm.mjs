// Copies the WebAssembly files some tools need into public/wasm/.
// Runs before every dev/build (see package.json), so the served files always
// match the installed library versions. public/wasm/ is generated.
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const destDir = join(root, "public", "wasm");

const assets = [
  // AVIF encoder (AVIF converter, image format converter)
  ["node_modules/@jsquash/avif/codec/enc/avif_enc.wasm", "avif_enc.wasm"],
  // Tesseract.js (Image to Text): worker + the LSTM core builds it picks
  // between by CPU features. Language data is fetched on demand from jsDelivr.
  ["node_modules/tesseract.js/dist/worker.min.js", "tesseract/worker.min.js"],
  ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "tesseract/tesseract-core-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract/tesseract-core-simd-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract/tesseract-core-relaxedsimd-lstm.wasm.js"],
  // Background remover (public/workers/bg-remove.js): ONNX Runtime CPU build.
  // The segmentation model itself is fetched on demand from Hugging Face.
  ["node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm", "ort/ort-wasm-simd-threaded.wasm"],
  ["node_modules/onnxruntime-web/dist/ort.wasm.bundle.min.mjs", "ort/ort.wasm.bundle.min.mjs"],
];

for (const sub of ["tesseract", "ort"]) mkdirSync(join(destDir, sub), { recursive: true });
for (const [from, name] of assets) {
  const src = join(root, from);
  const dest = join(destDir, name);
  if (!existsSync(src)) {
    console.warn(`[copy-wasm] ${from} not found - skipping.`);
    continue;
  }
  if (!existsSync(dest) || statSync(src).size !== statSync(dest).size) {
    copyFileSync(src, dest);
    console.log(`[copy-wasm] ${name} copied to public/wasm/.`);
  }
}

// File sizes double as cache versions for the background remover's engine.
const engineFiles = ["ort/ort.wasm.bundle.min.mjs", "ort/ort-wasm-simd-threaded.wasm"];
if (engineFiles.every((f) => existsSync(join(destDir, f)))) {
  const manifest = Object.fromEntries(engineFiles.map((f) => [`/wasm/${f}`, statSync(join(destDir, f)).size]));
  writeFileSync(join(destDir, "bg-engine.json"), JSON.stringify(manifest));
}
