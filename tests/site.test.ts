import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { CATEGORIES, DEFAULT_FEATURED, TOOLS } from "@/lib/site/catalog";
import { DEFAULT_CONFIG, mergeConfig } from "@/lib/site/config";

const loaders = readFileSync("components/tools/workspaceLoaders.tsx", "utf8");

describe("catalogue", () => {
  it("has 117 tools with unique slugs", () => {
    expect(TOOLS).toHaveLength(117);
    expect(new Set(TOOLS.map((t) => t.slug)).size).toBe(TOOLS.length);
  });
  it("gives every tool a workspace, a category and help text", () => {
    for (const t of TOOLS) {
      expect(loaders, t.slug).toContain(`"${t.slug}":`);
      expect(CATEGORIES.some((c) => c.key === t.category), t.slug).toBe(true);
      expect(t.steps).toHaveLength(3);
      expect(t.notes.length, t.slug).toBeGreaterThan(0);
      expect(t.description.length, t.slug).toBeLessThanOrEqual(170);
    }
  });
  it("features only real tools", () => {
    for (const s of DEFAULT_FEATURED) expect(TOOLS.some((t) => t.slug === s), s).toBe(true);
  });
  it("contains no brand of another product", () => {
    const src = readFileSync("lib/site/catalog.ts", "utf8") + loaders;
    expect(src.toLowerCase()).not.toContain("toolnexo");
  });
});

describe("config", () => {
  it("reads the shipped public/config.js", () => {
    const box = { window: {} as { SITE_CONFIG?: unknown } };
    vm.runInNewContext(readFileSync("public/config.js", "utf8"), box);
    const c = mergeConfig(DEFAULT_CONFIG, box.window.SITE_CONFIG);
    expect(c.siteName).toBe("CreatorNova");
    expect(c.ads.enabled).toBe(false);
  });
  it("ignores wrong types and bad colours, trims the URL", () => {
    const c = mergeConfig(DEFAULT_CONFIG, {
      siteName: 42,
      siteUrl: "https://a.com///",
      primaryColor: "red",
      theme: "neon",
      disabledTools: ["json-formatter", 3],
      ads: { enabled: true, slots: { header: "123" } },
    });
    expect(c.siteName).toBe("CreatorNova");
    expect(c.siteUrl).toBe("https://a.com");
    expect(c.primaryColor).toBe("");
    expect(c.theme).toBe("ocean");
    expect(c.disabledTools).toEqual(["json-formatter"]);
    expect(c.ads.enabled).toBe(true);
    expect(c.ads.slots.header).toBe("123");
    expect(c.ads.slots.footer).toBe("");
  });
});
