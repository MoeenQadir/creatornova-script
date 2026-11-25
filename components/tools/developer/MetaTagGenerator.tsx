"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  DEFAULT_META,
  DESCRIPTION_MAX,
  TITLE_MAX,
  breadcrumbUrl,
  buildMetaTags,
  metaProblems,
  metaWarnings,
  truncate,
  type MetaInput,
} from "@/lib/tools/metatags.logic";
import { downloadBlob } from "../shared/canvas";
import { CopyButton, MeterBar } from "../shared/Workbench";

const SAMPLE: MetaInput = {
  ...DEFAULT_META,
  title: "Free Online PDF Merger | Example Tools",
  description: "Combine several PDF files into one document in seconds. Free, private and works in your browser with no sign-up needed.",
  canonical: "https://example.com/tools/pdf-merge",
  siteName: "Example Tools",
  image: "https://example.com/images/pdf-merge-share.png",
  twitterSite: "exampletools",
};

export function MetaTagGenerator() {
  const [m, setM] = useState<MetaInput>(SAMPLE);
  const set = <K extends keyof MetaInput>(key: K, value: MetaInput[K]) => setM((cur) => ({ ...cur, [key]: value }));

  const problems = useMemo(() => metaProblems(m), [m]);
  const warnings = useMemo(() => metaWarnings(m), [m]);
  const output = useMemo(() => (problems.length === 0 ? buildMetaTags(m) : ""), [m, problems]);

  const titleLen = m.title.trim().length;
  const descLen = m.description.trim().length;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Meta tag generator actions">
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setM(SAMPLE)}>
            <Icon name="fileText" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setM(DEFAULT_META)}>
            Clear
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={output} label="Copy tags" />
          <button type="button" className="wbBtn" onClick={() => downloadBlob(new Blob([output], { type: "text/html" }), "meta-tags.html")} disabled={!output}>
            <Icon name="fileText" size={15} /> Download
          </button>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="tag" size={14} /> Page details
            </span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="mt-title" className="text-[0.82rem] font-semibold text-ink">
                Page title
              </label>
              <input id="mt-title" className="input" value={m.title} onChange={(e) => set("title", e.target.value)} placeholder="Keep it under 60 characters" />
              <MeterBar value={Math.min(100, (titleLen / TITLE_MAX) * 100)} tone={titleLen > TITLE_MAX ? "danger" : titleLen === 0 ? "warning" : "success"} label={`${titleLen} / ${TITLE_MAX} characters`} showValue={false} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="mt-desc" className="text-[0.82rem] font-semibold text-ink">
                Meta description
              </label>
              <textarea id="mt-desc" className="input min-h-[5rem]" value={m.description} onChange={(e) => set("description", e.target.value)} placeholder="70 to 160 characters that sell the click" />
              <MeterBar value={Math.min(100, (descLen / DESCRIPTION_MAX) * 100)} tone={descLen > DESCRIPTION_MAX ? "danger" : descLen < 70 ? "warning" : "success"} label={`${descLen} / ${DESCRIPTION_MAX} characters`} showValue={false} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="mt-canonical" className="text-[0.82rem] font-semibold text-ink">
                Canonical URL
              </label>
              <input id="mt-canonical" className="input font-mono text-[0.85rem]" value={m.canonical} onChange={(e) => set("canonical", e.target.value)} placeholder="https://example.com/page" spellCheck={false} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="mt-author" className="text-[0.82rem] font-semibold text-ink">
                  Author (optional)
                </label>
                <input id="mt-author" className="input" value={m.author} onChange={(e) => set("author", e.target.value)} />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="mt-theme" className="text-[0.82rem] font-semibold text-ink">
                  Theme colour (optional)
                </label>
                <input id="mt-theme" className="input font-mono" value={m.themeColor} onChange={(e) => set("themeColor", e.target.value)} placeholder="#2563eb" spellCheck={false} />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-[0.85rem]">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" className="h-4 w-4 accent-[var(--color-action)]" checked={m.index} onChange={(e) => set("index", e.target.checked)} /> Allow indexing
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" className="h-4 w-4 accent-[var(--color-action)]" checked={m.follow} onChange={(e) => set("follow", e.target.checked)} /> Follow links
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" className="h-4 w-4 accent-[var(--color-action)]" checked={m.viewport} onChange={(e) => set("viewport", e.target.checked)} /> Mobile viewport
              </label>
            </div>

            <div className="border-t border-line pt-3">
              <label className="flex items-center gap-1.5 text-[0.85rem] font-semibold">
                <input type="checkbox" className="h-4 w-4 accent-[var(--color-action)]" checked={m.og} onChange={(e) => set("og", e.target.checked)} /> Open Graph tags (Facebook, LinkedIn, WhatsApp)
              </label>
              {m.og && (
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="mt-ogtype" className="text-[0.82rem] font-semibold text-ink">
                      Type
                    </label>
                    <select id="mt-ogtype" className="input" value={m.ogType} onChange={(e) => set("ogType", e.target.value as MetaInput["ogType"])}>
                      <option value="website">website</option>
                      <option value="article">article</option>
                      <option value="product">product</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="mt-site" className="text-[0.82rem] font-semibold text-ink">
                      Site name
                    </label>
                    <input id="mt-site" className="input" value={m.siteName} onChange={(e) => set("siteName", e.target.value)} />
                  </div>
                </div>
              )}
              <div className="mt-2 flex flex-col gap-1">
                <label htmlFor="mt-image" className="text-[0.82rem] font-semibold text-ink">
                  Share image URL
                </label>
                <input id="mt-image" className="input font-mono text-[0.85rem]" value={m.image} onChange={(e) => set("image", e.target.value)} placeholder="https://example.com/share.png (1200 x 630)" spellCheck={false} />
              </div>
            </div>

            <div className="grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="mt-card" className="text-[0.82rem] font-semibold text-ink">
                  X (Twitter) card
                </label>
                <select id="mt-card" className="input" value={m.twitterCard} onChange={(e) => set("twitterCard", e.target.value as MetaInput["twitterCard"])}>
                  <option value="summary_large_image">Large image</option>
                  <option value="summary">Small summary</option>
                  <option value="none">Do not add</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="mt-handle" className="text-[0.82rem] font-semibold text-ink">
                  X handle (optional)
                </label>
                <input id="mt-handle" className="input" value={m.twitterSite} onChange={(e) => set("twitterSite", e.target.value)} placeholder="@yourbrand" spellCheck={false} />
              </div>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="search" size={14} /> Search result preview
              </span>
            </div>
            <div className="wbPaneBody p-3">
              <div className="rounded-lg border border-line bg-white p-3">
                <div className="truncate text-[0.78rem] text-muted">{breadcrumbUrl(m.canonical || "https://example.com")}</div>
                <div className="mt-0.5 text-[1.1rem] leading-snug text-[#1a0dab]">{truncate(m.title || "Your page title appears here", TITLE_MAX)}</div>
                <div className="mt-0.5 text-[0.85rem] leading-snug text-ink">{truncate(m.description || "Your description appears here. Write one that tells people what they will get.", DESCRIPTION_MAX)}</div>
              </div>
            </div>
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="code" size={14} /> HTML to paste in &lt;head&gt;
              </span>
            </div>
            <div className="wbPaneBody">
              {output ? (
                <pre className="wbCode" aria-label="Generated meta tags">
                  {output}
                </pre>
              ) : (
                <div className="p-3" role="alert">
                  <strong className="text-[0.88rem] text-danger">Fix these first</strong>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-[0.85rem]">
                    {problems.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="shield" size={14} /> Worth a second look
            </span>
          </div>
          <ul className="wbPaneBody list-disc space-y-1 p-3 pl-7 text-[0.88rem]">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="wbHint">
        Tags are escaped so quotes and angle brackets in your text cannot break the HTML. Search engines may rewrite titles and descriptions, so treat the preview as a guide. Nothing is uploaded.
      </p>
    </div>
  );
}
