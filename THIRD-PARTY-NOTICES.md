# Third-party notices

CreatorNova includes the open-source software and fonts listed below. Each keeps
its own licence; the licence texts are included in the packages in
`node_modules` (source build). Please keep this file when you redistribute
the code.

## Code that runs in the visitor's browser

| Package | Licence | Used for |
|---|---|---|
| React, React DOM | MIT | User interface |
| Next.js | MIT | Static site framework |
| Tailwind CSS | MIT | Styles |
| onnxruntime-web | MIT | Background remover (AI model runtime) |
| tesseract.js, tesseract.js-core (Tesseract OCR) | Apache-2.0 | Image to Text |
| @jsquash/avif (libavif) | Apache-2.0 (libavif: BSD-2-Clause) | AVIF encoding |
| heic2any | MIT (includes libheif, LGPL-3.0) | HEIC to JPG |
| @breezystack/lamejs (LAME) | LGPL-3.0 | MP3 encoding (audio trimmer, video to MP3) |
| qrcode | MIT | QR codes |
| jsQR | Apache-2.0 | Reading QR codes from images |
| JsBarcode | MIT | Barcodes |
| marked | MIT | Markdown |
| DOMPurify | MPL-2.0 OR Apache-2.0 (used under Apache-2.0) | Cleaning HTML and SVG |
| mammoth | BSD-2-Clause | Reading Word files |
| turndown, turndown-plugin-gfm | MIT | HTML to Markdown |
| sql-formatter | MIT | SQL formatting |
| yaml | ISC | YAML |
| fflate | MIT | ZIP files |

### LGPL-3.0 components

lamejs and the libheif build inside heic2any are licensed under the GNU Lesser
General Public License 3.0. They are used unmodified and load as separate
JavaScript chunks only on the tools that need them, so they can be replaced
with a modified version by rebuilding from the included source. Their source
code is available at https://github.com/breezystack/lamejs and
https://github.com/strukturag/libheif. The LGPL text is in
`node_modules/@breezystack/lamejs/LICENSE` after `npm ci`.

### Downloaded at run time (not bundled)

- OCR language data from the jsDelivr CDN (`@tesseract.js-data`, Apache-2.0).
- Background remover models from Hugging Face: IS-Net general (int8 ONNX
  export) and U2-Netp. Both are published under the Apache License 2.0.

## Fonts

| Font | Licence |
|---|---|
| Plus Jakarta Sans (site font) | SIL Open Font License 1.1 |

## Build tools (not shipped in the website)

TypeScript (Apache-2.0), Vitest (MIT), PostCSS (MIT) and the packages Next.js
uses while building, such as sharp/libvips (Apache-2.0 / LGPL-3.0, an optional
image helper that is not included in the built website).

## Every runtime package with its version

