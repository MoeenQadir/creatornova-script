"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icons";
import { CATEGORIES, TOOLS } from "@/lib/site/catalog";
import { Logo } from "./Brand";
import { ModeToggle } from "./ModeToggle";
import { SearchDialog } from "./SearchDialog";
import { useSite } from "./SiteConfigProvider";

const QUICK = ["background-remover", "image-compressor", "qr-code-generator", "json-formatter"];

export function SiteHeader() {
  const site = useSite();
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const pathname = usePathname();
  const wrap = useRef<HTMLDivElement>(null);
  const enabled = TOOLS.filter((t) => !site.disabledTools.includes(t.slug));

  useEffect(() => {
    setMenu(false);
    setDrawer(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setSearch(true);
      }
      if (e.key === "Escape") setMenu(false);
    };
    const onClick = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setMenu(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const closeSearch = useCallback(() => setSearch(false), []);

  return (
    <header className="siteHeader" ref={wrap}>
      <div className="container bar">
        <Link href="/" className="brandLink" aria-label={`${site.siteName} home`}>
          <Logo />
        </Link>

        <nav className="flex items-center gap-0.5" aria-label="Main">
          <button type="button" className="navLink" aria-expanded={menu} aria-controls="mega-menu" onClick={() => setMenu((m) => !m)}>
            <Icon name="grid" size={16} /> All tools <Icon name="chevronDown" size={14} />
          </button>
          {QUICK.map((slug, i) => {
            const t = enabled.find((x) => x.slug === slug);
            return t ? (
              <Link key={slug} href={`/tools/${slug}/`} className={i < 2 ? "navLink" : "navLink !hidden 2xl:!flex"}>
                {t.name}
              </Link>
            ) : null;
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="searchTrigger" onClick={() => setSearch(true)}>
            <Icon name="search" size={16} /> Search tools
            <span className="kbd">Ctrl K</span>
          </button>
          <button type="button" className="iconBtn md:hidden" aria-label="Search tools" onClick={() => setSearch(true)}>
            <Icon name="search" size={18} />
          </button>
          {site.showModeToggle && <ModeToggle />}
          <button type="button" className="iconBtn lg:hidden" aria-label="Open menu" aria-expanded={drawer} onClick={() => setDrawer(true)}>
            <Icon name="menu" size={18} />
          </button>
        </div>
      </div>

      {menu && (
        <div id="mega-menu" className="megaMenu">
          <div className="container megaGrid">
            {CATEGORIES.map((c) => {
              const list = enabled.filter((t) => t.category === c.key);
              if (!list.length) return null;
              return (
                <div key={c.key}>
                  <Link href={`/category/${c.key}/`} className="megaTitle hover:text-action">
                    <Icon name={c.icon} size={14} /> {c.name}
                  </Link>
                  <ul>
                    {list.map((t) => (
                      <li key={t.slug}>
                        <Link href={`/tools/${t.slug}/`} className="megaLink">
                          <Icon name={t.icon} size={15} /> {t.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {drawer && (
        <div className="mobileDrawer" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="mb-4 flex items-center justify-between">
            <Link href="/" className="brandLink">
              <Logo />
            </Link>
            <button type="button" className="iconBtn" aria-label="Close menu" onClick={() => setDrawer(false)}>
              <Icon name="close" size={18} />
            </button>
          </div>
          {CATEGORIES.map((c) => {
            const list = enabled.filter((t) => t.category === c.key);
            if (!list.length) return null;
            return (
              <details key={c.key} className="faqItem">
                <summary>{c.name}</summary>
                <ul className="pb-3">
                  {list.map((t) => (
                    <li key={t.slug}>
                      <Link href={`/tools/${t.slug}/`} className="megaLink">
                        <Icon name={t.icon} size={15} /> {t.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
          <div className="mt-5 grid grid-cols-2 gap-2 text-[0.92rem]">
            <Link href="/tools/" className="uiBtn uiBtnGhost">All tools</Link>
            <Link href="/about/" className="uiBtn uiBtnGhost">About</Link>
            <Link href="/contact/" className="uiBtn uiBtnGhost">Contact</Link>
            <Link href="/privacy/" className="uiBtn uiBtnGhost">Privacy</Link>
          </div>
        </div>
      )}

      <SearchDialog open={search} onClose={closeSearch} />
    </header>
  );
}
