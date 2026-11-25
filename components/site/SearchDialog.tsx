"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icons";
import { TOOLS, categoryByKey, type Tool } from "@/lib/site/catalog";
import { useSite } from "./SiteConfigProvider";

function score(tool: Tool, q: string): number {
  const name = tool.name.toLowerCase();
  if (name === q) return 100;
  if (name.startsWith(q)) return 80;
  if (name.includes(q)) return 60;
  const words = q.split(/\s+/).filter(Boolean);
  const hay = `${tool.name} ${tool.title} ${tool.summary} ${categoryByKey(tool.category)?.name ?? ""}`.toLowerCase();
  const hits = words.filter((w) => hay.includes(w)).length;
  return hits === words.length ? 30 + hits : 0;
}

export function useToolSearch(query: string): Tool[] {
  const { disabledTools } = useSite();
  return useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = TOOLS.filter((t) => !disabledTools.includes(t.slug));
    if (!q) return list;
    return list
      .map((t) => ({ t, s: score(t, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.t);
  }, [query, disabledTools]);
}

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const results = useToolSearch(query).slice(0, 8);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    const t = setTimeout(() => input.current?.focus(), 10);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const go = (tool?: Tool) => {
    if (!tool) return;
    onClose();
    router.push(`/tools/${tool.slug}/`);
  };

  return (
    <div className="searchOverlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="searchPanel" role="dialog" aria-modal="true" aria-label="Search tools">
        <input
          ref={input}
          className="searchInput"
          placeholder="Search tools, e.g. resize, QR, JSON"
          value={query}
          aria-label="Search tools"
          aria-controls="search-results"
          aria-activedescendant={results[active] ? `sr-${results[active].slug}` : undefined}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              go(results[active]);
            }
          }}
        />
        <ul id="search-results" role="listbox" className="max-h-[60vh] overflow-y-auto py-2">
          {results.length === 0 && <li className="px-4 py-6 text-center text-muted">No tool matches “{query}”.</li>}
          {results.map((t, i) => (
            <li key={t.slug} id={`sr-${t.slug}`} role="option" aria-selected={i === active}>
              <Link href={`/tools/${t.slug}/`} className="searchResult" aria-selected={i === active} onClick={onClose} onMouseEnter={() => setActive(i)}>
                <span className="toolIcon !h-9 !w-9">
                  <Icon name={t.icon} size={18} />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{t.name}</span>
                  <span className="block truncate text-[0.84rem] text-muted">{t.summary}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