| Package | Version | Licence |
|---|---|---|
| @alloc/quick-lru | 5.3.0 | MIT |
| @breezystack/lamejs | 1.2.7 | LGPL-3.0 |
| @emnapi/core | 1.11.3 | MIT |
| @emnapi/runtime | 1.11.3 | MIT |
| @emnapi/wasi-threads | 1.2.3 | MIT |
| @img/colour | 1.1.0 | MIT |
| @img/sharp-libvips-linux-x64 | 1.3.4 | LGPL-3.0-or-later |
| @img/sharp-linux-x64 | 0.35.5 | Apache-2.0 |
| @img/sharp-wasm32 | 0.35.5 | Apache-2.0 AND LGPL-3.0-or-later AND MIT |
| @jridgewell/gen-mapping | 0.3.13 | MIT |
| @jridgewell/remapping | 2.3.5 | MIT |
| @jridgewell/resolve-uri | 3.1.3 | MIT |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT |
| @jridgewell/trace-mapping | 0.3.31 | MIT |
| @jsquash/avif | 2.1.1 | Apache-2.0 |
| @mixmark-io/domino | 2.2.0 | BSD-2-Clause |
| @napi-rs/wasm-runtime | 1.2.2 | MIT |
| @next/env | 16.4.6 | MIT |
| @next/swc-linux-x64-gnu | 16.4.6 | MIT |
| @protobufjs/aspromise | 1.1.2 | BSD-3-Clause |
| @protobufjs/base64 | 1.1.2 | BSD-3-Clause |
| @protobufjs/codegen | 2.0.5 | BSD-3-Clause |
| @protobufjs/eventemitter | 1.1.1 | BSD-3-Clause |
| @protobufjs/fetch | 1.1.1 | BSD-3-Clause |
| @protobufjs/float | 1.0.2 | BSD-3-Clause |
| @protobufjs/path | 1.1.2 | BSD-3-Clause |
| @protobufjs/pool | 1.1.0 | BSD-3-Clause |
| @protobufjs/utf8 | 1.1.2 | BSD-3-Clause |
| @swc/helpers | 0.5.23 | Apache-2.0 |
| @tailwindcss/node | 4.3.5 | MIT |
| @tailwindcss/oxide-linux-x64-gnu | 4.3.5 | MIT |
| @tailwindcss/oxide-wasm32-wasi | 4.3.5 | MIT |
| @tailwindcss/oxide | 4.3.5 | MIT |
| @tailwindcss/postcss | 4.3.5 | MIT |
| @tybys/wasm-util | 0.10.3 | MIT |
| @types/node | 24.19.2 | MIT |
| @types/trusted-types | 2.0.7 | MIT |
| @xmldom/xmldom | 0.8.15 | MIT |
| ansi-regex | 5.0.1 | MIT |
| ansi-styles | 4.3.0 | MIT |
| argparse | 1.0.10 | MIT |
| argparse | 2.0.1 | Python-2.0 |
| base64-js | 1.5.1 | MIT |
| baseline-browser-mapping | 2.11.39 | Apache-2.0 |
| bmp-js | 0.1.0 | MIT |
| camelcase | 5.3.1 | MIT |
| caniuse-lite | 1.0.30001828 | CC-BY-4.0 |
| client-only | 0.0.1 | MIT |
| cliui | 6.0.0 | ISC |
| color-convert | 2.0.1 | MIT |
| color-name | 1.1.4 | MIT |
| commander | 2.20.3 | MIT |
| core-util-is | 1.0.3 | MIT |
| decamelize | 1.2.0 | MIT |
| detect-libc | 2.1.2 | Apache-2.0 |
| dijkstrajs | 1.0.3 | MIT |
| dingbat-to-unicode | 1.0.2 | BSD-2-Clause |
| discontinuous-range | 1.0.0 | MIT |
| dompurify | 3.4.18 | (MPL-2.0 OR Apache-2.0) |
| duck | 0.1.12 | BSD |
| emoji-regex | 8.0.0 | MIT |
| enhanced-resolve | 5.27.0 | MIT |
| fflate | 0.8.3 | MIT |
| find-up | 4.1.0 | MIT |
| flatbuffers | 25.9.23 | Apache-2.0 |
| get-caller-file | 2.0.5 | ISC |
| graceful-fs | 4.2.12 | BlueOak-1.0.0 |
| guid-typescript | 1.0.9 | ISC |
| heic2any | 0.0.4 | MIT |
| idb-keyval | 6.3.0 | Apache-2.0 |
| immediate | 3.0.6 | MIT |
| inherits | 2.0.4 | ISC |
| is-fullwidth-code-point | 3.0.0 | MIT |
| is-url | 1.2.4 | MIT |
| isarray | 1.0.0 | MIT |
| jiti | 2.7.0 | MIT |
| jsbarcode | 3.12.3 | MIT |
| jsqr | 1.4.0 | Apache-2.0 |
| jszip | 3.10.2 | (MIT OR GPL-3.0-or-later) |
| lie | 3.3.0 | MIT |
| lightningcss-linux-x64-gnu | 1.33.0 | MPL-2.0 |
| lightningcss | 1.33.0 | MPL-2.0 |
| locate-path | 5.0.0 | MIT |
| long | 5.3.2 | Apache-2.0 |
| lop | 0.4.2 | BSD-2-Clause |
| magic-string | 1.4.5 | MIT |
| mammoth | 1.13.0 | BSD-2-Clause |
| marked | 18.2.0 | MIT |
| moo | 0.5.3 | BSD-3-Clause |
| nanoid | 3.3.20 | MIT |
| nearley | 2.20.1 | MIT |
| next | 16.4.6 | MIT |
| node-fetch | 2.7.0 | MIT |
| onnxruntime-common | 1.22.0 | MIT |
| onnxruntime-web | 1.22.0 | MIT |
| opencollective-postinstall | 2.0.3 | MIT |
| option | 0.2.4 | BSD-2-Clause |
| p-limit | 2.3.0 | MIT |
| p-locate | 4.1.0 | MIT |
| p-try | 2.2.0 | MIT |
| pako | 1.0.11 | (MIT AND Zlib) |
| path-exists | 4.0.0 | MIT |
| picocolors | 1.1.1 | ISC |
| platform | 1.3.6 | MIT |
| pngjs | 5.0.0 | MIT |
| postcss | 8.5.23 | MIT |
| postcss | 8.5.33 | MIT |
| process-nextick-args | 2.0.1 | MIT |
| protobufjs | 7.6.6 | BSD-3-Clause |
| qrcode | 1.5.4 | MIT |
| railroad-diagrams | 1.0.0 | CC0-1.0 |
| randexp | 0.4.6 | MIT |
| react-dom | 19.3.1 | MIT |
| react | 19.3.1 | MIT |
| readable-stream | 2.3.8 | MIT |
| regenerator-runtime | 0.13.11 | MIT |
| require-directory | 2.1.1 | MIT |
| require-main-filename | 2.0.0 | ISC |
| ret | 0.1.15 | MIT |
| safe-buffer | 5.1.2 | MIT |
| scheduler | 0.28.0 | MIT |
| semver | 7.8.6 | ISC |
| set-blocking | 2.0.0 | ISC |
| setimmediate | 1.0.5 | MIT |
| sharp | 0.35.5 | Apache-2.0 |
| source-map-js | 1.2.4 | BSD-3-Clause |
| sprintf-js | 1.0.3 | BSD-3-Clause |
| sql-formatter | 15.10.0 | MIT |
| string-width | 4.2.3 | MIT |
| string_decoder | 1.1.1 | MIT |
| strip-ansi | 6.0.1 | MIT |
| styled-jsx | 5.1.6 | MIT |
| tailwindcss | 4.3.5 | MIT |
| tapable | 2.3.4 | MIT |
| tesseract.js-core | 7.0.0 | Apache-2.0 |
| tesseract.js | 7.0.0 | Apache-2.0 |
| tr46 | 0.0.3 | MIT |
| tslib | 2.8.1 | 0BSD |
| tslib | 2.9.1 | 0BSD |
| turndown-plugin-gfm | 1.0.2 | MIT |
| turndown | 7.2.5 | MIT |
| underscore | 1.13.8 | MIT |
| undici-types | 7.24.6 | MIT |
| util-deprecate | 1.0.2 | MIT |
| wasm-feature-detect | 1.10.1 | Apache-2.0 |
| webidl-conversions | 3.0.1 | BSD-2-Clause |
| whatwg-url | 5.0.0 | MIT |
| which-module | 2.0.1 | ISC |
| wrap-ansi | 6.2.0 | MIT |
| xmlbuilder | 10.1.1 | MIT |
| y18n | 4.0.3 | ISC |
| yaml | 2.9.1 | ISC |
| yargs-parser | 18.1.3 | ISC |
| yargs | 15.4.1 | MIT |
| zlibjs | 0.3.1 | MIT |
