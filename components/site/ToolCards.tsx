"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icons";
import { CATEGORIES, DEFAULT_FEATURED, TOOLS, type CategoryKey, type Tool } from "@/lib/site/catalog";
import { useSite } from "./SiteConfigProvider";

export function ToolCard({ tool }: { tool: Tool }) {
  return (
    <Link href={`/tools/${tool.slug}/`} className="toolCard group">
      <span className="toolIcon">
        <Icon name={tool.icon} size={22} />
      </span>
      <span className="min-w-0">
        <h3 className="group-hover:text-action">{tool.name}</h3>
        <p>{tool.summary}</p>
      </span>
    </Link>
  );
}

export function ToolGrid({ tools }: { tools: Tool[] }) {
  const { disabledTools } = useSite();
  const list = tools.filter((t) => !disabledTools.includes(t.slug));
  return (
    <div className="toolGrid">
      {list.map((t) => (
        <ToolCard key={t.slug} tool={t} />
      ))}
    </div>
  );
}

export function FeaturedTools() {
  const { featuredTools, disabledTools } = useSite();
  const slugs = featuredTools.length ? featuredTools : DEFAULT_FEATURED;
  const list = slugs
    .map((s) => TOOLS.find((t) => t.slug === s))
    .filter((t): t is Tool => !!t && !disabledTools.includes(t.slug));
  return <ToolGrid tools={list} />;
}

/** Every tool, with category tabs. */
export function ToolBrowser() {
  const [tab, setTab] = useState<CategoryKey | "all">("all");
  const { disabledTools } = useSite();
  const cats = CATEGORIES.filter((c) => TOOLS.some((t) => t.category === c.key && !disabledTools.includes(t.slug)));
  const list = tab === "all" ? TOOLS : TOOLS.filter((t) => t.category === tab);
  return (
    <>
      <div className="tabs" role="tablist" aria-label="Tool categories">
        <button type="button" role="tab" className="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>
          All tools
        </button>
        {cats.map((c) => (
          <button key={c.key} type="button" role="tab" className="tab" aria-selected={tab === c.key} onClick={() => setTab(c.key)}>
            {c.name}
          </button>
        ))}
      </div>
      <ToolGrid tools={list} />
    </>
  );
}
