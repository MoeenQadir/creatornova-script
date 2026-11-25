// Background remover worker (module worker, served as-is from /workers/).
// Downloads and caches the ONNX Runtime engine and the segmentation model,
// runs the model on the prepared tensor and posts the raw mask back. Running
// here keeps the page responsive while a large model works on the CPU.
// CPU only: the WebGPU build of ONNX Runtime 1.22 cannot run the MaxPool
// (ceil_mode) layers of IS-Net and U2-Net, and the 8-bit model gains little
// on WebGPU anyway.
// Messages in:  { id, type: "run", engine: { ort, wasm, wasmBytes }, model: { url, bytes },
//                 tensor: Float32Array, size }
// Messages out: { id, type: "progress", file, loaded, total }
//               { id, type: "stage", stage: "engine" | "model" | "infer" }
//               { id, type: "done", mask: Float32Array, ms }
//               { id, type: "error", message }

const CACHE = "tool-models-v1";
let ortPromise = null;
const sessions = new Map();

async function getBytes(id, url, expected) {
  let cache = null;
  try {
    cache = await caches.open(CACHE);
    const hit = await cache.match(url);
    if (hit) {
      const buf = await hit.arrayBuffer();
      self.postMessage({ id, type: "progress", file: url, loaded: buf.byteLength, total: buf.byteLength });
      return buf;
    }
  } catch {
    cache = null; // Private windows can refuse Cache Storage; download every time then.
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}). Check your connection and try again.`);
  const total = Math.max(expected || 0, Number(res.headers.get("content-length")) || 0);
  let buf;
  if (res.body) {
    const reader = res.body.getReader();
    const chunks = [];
    let loaded = 0;
    let last = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      const now = Date.now();
      if (now - last > 120) {
        last = now;
        self.postMessage({ id, type: "progress", file: url, loaded, total: Math.max(total, loaded) });
      }
    }
    const out = new Uint8Array(loaded);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    buf = out.buffer;
  } else {
    buf = await res.arrayBuffer();
  }
  self.postMessage({ id, type: "progress", file: url, loaded: buf.byteLength, total: buf.byteLength });
  if (cache) {
    try {
      await cache.put(url, new Response(buf.slice(0), { headers: { "content-type": "application/octet-stream" } }));
    } catch {
      // Storage full: the file still works for this session.
    }
  }
  return buf;
}

async function run(msg) {
  const { id, engine, model, tensor, size } = msg;
  const started = performance.now();
  self.postMessage({ id, type: "stage", stage: "engine" });
  const [wasm, modelBytes] = await Promise.all([
    ortPromise ? null : getBytes(id, engine.wasm, engine.wasmBytes),
    sessions.has(model.url) ? null : getBytes(id, model.url, model.bytes),
  ]);
  if (!ortPromise) {
    ortPromise = import(engine.ort).then((ort) => {
      ort.env.wasm.wasmBinary = new Uint8Array(wasm);
      // No cross-origin isolation on this site, so no SharedArrayBuffer threads.
      ort.env.wasm.numThreads = 1;
      return ort;
    });
    ortPromise.catch(() => {
      ortPromise = null;
    });
  }
  const ort = await ortPromise;
  self.postMessage({ id, type: "stage", stage: "model" });
  let session = sessions.get(model.url);
  if (!session) {
    session = await ort.InferenceSession.create(new Uint8Array(modelBytes), { executionProviders: ["wasm"] });
    sessions.set(model.url, session);
  }
  self.postMessage({ id, type: "stage", stage: "infer" });
  const input = new ort.Tensor("float32", tensor, [1, 3, size, size]);
  const outName = session.outputNames[0];
  const out = await session.run({ [session.inputNames[0]]: input }, [outName]);
  const mask = new Float32Array(out[outName].data.length);
  mask.set(out[outName].data);
  self.postMessage({ id, type: "done", mask, ms: Math.round(performance.now() - started) }, [mask.buffer]);
}

self.onmessage = (event) => {
  const msg = event.data;
  if (msg && msg.type === "run") {
    run(msg).catch((e) => {
      self.postMessage({ id: msg.id, type: "error", message: (e && e.message) || String(e) });
    });
  }
};
