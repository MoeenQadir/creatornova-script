import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AdSlot } from "@/components/site/AdSlot";
import { DemoBar } from "@/components/site/DemoBar";
import { SiteConfigProvider } from "@/components/site/SiteConfigProvider";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ThirdParty } from "@/components/site/ThirdParty";
import { BUILD_CONFIG as site } from "@/lib/site/config";

const font = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-main", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.siteUrl),
  title: { default: `${site.siteName}: ${site.tagline}`, template: `%s | ${site.siteName}` },
  description: site.heroSubtitle,
  applicationName: site.siteName,
  openGraph: { type: "website", siteName: site.siteName },
  twitter: { card: "summary" },
  icons: site.faviconUrl ? { icon: site.faviconUrl } : { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

/*
 * Runs before the page paints: applies the theme, main colour, corner style
 * and light/dark mode from public/config.js (and the visitor's own switch),
 * so there is no flash of the wrong colours.
 */
const THEME_INIT = `(function(){try{var c=window.SITE_CONFIG||{},d=document.documentElement;
if(c.theme)d.dataset.theme=c.theme;if(c.corners)d.dataset.corners=c.corners;
if(/^#[0-9a-f]{6}$/i.test(c.primaryColor||"")){d.style.setProperty("--brand",c.primaryColor);d.style.setProperty("--brand-strong","color-mix(in srgb, "+c.primaryColor+" 82%, #000)");}
var m=c.colorMode||"light",s=null;try{s=localStorage.getItem("site-color-mode")}catch(e){}
if(s&&c.showModeToggle!==false)m=s;if(m==="auto")m=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
d.dataset.mode=m;if(c.faviconUrl){var l=document.querySelector("link[rel=icon]");if(l)l.href=c.faviconUrl;}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const style = site.primaryColor
    ? ({ "--brand": site.primaryColor, "--brand-strong": `color-mix(in srgb, ${site.primaryColor} 82%, #000)` } as React.CSSProperties)
    : undefined;
  return (
    <html
      lang="en"
      className={font.variable}
      data-theme={site.theme}
      data-corners={site.corners}
      data-mode={site.colorMode === "dark" ? "dark" : "light"}
      style={style}
      suppressHydrationWarning
    >
      <head>
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/config.js" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <SiteConfigProvider>
          <a href="#main" className="skipLink">
            Skip to content
          </a>
          <DemoBar />
          <SiteHeader />
          <AdSlot place="header" className="container" />
          <main id="main">{children}</main>
          <AdSlot place="footer" className="container" />
          <SiteFooter />
          <ThirdParty />
        </SiteConfigProvider>
      </body>
    </html>
  );
}
