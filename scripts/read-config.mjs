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
// Optional, for the public demo only: DEMO_BUY_URL shows a small "buy this
// script" bar at the top of every page. Buyer builds never set it.
if (process.env.DEMO_BUY_URL && /^https:\/\//.test(process.env.DEMO_BUY_URL)) {
  config.demoBuy = {
    url: process.env.DEMO_BUY_URL,
    text: process.env.DEMO_BUY_TEXT || `This is a live demo of ${config.siteName}, a website script. Launch your own copy.`,
    button: process.env.DEMO_BUY_BUTTON || `Get ${config.siteName}`,
  };
}
writeFileSync(join(root, "lib", "site", "build-config.json"), JSON.stringify(config, null, 2) + "\n");
console.log(`[config] building "${config.siteName}" for ${config.siteUrl}`);
