"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icons";
import { CATEGORIES, DEFAULT_FEATURED, TOOLS } from "@/lib/site/catalog";
import { AD_PLACES, DEFAULT_CONFIG, THEMES, mergeConfig, type AdPlace, type SiteConfig } from "@/lib/site/config";
import { readRuntimeConfig } from "./SiteConfigProvider";

const PLACE_LABEL: Record<AdPlace, string> = {
  header: "Under the menu (every page)",
  toolTop: "Above the tool",
  toolBottom: "Under the tool",
  sidebar: "Sidebar on tool pages (wide screens)",
  home: "Home page, between sections",
  footer: "Above the footer (every page)",
};

/** Writes the settings as a commented config.js the owner can upload. */
export function toConfigJs(c: SiteConfig): string {
  const j = (v: unknown) => JSON.stringify(v);
  const places = (o: Record<AdPlace, string>) => AD_PLACES.map((p) => `      ${p}: ${j(o[p])},`).join("\n");
  return `/*
 * SITE SETTINGS, made with the /setup/ page.
 * Upload this file to your website as /config.js (replace the old one).
 * Full help: documentation/index.html
 */
window.SITE_CONFIG = {
  // ---- Brand
  siteName: ${j(c.siteName)},
  tagline: ${j(c.tagline)},
  siteUrl: ${j(c.siteUrl)},
  logoUrl: ${j(c.logoUrl)},
  logoHeight: ${c.logoHeight},
  faviconUrl: ${j(c.faviconUrl)},

  // ---- Look: theme "ocean" | "emerald" | "sunset" | "violet" | "graphite"
  theme: ${j(c.theme)},
  primaryColor: ${j(c.primaryColor)},
  colorMode: ${j(c.colorMode)}, // "light" | "dark" | "auto"
  showModeToggle: ${c.showModeToggle},
  corners: ${j(c.corners)}, // "rounded" | "soft" | "sharp"

  // ---- Home page
  heroTitle: ${j(c.heroTitle)},
  heroSubtitle: ${j(c.heroSubtitle)},
  featuredTools: ${j(c.featuredTools)},

  // ---- Tools switched off
  disabledTools: ${j(c.disabledTools)},

  // ---- Contact and company
  contactEmail: ${j(c.contactEmail)},
  companyName: ${j(c.companyName)},
  governingLaw: ${j(c.governingLaw)},
  social: {
    facebook: ${j(c.social.facebook)},
    x: ${j(c.social.x)},
    instagram: ${j(c.social.instagram)},
    linkedin: ${j(c.social.linkedin)},
    youtube: ${j(c.social.youtube)},
  },
  footerText: ${j(c.footerText)},

  // ---- Advertising
  ads: {
    enabled: ${c.ads.enabled},
    adsenseClient: ${j(c.ads.adsenseClient)},
    slots: {
${places(c.ads.slots)}
    },
    customHtml: {
${places(c.ads.customHtml)}
    },
  },

  // ---- Analytics and cookies
  googleAnalyticsId: ${j(c.googleAnalyticsId)},
  cookieNotice: ${c.cookieNotice},

  // ---- Advanced
  customHeadHtml: ${j(c.customHeadHtml)},
  customBodyHtml: ${j(c.customBodyHtml)},
};
`;
}

export function toSitemap(c: SiteConfig): string {
  const base = c.siteUrl.replace(/\/+$/, "");
  const urls = [
    "/", "/tools/", "/about/", "/contact/", "/privacy/", "/terms/", "/cookies/",
    ...CATEGORIES.map((x) => `/category/${x.key}/`),
    ...TOOLS.filter((t) => !c.disabledTools.includes(t.slug)).map((t) => `/tools/${t.slug}/`),
  ];
  const day = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${base}${u}</loc><lastmod>${day}</lastmod></url>`)
    .join("\n")}\n</urlset>\n`;
}

export function toRobots(c: SiteConfig): string {
  return `User-Agent: *\nAllow: /\nDisallow: /setup/\n\nSitemap: ${c.siteUrl.replace(/\/+$/, "")}/sitemap.xml\n`;
}

