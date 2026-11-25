// Browser stand-in for Node built-ins ("fs", "path") that Emscripten-generated
// loaders (qpdf-wasm, libavif, tesseract core) mention but only touch when they
// detect Node. Mapped via turbopack.resolveAlias in next.config.mjs.
const empty: Record<string, never> = {};
export default empty;
