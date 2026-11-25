"use client";

import { useEffect, useRef, useState } from "react";
import type { AdPlace } from "@/lib/site/config";
import { onConsent, readConsent } from "./consent";
import { injectHtml } from "./ThirdParty";
import { useSite } from "./SiteConfigProvider";

/**
 * One ad place. It takes no space at all unless ads are switched on in
 * config.js and an ad unit (or custom ad code) is set for this place.
 */
export function AdSlot({ place, className = "" }: { place: AdPlace; className?: string }) {
  const site = useSite();
  const box = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);
  const [decided, setDecided] = useState(false);

  const custom = site.ads.customHtml[place]?.trim() ?? "";
  const slot = site.ads.slots[place]?.trim() ?? "";
  const client = site.ads.adsenseClient.trim();
  const useAdsense = !custom && !!slot && /^ca-pub-\d{10,20}$/.test(client);
  const active = site.ads.enabled && (!!custom || useAdsense);

  useEffect(() => {
    const check = () => setDecided(!site.cookieNotice || readConsent() !== null);
    check();
    return onConsent(check);
  }, [site.cookieNotice]);

  useEffect(() => {
    if (!active || !decided || !box.current) return;
    if (custom) {
      if (!box.current.dataset.filled) {
        box.current.dataset.filled = "1";
        injectHtml(box.current, custom);
      }
      return;
    }
    if (pushed.current) return;
    pushed.current = true;
    try {
      window.adsbygoogle = window.adsbygoogle || ([] as unknown as NonNullable<typeof window.adsbygoogle>);
      window.adsbygoogle.push({});
    } catch {
      /* AdSense not ready (blocked by an ad blocker): leave the place empty */
    }
  }, [active, decided, custom]);

  if (!active) return null;
  return (
    <div className={`adBox ${className}`}>
      <span className="adLabel">Advertisement</span>
      <div ref={box}>
        {useAdsense && (
          <ins className="adsbygoogle" style={{ display: "block" }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
        )}
      </div>
    </div>
  );
}