export function toAdsTxt(c: SiteConfig): string {
  const pub = c.ads.adsenseClient.trim().replace(/^ca-/, "");
  return /^pub-\d{10,20}$/.test(pub) ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : "";
}

function download(name: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="setupField">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Card({ title, icon, children }: { title: string; icon: Parameters<typeof Icon>[0]["name"]; children: ReactNode }) {
  return (
    <section className="infoCard">
      <h2 className="flex items-center gap-2">
        <span className="toolIcon !h-9 !w-9"><Icon name={icon} size={18} /></span>
        {title}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function SetupWizard() {
  const [c, setC] = useState<SiteConfig>(DEFAULT_CONFIG);
  const [copied, setCopied] = useState(false);

  useEffect(() => setC(readRuntimeConfig()), []);

  // Live preview of the colours on this page.
  useEffect(() => {
    const d = document.documentElement;
    d.dataset.theme = c.theme;
    d.dataset.corners = c.corners;
    if (c.primaryColor) {
      d.style.setProperty("--brand", c.primaryColor);
      d.style.setProperty("--brand-strong", `color-mix(in srgb, ${c.primaryColor} 82%, #000)`);
    } else {
      d.style.removeProperty("--brand");
      d.style.removeProperty("--brand-strong");
    }
  }, [c.theme, c.corners, c.primaryColor]);

  const set = (patch: Partial<SiteConfig>) => setC((x) => mergeConfig(DEFAULT_CONFIG, { ...x, ...patch }));
  const setAds = (patch: Partial<SiteConfig["ads"]>) => set({ ads: { ...c.ads, ...patch } });
  const text = (k: keyof SiteConfig) => ({
    value: String(c[k] ?? ""),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set({ [k]: e.target.value } as Partial<SiteConfig>),
  });

  const configJs = useMemo(() => toConfigJs(c), [c]);
  const adsTxt = toAdsTxt(c);
  const featured = c.featuredTools.length ? c.featuredTools : DEFAULT_FEATURED;
  const urlOk = /^https?:\/\/[^\s/]+\.[^\s/]+$/i.test(c.siteUrl.trim()) && !c.siteUrl.includes("example.com");

  return (
    <div className="container section">
      <p className="eyebrow">Site owner</p>
      <h1 className="sectionTitle !text-[2rem]">Set up your website</h1>
      <p className="sectionText mb-2">
        Fill in the form, press <strong>Download config.js</strong>, and upload that file to your website in place of the old
        config.js. Nothing you type here is sent anywhere.
      </p>
      <p className="mb-8 text-[0.9rem] text-muted">This page is hidden from search engines. You may delete the /setup/ folder from your server when you are done.</p>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card title="Brand" icon="star">
            <Field label="Site name"><input className="setupInput" {...text("siteName")} /></Field>
            <Field label="Website address" hint="For example https://www.yoursite.com (no slash at the end)">
              <input className="setupInput" {...text("siteUrl")} />
            </Field>
            <Field label="Tagline"><input className="setupInput" {...text("tagline")} /></Field>
            <Field label="Contact email"><input className="setupInput" type="email" {...text("contactEmail")} /></Field>
            <Field label="Logo URL" hint="Upload your logo to the site (e.g. /logo.png). Empty = icon + name.">
              <input className="setupInput" {...text("logoUrl")} />
            </Field>
            <Field label="Logo height (px)">
              <input className="setupInput" type="number" min={16} max={80} value={c.logoHeight} onChange={(e) => set({ logoHeight: Number(e.target.value) || 32 })} />
            </Field>
            <Field label="Favicon URL" hint="Empty = built-in icon"><input className="setupInput" {...text("faviconUrl")} /></Field>
            <Field label="Company name" hint="Used on legal pages. Empty = site name"><input className="setupInput" {...text("companyName")} /></Field>
          </Card>

          <Card title="Look" icon="palette">
            <div className="setupField sm:col-span-2">
              <span>Colour theme</span>
              <div className="flex flex-wrap gap-2">
                {THEMES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => set({ theme: t.key, primaryColor: "" })}
                    className="tab flex items-center gap-2"
                    aria-selected={c.theme === t.key && !c.primaryColor}
                  >
                    <span className="h-4 w-4 rounded-full" style={{ background: t.color }} /> {t.label}
                  </button>
                ))}
              </div>
            </div>
            <Field label="Or your own main colour" hint="Overrides the theme colour">
              <div className="flex gap-2">
                <input type="color" className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-transparent" value={c.primaryColor || THEMES.find((t) => t.key === c.theme)!.color} onChange={(e) => set({ primaryColor: e.target.value })} />
                <input className="setupInput" placeholder="#2563eb" {...text("primaryColor")} />
              </div>
            </Field>
            <Field label="Light or dark">
              <select className="setupInput" {...text("colorMode")}>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="auto">Follow visitor&apos;s device</option>
              </select>
            </Field>
            <Field label="Corners">
              <select className="setupInput" {...text("corners")}>
                <option value="rounded">Rounded</option>
                <option value="soft">Soft</option>
                <option value="sharp">Sharp</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-[0.92rem]">
              <input type="checkbox" checked={c.showModeToggle} onChange={(e) => set({ showModeToggle: e.target.checked })} />
              Show the light/dark switch to visitors
            </label>
          </Card>

          <Card title="Home page" icon="globe">
            <Field label="Main heading"><input className="setupInput" {...text("heroTitle")} /></Field>
            <Field label="Text under the heading"><textarea className="setupInput" rows={3} {...text("heroSubtitle")} /></Field>
            <div className="setupField sm:col-span-2">
              <span>Popular tools (shown first, in this order)</span>
              <div className="flex flex-wrap gap-1.5">
                {TOOLS.map((t) => {
                  const on = featured.includes(t.slug);
                  return (
                    <button
                      key={t.slug}
                      type="button"
                      className="tab !px-3 !py-1.5 !text-[0.8rem]"
                      aria-selected={on}
                      onClick={() => set({ featuredTools: on ? featured.filter((s) => s !== t.slug) : [...featured, t.slug] })}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          <Card title="Tools" icon="grid">
            <div className="setupField sm:col-span-2">
              <span>Untick a tool to hide it from your site</span>
              <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                {TOOLS.map((t) => (
                  <label key={t.slug} className="flex items-center gap-2 py-0.5 text-[0.9rem]">
                    <input
                      type="checkbox"
                      checked={!c.disabledTools.includes(t.slug)}
                      onChange={(e) =>
                        set({ disabledTools: e.target.checked ? c.disabledTools.filter((s) => s !== t.slug) : [...c.disabledTools, t.slug] })
                      }
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            </div>
          </Card>

          <Card title="Advertising" icon="coin">
            <label className="flex items-center gap-2 text-[0.92rem] sm:col-span-2">
              <input type="checkbox" checked={c.ads.enabled} onChange={(e) => setAds({ enabled: e.target.checked })} />
              Show ads on my site
            </label>
            <Field label="AdSense publisher ID" hint="Looks like ca-pub-1234567890123456">
              <input className="setupInput" value={c.ads.adsenseClient} onChange={(e) => setAds({ adsenseClient: e.target.value.trim() })} />
            </Field>
            <div />
            {AD_PLACES.map((p) => (
              <Field key={p} label={PLACE_LABEL[p]} hint="AdSense ad unit ID (numbers), or leave empty">
                <input className="setupInput" value={c.ads.slots[p]} onChange={(e) => setAds({ slots: { ...c.ads.slots, [p]: e.target.value.trim() } })} />
              </Field>
            ))}
            <details className="sm:col-span-2">
              <summary className="cursor-pointer font-semibold text-action">Use ad code from another network</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {AD_PLACES.map((p) => (
                  <Field key={p} label={PLACE_LABEL[p]}>
                    <textarea className="setupInput font-mono text-[0.8rem]" rows={3} value={c.ads.customHtml[p]} onChange={(e) => setAds({ customHtml: { ...c.ads.customHtml, [p]: e.target.value } })} />
                  </Field>
                ))}
              </div>
            </details>
          </Card>

          <Card title="Analytics, cookies and legal" icon="shield">
            <Field label="Google Analytics 4 ID" hint="Looks like G-XXXXXXXXXX"><input className="setupInput" {...text("googleAnalyticsId")} /></Field>
            <Field label="Governing law for the Terms page" hint="e.g. England and Wales, the State of California"><input className="setupInput" {...text("governingLaw")} /></Field>
            <label className="flex items-center gap-2 text-[0.92rem] sm:col-span-2">
              <input type="checkbox" checked={c.cookieNotice} onChange={(e) => set({ cookieNotice: e.target.checked })} />
              Show a cookie notice (recommended with ads or analytics)
            </label>
            <Field label="Footer text" hint="Empty = All rights reserved."><input className="setupInput" {...text("footerText")} /></Field>
            {(["facebook", "x", "instagram", "linkedin", "youtube"] as const).map((k) => (
              <Field key={k} label={`${k === "x" ? "X (Twitter)" : k[0].toUpperCase() + k.slice(1)} link`}>
                <input className="setupInput" value={c.social[k]} onChange={(e) => set({ social: { ...c.social, [k]: e.target.value.trim() } })} />
              </Field>
            ))}
            <Field label="Extra code in <head>" hint="Verification tags and similar"><textarea className="setupInput font-mono text-[0.8rem]" rows={3} {...text("customHeadHtml")} /></Field>
            <Field label="Extra code at the end of the page" hint="Chat widgets and similar"><textarea className="setupInput font-mono text-[0.8rem]" rows={3} {...text("customBodyHtml")} /></Field>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <section className="infoCard">
            <h2>Your files</h2>
            {!urlOk && (
              <p className="mb-3 rounded-lg border border-warning/30 bg-warning/5 p-3 text-[0.88rem] text-warning">
                Enter your real website address under Brand before making the sitemap.
              </p>
            )}
            <div className="grid gap-2">
              <button type="button" className="uiBtn uiBtnPrimary w-full" onClick={() => download("config.js", configJs, "text/javascript")}>
                <Icon name="download" size={18} /> Download config.js
              </button>
              <button
                type="button"
                className="uiBtn uiBtnGhost w-full"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(configJs);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  } catch {
                    /* clipboard blocked: use the download instead */
                  }
                }}
              >
                <Icon name="copy" size={18} /> {copied ? "Copied" : "Copy config.js"}
              </button>
              <button type="button" className="uiBtn uiBtnGhost w-full" disabled={!urlOk} onClick={() => download("sitemap.xml", toSitemap(c), "application/xml")}>
                sitemap.xml
              </button>
              <button type="button" className="uiBtn uiBtnGhost w-full" disabled={!urlOk} onClick={() => download("robots.txt", toRobots(c))}>
                robots.txt
              </button>
              <button type="button" className="uiBtn uiBtnGhost w-full" disabled={!adsTxt} onClick={() => download("ads.txt", adsTxt)}>
                ads.txt (for AdSense)
              </button>
            </div>
            <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-[0.88rem] text-muted">
              <li>Upload the files to the main folder of your website (where index.html is), replacing the old ones.</li>
              <li>Open your site and refresh. Changes show at once.</li>
              <li>Submit /sitemap.xml in Google Search Console.</li>
            </ol>
          </section>
          <section className="infoCard !p-4">
            <p className="mb-2 text-[0.85rem] font-semibold text-muted">Preview</p>
            <div className="flex items-center gap-2 text-[1.05rem] font-extrabold text-primary">
              <span className="brandIcon !h-8 !w-8"><Icon name="file" size={16} /></span>
              {c.siteName || "Your site"}
            </div>
            <button type="button" className="uiBtn uiBtnPrimary mt-3">Main button</button>
          </section>
        </aside>
      </div>
    </div>
  );
}
