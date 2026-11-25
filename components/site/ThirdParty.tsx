"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { clearConsent, onConsent, readConsent, writeConsent, type Consent } from "./consent";
import { useSite } from "./SiteConfigProvider";

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number; pauseAdRequests?: number };
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function addScript(src: string, attrs: Record<string, string> = {}) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.appendChild(s);
}

/** Inserts HTML and runs any <script> tags inside it. */
export function injectHtml(target: Element, html: string) {
  const frag = document.createRange().createContextualFragment(html);
  target.appendChild(frag);
}

/**
 * Loads Google AdSense and Google Analytics when they are set in config.js.
 * With the cookie notice on, Analytics waits for "Accept"; ads load either
 * way, but only personalised after "Accept".
 */
export function ThirdParty() {
  const site = useSite();
  const [consent, setConsent] = useState<Consent>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setConsent(readConsent());
    setReady(true);
    return onConsent(setConsent);
  }, []);

  const adsOn = site.ads.enabled && /^ca-pub-\d{10,20}$/.test(site.ads.adsenseClient.trim());
  const decided = !site.cookieNotice || consent !== null;
  const personal = !site.cookieNotice || consent === "accepted";

  useEffect(() => {
    if (!ready || !adsOn || !decided) return;
    window.adsbygoogle = window.adsbygoogle || ([] as unknown as NonNullable<typeof window.adsbygoogle>);
    if (!personal) window.adsbygoogle.requestNonPersonalizedAds = 1;
    addScript(`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${site.ads.adsenseClient.trim()}`, { crossorigin: "anonymous" });
  }, [ready, adsOn, decided, personal, site.ads.adsenseClient]);

  useEffect(() => {
    const id = site.googleAnalyticsId.trim();
    if (!ready || !/^G-[A-Z0-9]{4,}$/i.test(id) || !personal) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer!.push(args);
    };
    window.gtag("js", new Date());
    window.gtag("config", id, { anonymize_ip: true });
    addScript(`https://www.googletagmanager.com/gtag/js?id=${id}`);
  }, [ready, personal, site.googleAnalyticsId]);

  useEffect(() => {
    if (!ready) return;
    const head = document.getElementById("custom-head");
    const body = document.getElementById("custom-body");
    if (head && site.customHeadHtml && !head.childElementCount) injectHtml(head, site.customHeadHtml);
    if (body && site.customBodyHtml && !body.childElementCount) injectHtml(body, site.customBodyHtml);
  }, [ready, site.customHeadHtml, site.customBodyHtml]);

  const needsNotice = site.cookieNotice && (adsOn || !!site.googleAnalyticsId.trim());
  return (
    <>
      <div id="custom-head" hidden />
      <div id="custom-body" />
      {ready && needsNotice && consent === null && (
        <div className="cookieBar" role="region" aria-label="Cookie notice">
          <p className="flex-1 text-ink">
            We use cookies for ads and to understand how the site is used. Your files are never uploaded.{" "}
            <Link href="/cookies/" className="font-semibold text-action underline">
              Learn more
            </Link>
          </p>
          <div className="flex shrink-0 gap-2">
            <button type="button" className="uiBtn uiBtnGhost !px-4 !py-2" onClick={() => writeConsent("rejected")}>
              Reject
            </button>
            <button type="button" className="uiBtn uiBtnPrimary !px-4 !py-2" onClick={() => writeConsent("accepted")}>
              Accept
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function CookieSettingsButton() {
  return (
    <button type="button" className="font-semibold text-action underline" onClick={() => clearConsent()}>
      Change cookie settings
    </button>
  );
}
