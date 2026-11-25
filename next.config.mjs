/** @type {import('next').NextConfig} */
const nextConfig = {
  // Plain HTML/CSS/JS files in ./out: upload them to any web host.
  output: "export",
  // /tools/json-formatter/ is saved as tools/json-formatter/index.html, which every
  // host (Apache, Nginx, cPanel, Vercel, Netlify...) serves without rules.
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  // WebAssembly loaders (for example tesseract) contain a Node-only branch that
  // requires "fs"/"path". Browser bundles never take it.
  turbopack: {
    resolveAlias: {
      fs: { browser: "./lib/empty-module.ts" },
      path: { browser: "./lib/empty-module.ts" },
    },
  },
};

export default nextConfig;
