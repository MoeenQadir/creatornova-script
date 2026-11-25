"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { BUILD_CONFIG, DEFAULT_CONFIG, mergeConfig, type SiteConfig } from "@/lib/site/config";

declare global {
  interface Window {
    SITE_CONFIG?: unknown;
  }
}

const SiteContext = createContext<SiteConfig>(BUILD_CONFIG);

/** Settings as they stand in the visitor's browser (public/config.js). */
export function readRuntimeConfig(): SiteConfig {
  if (typeof window === "undefined" || !window.SITE_CONFIG) return BUILD_CONFIG;
  return mergeConfig(DEFAULT_CONFIG, window.SITE_CONFIG);
}

/**
 * Pages are pre-built with the settings from build time. If the site owner
 * edited public/config.js afterwards (without rebuilding), the browser picks
 * up the new values here and the page updates right after it loads.
 */
export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig>(BUILD_CONFIG);

  useEffect(() => {
    const live = readRuntimeConfig();
    if (JSON.stringify(live) === JSON.stringify(BUILD_CONFIG)) return;
    setConfig(live);
    if (live.siteName !== BUILD_CONFIG.siteName && document.title.includes(BUILD_CONFIG.siteName)) {
      document.title = document.title.split(BUILD_CONFIG.siteName).join(live.siteName);
    }
  }, []);

  return <SiteContext.Provider value={config}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteConfig {
  return useContext(SiteContext);
}

export function useEnabledSlugs(): (slug: string) => boolean {
  const { disabledTools } = useSite();
  return (slug) => !disabledTools.includes(slug);
}
