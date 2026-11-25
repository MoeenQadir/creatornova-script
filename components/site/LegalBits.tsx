"use client";

import type { ReactNode } from "react";
import { useSite } from "./SiteConfigProvider";

/** Shows its content only when ads are switched on in config.js. */
export function IfAds({ children }: { children: ReactNode }) {
  const { ads } = useSite();
  return ads.enabled ? <>{children}</> : null;
}

export function IfAnalytics({ children }: { children: ReactNode }) {
  const { googleAnalyticsId } = useSite();
  return googleAnalyticsId.trim() ? <>{children}</> : null;
}

export function IfNoThirdParty({ children }: { children: ReactNode }) {
  const { ads, googleAnalyticsId } = useSite();
  return !ads.enabled && !googleAnalyticsId.trim() ? <>{children}</> : null;
}
