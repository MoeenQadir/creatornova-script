"use client";

import { companyOf } from "@/lib/site/config";
import { useSite } from "./SiteConfigProvider";

export function SiteName() {
  return <>{useSite().siteName}</>;
}

export function CompanyName() {
  return <>{companyOf(useSite())}</>;
}

export function SiteUrl() {
  return <>{useSite().siteUrl}</>;
}

export function ContactEmail({ link = true }: { link?: boolean }) {
  const { contactEmail } = useSite();
  if (!link) return <>{contactEmail}</>;
  return <a href={`mailto:${contactEmail}`}>{contactEmail}</a>;
}

export function GoverningLaw() {
  const { governingLaw } = useSite();
  return <>{governingLaw.trim() || "the country where the site owner is based"}</>;
}

export function Logo() {
  const { siteName, logoUrl, logoHeight } = useSite();
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt={siteName} style={{ height: logoHeight, width: "auto" }} />;
  }
  return (
    <>
      <span className="brandIcon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m12 3 1.9 5.8L20 10l-5 3.6L16.5 20 12 16.6 7.5 20 9 13.6 4 10l6.1-1.2z" />
        </svg>
      </span>
      <span>{siteName}</span>
    </>
  );
}
