// Reads public/config.js (a browser script that sets window.SITE_CONFIG) and
// writes its values to lib/site/build-config.json, so the static pages are
// built with the buyer's site name, address and colours.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "public", "config.js"), "utf8");
const sandbox = { window: {} };
try {
  vm.runInNewContext(source, sandbox, { timeout: 1000 });
} catch (err) {
  console.error("[config] public/config.js has a mistake and could not be read:");
  console.error("  " + (err && err.message ? err.message : err));
  console.error("  Check for a missing comma or quote near the line above.");
  process.exit(1);
}
const config = sandbox.window.SITE_CONFIG;
if (!config || typeof config !== "object") {
  console.error("[config] public/config.js must set window.SITE_CONFIG = { ... }");
  process.exit(1);
}
// Optional: SITE_URL set by the host's build settings overrides siteUrl
// (handy for a demo or staging copy without editing config.js).
if (process.env.SITE_URL && /^https?:\/\//.test(process.env.SITE_URL)) {
  config.siteUrl = process.env.SITE_URL.replace(/\/+$/, "");
}
writeFileSync(join(root, "lib", "site", "build-config.json"), JSON.stringify(config, null, 2) + "\n");
console.log(`[config] building "${config.siteName}" for ${config.siteUrl}`);
