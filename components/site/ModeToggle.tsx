"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icons";

const KEY = "site-color-mode";

/** Light/dark switch. The choice is remembered in this browser only. */
export function ModeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.dataset.mode === "dark");
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.mode = next ? "dark" : "light";
    try {
      localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      /* private mode: the switch still works for this page view */
    }
  };

  return (
    <button type="button" className="iconBtn" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
      <Icon name={dark ? "sun" : "moon"} size={18} />
    </button>
  );
}
