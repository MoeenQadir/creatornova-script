// Makes the marketplace download: release/creatornova-<version>.zip containing
//   upload/          the ready website (copy of ./out)
//   upload.zip       the same, zipped, for "Extract" in cPanel
//   source/          the full project without node_modules and build output
//   documentation/   the buyer guide
// Run `npm run build` first.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const out = join(root, "out");
if (!existsSync(join(out, "index.html"))) {
  console.error("[package] Run `npm run build` first.");
  process.exit(1);
}

const SKIP = new Set(["node_modules", ".next", "out", "release", ".git", ".vercel"]);
const SKIP_FILES = new Set(["next-env.d.ts", "tsconfig.tsbuildinfo"]);
function collect(dir, base, prefix, files, skip = true) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (skip && (SKIP.has(name) || SKIP_FILES.has(name))) continue;
    if (skip && relative(root, p).startsWith(join("public", "wasm"))) continue;
    if (statSync(p).isDirectory()) collect(p, base, prefix, files, skip);
    else files[`${prefix}${relative(base, p).split("\\").join("/")}`] = readFileSync(p);
  }
  return files;
}

const site = collect(out, out, "", {}, false);
const uploadZip = zipSync(site, { level: 9 });
const all = {
  ...Object.fromEntries(Object.entries(site).map(([k, v]) => [`upload/${k}`, v])),
  "upload.zip": uploadZip,
  ...collect(root, root, "source/", {}),
  ...collect(join(root, "documentation"), join(root, "documentation"), "documentation/", {}),
};
mkdirSync(join(root, "release"), { recursive: true });
const file = join(root, "release", `creatornova-${version}.zip`);
writeFileSync(file, zipSync(all, { level: 9 }));
console.log(`[package] ${relative(root, file)}: ${(statSync(file).size / 1e6).toFixed(1)} MB, ${Object.keys(all).length} files`);
