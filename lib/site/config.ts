import buildConfig from "./build-config.json";

/**
 * Site settings. The buyer edits public/config.js; `npm run build` copies the
 * same values into build-config.json so the static pages ship with them, and
 * the browser re-reads public/config.js on every visit, so an edited
 * config.js takes effect even without a rebuild.
 */

export type AdPlace = "header" | "toolTop" | "toolBottom" | "sidebar" | "home" | "footer";
export const AD_PLACES: AdPlace[] = ["header", "toolTop", "toolBottom", "sidebar", "home", "footer"];

export type ThemeName = "ocean" | "emerald" | "sunset" | "violet" | "graphite";
export const THEMES: { key: ThemeName; label: string; color: string }[] = [
  { key: "ocean", label: "Ocean", color: "#2563eb" },
  { key: "emerald", label: "Emerald", color: "#059669" },
  { key: "sunset", label: "Sunset", color: "#ea580c" },
  { key: "violet", label: "Violet", color: "#7c3aed" },
  { key: "graphite", label: "Graphite", color: "#334155" },
];

export interface SiteConfig {
  siteName: string;
  tagline: string;
  siteUrl: string;
  logoUrl: string;
  logoHeight: number;
  faviconUrl: string;
  theme: ThemeName;
  primaryColor: string;
  colorMode: "light" | "dark" | "auto";
  showModeToggle: boolean;
  corners: "rounded" | "soft" | "sharp";
  heroTitle: string;
  heroSubtitle: string;
  featuredTools: string[];
  disabledTools: string[];
  contactEmail: string;
  companyName: string;
  governingLaw: string;
  social: { facebook: string; x: string; instagram: string; linkedin: string; youtube: string };
  footerText: string;
  ads: {
    enabled: boolean;
    adsenseClient: string;
    slots: Record<AdPlace, string>;
    customHtml: Record<AdPlace, string>;
  };
  googleAnalyticsId: string;
  cookieNotice: boolean;
  customHeadHtml: string;
  customBodyHtml: string;
}

const emptyPlaces = (): Record<AdPlace, string> => ({ header: "", toolTop: "", toolBottom: "", sidebar: "", home: "", footer: "" });

export const DEFAULT_CONFIG: SiteConfig = {
  siteName: "CreatorNova",
  tagline: "Free image, text, developer and design tools that work right in your browser",
  siteUrl: "https://www.example.com",
  logoUrl: "",
  logoHeight: 32,
  faviconUrl: "",
  theme: "ocean",
  primaryColor: "",
  colorMode: "light",
  showModeToggle: true,
  corners: "rounded",
  heroTitle: "The toolkit for creators and developers",
  heroSubtitle:
    "Edit images, remove backgrounds, format code, write meta tags, make QR codes and record audio. Free and private: everything runs on your own device.",
  featuredTools: [],
  disabledTools: [],
  contactEmail: "hello@example.com",
  companyName: "",
  governingLaw: "",
  social: { facebook: "", x: "", instagram: "", linkedin: "", youtube: "" },
  footerText: "",
  ads: { enabled: false, adsenseClient: "", slots: emptyPlaces(), customHtml: emptyPlaces() },
  googleAnalyticsId: "",
  cookieNotice: true,
  customHeadHtml: "",
  customBodyHtml: "",
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Deep-merges user settings over the defaults, ignoring wrong types. */
export function mergeConfig(base: SiteConfig, input: unknown): SiteConfig {
  const walk = (b: unknown, u: unknown): unknown => {
    if (u === undefined || u === null) return b;
    if (isObj(b)) {
      if (!isObj(u)) return b;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(b)) out[k] = walk(b[k], u[k]);
      return out;
    }
    if (Array.isArray(b)) return Array.isArray(u) ? u.filter((x) => typeof x === "string") : b;
    return typeof u === typeof b ? u : b;
  };
  const merged = walk(base, input) as SiteConfig;
  merged.siteUrl = merged.siteUrl.replace(/\/+$/, "");
  if (!THEMES.some((t) => t.key === merged.theme)) merged.theme = "ocean";
  if (!/^#[0-9a-f]{6}$/i.test(merged.primaryColor)) merged.primaryColor = "";
  return merged;
}

/** The settings the static pages were built with. */
export const BUILD_CONFIG: SiteConfig = mergeConfig(DEFAULT_CONFIG, buildConfig);

export function companyOf(c: SiteConfig): string {
  return c.companyName.trim() || c.siteName;
}
