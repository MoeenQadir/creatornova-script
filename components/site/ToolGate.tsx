"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useSite } from "./SiteConfigProvider";

/** Hides a tool that the site owner switched off in config.js. */
export function ToolGate({ slug, children }: { slug: string; children: ReactNode }) {
  const { disabledTools } = useSite();
  if (!disabledTools.includes(slug)) return <>{children}</>;
  return (
    <div className="workspaceCard text-center">
      <p className="py-10 text-muted">
        This tool is not available on this site. <Link href="/tools/" className="font-semibold text-action underline">See all tools</Link>.
      </p>
    </div>
  );
}
