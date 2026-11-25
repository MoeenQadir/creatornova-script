"use client";

import Link from "next/link";
import { CATEGORIES, TOOLS } from "@/lib/site/catalog";
import { companyOf } from "@/lib/site/config";
import { Logo } from "./Brand";
import { useSite } from "./SiteConfigProvider";

const SOCIAL: { key: keyof ReturnType<typeof useSite>["social"]; label: string }[] = [
  { key: "facebook", label: "Facebook" },
  { key: "x", label: "X" },
  { key: "instagram", label: "Instagram" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "youtube", label: "YouTube" },
];

export function SiteFooter() {
  const site = useSite();
  const enabled = TOOLS.filter((t) => !site.disabledTools.includes(t.slug));
  const year = new Date().getFullYear();
  const social = SOCIAL.filter((s) => site.social[s.key]);

  return (
    <footer className="siteFooter">
      <div className="container footerGrid">
        <div className="lg:col-span-2">
          <Link href="/" className="brandLink">
            <Logo />
          </Link>
          <p className="mt-3 max-w-xs text-[0.92rem] text-muted">{site.tagline}</p>
          {social.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-3 text-[0.88rem]">
              {social.map((s) => (
                <a key={s.key} href={site.social[s.key]} className="footerLink" rel="noopener noreferrer" target="_blank">
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </div>
        {CATEGORIES.slice(0, 3).map((c) => {
          const list = enabled.filter((t) => t.category === c.key).slice(0, 6);
          if (!list.length) return null;
          return (
            <div key={c.key}>
              <p className="footerTitle">{c.name}</p>
              {list.map((t) => (
                <Link key={t.slug} href={`/tools/${t.slug}/`} className="footerLink">
                  {t.name}
                </Link>
              ))}
            </div>
          );
        })}
        <div>
          <p className="footerTitle">Company</p>
          <Link href="/tools/" className="footerLink">All tools</Link>
          <Link href="/about/" className="footerLink">About</Link>
          <Link href="/contact/" className="footerLink">Contact</Link>
          <Link href="/privacy/" className="footerLink">Privacy policy</Link>
          <Link href="/terms/" className="footerLink">Terms of use</Link>
          <Link href="/cookies/" className="footerLink">Cookie policy</Link>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container flex flex-col gap-2 py-5 text-[0.85rem] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {companyOf(site)}. {site.footerText || "All rights reserved."}
          </p>
          <p>Files are processed in your browser and never uploaded.</p>
        </div>
      </div>
    </footer>
  );
}
