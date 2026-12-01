# CreatorNova: Creator & Developer Tools Website

117 image, text, developer, SEO, design, generator and audio/video tools that run entirely in the
browser. A static website: no server, no database, no file uploads.

**Live demo:** https://creatornova-demo.pages.dev

- **Buyer documentation:** `documentation/index.html`
- **Settings:** `public/config.js`, or the no-code page at `/setup/`
- **Tool texts and categories:** `lib/site/catalog.ts`
- **AI coding assistants:** `CLAUDE.md` and `.cursorrules`

## Commands

```bash
npm ci           # install
npm run dev      # http://localhost:3000
npm run build    # static website in ./out
npm test         # unit tests
npm run typecheck
npm run package  # release zip for marketplaces in ./release
```

## How it is built

- Next.js 16 static export (`output: "export"`, `trailingSlash: true`), React 19,
  TypeScript, Tailwind CSS 4.
- `scripts/read-config.mjs` copies `public/config.js` into
  `lib/site/build-config.json` before every build, so the HTML ships with the
  owner's name and address. In the browser, `public/config.js` is read again,
  so an edited config.js works on an already-built site.
  A `SITE_URL` environment variable at build time overrides `siteUrl`
  (useful for a demo or staging copy).
- Themes and dark mode are CSS variables in `app/globals.css`; Tailwind's
  colour tokens point at those variables.
- `scripts/copy-wasm.mjs` copies the WebAssembly files (AVIF encoder, OCR, ONNX Runtime) into
  `public/wasm/` before every build.
- Each tool is its own code chunk (`components/tools/workspaceLoaders.tsx`),
  loaded only on that tool's page.

## Licences

See `THIRD-PARTY-NOTICES.md`.
