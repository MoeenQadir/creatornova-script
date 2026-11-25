// Static build: reads public/config.js, then builds plain HTML/JS/CSS files
// into ./out. Upload the contents of ./out to any web host.
import { spawnSync } from "node:child_process";

const run = (cmd, args, env = process.env) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", env, shell: process.platform === "win32" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

run("node", ["scripts/read-config.mjs"]);
run("npx", ["next", "build"], { ...process.env, NEXT_TELEMETRY_DISABLED: "1" });
