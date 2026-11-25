"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { SearchDialog } from "./SearchDialog";
import { useSite } from "./SiteConfigProvider";

/** Hero heading: the last two words of the title get the accent colour. */
export function HeroText() {
  const { heroTitle, heroSubtitle } = useSite();
  const words = heroTitle.trim().split(/\s+/);
  const tail = words.length > 3 ? words.splice(-2).join(" ") : "";
  return (
    <>
      <h1 className="heroTitle">
        {words.join(" ")} {tail && <span className="accent">{tail}</span>}
      </h1>
      <p className="heroText">{heroSubtitle}</p>
    </>
  );
}

export function HeroSearchButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="heroSearch w-full" onClick={() => setOpen(true)}>
        <Icon name="search" size={20} className="text-muted" />
        <span className="flex-1 text-[1rem] text-muted">What do you want to do? Try “background”</span>
        <span className="kbd hidden sm:inline">Ctrl K</span>
      </button>
      <SearchDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
