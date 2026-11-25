"use client";

import { useEffect, useRef, type RefObject } from "react";
import { WORKSPACE_COMPONENTS } from "./workspaceLoaders";

const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/**
 * Keyboard access for scrollable panes (tables, previews, code boxes).
 * A pane that scrolls but holds nothing focusable cannot be scrolled with
 * the keyboard, so it gets tabindex=0 plus a region label. Runs after the
 * workspace mounts and again (debounced) whenever its DOM changes.
 */
function useScrollRegionAccess(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const apply = () => {
      let n = root.querySelectorAll('[aria-label^="Scrollable content"]').length;
      root.querySelectorAll<HTMLElement>("div, pre, ul, ol, section, figure").forEach((el) => {
        if (el.hasAttribute("tabindex")) return;
        const canScrollY = el.scrollHeight > el.clientHeight + 1;
        const canScrollX = el.scrollWidth > el.clientWidth + 1;
        if (!canScrollY && !canScrollX) return;
        const style = getComputedStyle(el);
        const scrollsY = canScrollY && /(auto|scroll)/.test(style.overflowY);
        const scrollsX = canScrollX && /(auto|scroll)/.test(style.overflowX);
        if (!scrollsY && !scrollsX) return;
        if (el.querySelector(FOCUSABLE)) return;
        el.setAttribute("tabindex", "0");
        if (!el.hasAttribute("role") && !el.hasAttribute("aria-label")) {
          n += 1;
          el.setAttribute("role", "region");
          el.setAttribute("aria-label", `Scrollable content ${n}`);
        }
      });
    };

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(apply, 250);
    };

    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      if (timer) clearTimeout(timer);
    };
  }, [ref]);
}

/**
 * Mounts the workspace for one tool slug, fully client-side. The server
 * renders a fixed-height skeleton placeholder; the workspace chunk (and
 * only that tool's chunk) is fetched after hydration. This keeps the
 * initial tool-page payload small while the SEO content around the
 * workspace stays server-rendered.
 */
export function WorkspaceMount({ slug }: { slug: string }) {
  const Workspace = WORKSPACE_COMPONENTS[slug];
  const ref = useRef<HTMLDivElement>(null);
  useScrollRegionAccess(ref);
  if (!Workspace) {
    throw new Error(`No workspace registered for tool: ${slug}`);
  }
  return (
    <div ref={ref} style={{ display: "contents" }}>
      <Workspace />
    </div>
  );
}
