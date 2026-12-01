# CreatorNova: guide for AI coding assistants

This file tells Claude Code, Cursor, Copilot and similar tools how this
project is built, so they can change it safely. The same rules are in
`.cursorrules` for Cursor.

## What this project is

A static website with 117 image, text, developer, SEO, design, generator and
media tools in 7 categories. Every tool runs in the visitor's browser: there
is no server, no database and no file upload. The build output in `out/` can
be put on any static host.

Two tools download data once, on demand: Image to Text fetches its language
data from jsDelivr, and the Background Remover fetches its AI model from
Hugging Face. Visitor files still stay on the device.

Stack: Next.js 16 (App Router, `output: "export"`, `trailingSlash: true`),
React 19, TypeScript (strict), Tailwind CSS 4. Tests use Vitest.

## Commands

```bash
npm ci            # install exact versions
npm run dev       # dev server on http://localhost:3000
npm run typecheck # tsc --noEmit
npm test          # vitest run
npm run build     # static site in ./out (runs scripts/build.mjs)
npm run package   # release zip in ./release (run build first)
```

Run `npm run typecheck` and `npm test` after every change, and
`npm run build` before you finish.

## Where things live

| Path | What it holds |
| --- | --- |
| `public/config.js` | All site settings (name, logo, colours, theme, home text, featured and hidden tools, contact, social links, ads, analytics). The owner edits only this file. |
| `scripts/read-config.mjs` | Copies `public/config.js` into `lib/site/build-config.json` before a build. `SITE_URL` and `DEMO_BUY_URL` environment variables are optional build-time overrides. |
| `scripts/copy-wasm.mjs` | Runs before `dev` and `build`. Copies the WebAssembly files (AVIF encoder, Tesseract, ONNX Runtime) from `node_modules` into `public/wasm/`. That folder is generated and git-ignored: never edit it by hand. |
| `public/workers/bg-remove.js` | Web worker for the Background Remover (ONNX Runtime). |
| `lib/site/config.ts` | Types, defaults and validation for the settings. The browser re-reads `public/config.js` at runtime, so an edited config works without a rebuild. |
| `lib/site/catalog.ts` | Every category (`image`, `text`, `dev`, `seo`, `design`, `make`, `media`) and tool: slug, name, icon, page title, summary, description, 3 steps and notes. Tool order here is the order on the site. |
| `components/tools/workspaceLoaders.tsx` | Maps each tool slug to its React workspace with `next/dynamic`, so each tool page loads only its own code. |
| `components/tools/generators/`, `developer/`, `text/`, `calculators/` | One client component per tool (the "workspace"): files, images and media in `generators/`, code and data in `developer/`, text converters in `text/`. |
| `components/tools/shared/` | Shared UI: `FileUpload`, `LocalRunner` (choose file, process in the tab, download), `TextTransform` (paste text, get converted text), `Fields`, `Workbench` (`SegmentedControl`, `DualPane`, `CopyButton`, `StatCard`, `BeforeAfterCompare`, charts), `canvas.ts` (`downloadBlob`, `canvasToBlob`). |
| `lib/tools/*.logic.ts` | Pure logic for the tools (no React). Put testable code here. |
| `components/site/` | Header, footer, hero, search (Ctrl+K), setup wizard, ad slots, consent, theme toggle, demo bar. |
| `app/` | Routes: home, `/tools/`, `/tools/[slug]/`, `/category/[key]/`, `/setup/`, legal pages, sitemap, robots. |
| `app/globals.css`, `styles/tools.css` | Themes and dark mode as CSS variables; Tailwind colour tokens point at them. |
| `documentation/index.html` | The buyer guide. Update it when you change how settings work. |
| `tests/` | Vitest tests. `tests/site.test.ts` checks the catalogue and config. |

## How to add a tool

1. Write the logic as pure functions in `lib/tools/<name>.logic.ts` and add a
   test in `tests/`.
2. Create the workspace component in the matching folder under
   `components/tools/`. Start the file with `"use client";` and export a
   named component. Reuse `TextTransform` for text-in, text-out tools and
   `FileUpload` or `LocalRunner` for file tools.
3. Register it in `components/tools/workspaceLoaders.tsx`: add a
   `dynamic(() => import(...).then((m) => m.Name), { ssr: false, ... })`
   line and a `"your-slug": Name` entry in `WORKSPACE_COMPONENTS`.
4. Add a `Tool` entry in `lib/site/catalog.ts` with the same slug, an
   existing `CategoryKey`, an icon from `lib/tools/iconNames.ts`, exactly 3
   steps, at least one note and a description of 170 characters or fewer.
5. Update the tool count in `tests/site.test.ts`, then run typecheck, tests
   and build. The new page, sitemap entry and search result appear on their
   own.

If a new library ships a `.wasm` file, add it to the list in
`scripts/copy-wasm.mjs` and load it from `/wasm/...`.

To remove a tool for one site, prefer `disabledTools` in `public/config.js`
over deleting code.

## Rules

- Keep everything in the browser. Do not add a backend, API route, server
  action or anything that uploads the visitor's files. The site must still
  export as plain static files.
- Do not break `public/config.js`: keep its keys, comments and plain
  JavaScript format. New settings need a default and validation in
  `lib/site/config.ts`, a field in the setup wizard if the owner should
  change it, and a line in `documentation/index.html`.
- Use the theme CSS variables and existing Tailwind tokens (`bg-surface`,
  `text-ink`, `border-line`) instead of fixed colours such as `bg-white`, so
  all 5 themes and dark mode keep working.
- Load heavy libraries (image codecs, OCR, AI models, audio encoders) only
  inside a tool workspace with a dynamic import, never in shared layout code.
- Tool text is written for ordinary visitors: short, plain sentences, no
  marketing claims.
- Third-party code must use a permissive licence (MIT, Apache 2.0, BSD,
  ISC). The two existing LGPL parts (lamejs, libheif inside heic2any) are
  documented in `THIRD-PARTY-NOTICES.md`; do not add GPL code. Add every new
  library to `THIRD-PARTY-NOTICES.md`.
- Ads, Google Analytics and the cookie notice are controlled from
  `public/config.js`. Ads stay off until the owner turns them on, and
  personalised ads or analytics load only after consent.
