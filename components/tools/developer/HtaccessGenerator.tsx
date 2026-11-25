"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { CACHE_LENGTHS, DEFAULT_OPTIONS, buildHtaccess, htaccessProblems, type CacheLength, type HtaccessOptions, type WwwMode } from "@/lib/tools/htaccess.logic";
import { downloadBlob } from "../shared/canvas";
import { CopyButton, SegmentedControl } from "../shared/Workbench";

type BoolKey = "forceHttps" | "hsts" | "hideHtml" | "spaFallback" | "gzip" | "caching" | "securityHeaders" | "noListing" | "protectFiles" | "hideSignature" | "charset";

const TOGGLES: { key: BoolKey; label: string; hint: string }[] = [
  { key: "forceHttps", label: "Redirect HTTP to HTTPS", hint: "Needs a working SSL certificate" },
  { key: "hsts", label: "Add HSTS", hint: "Tells browsers to always use HTTPS" },
  { key: "hideHtml", label: "Hide .html in addresses", hint: "Shows /about for about.html" },
  { key: "spaFallback", label: "Single-page app fallback", hint: "Unknown URLs open index.html" },
  { key: "gzip", label: "Compress text files", hint: "Smaller pages, faster loading" },
  { key: "caching", label: "Browser caching", hint: "Images, CSS, JavaScript and fonts" },
  { key: "securityHeaders", label: "Security headers", hint: "nosniff, frame, referrer and permissions" },
  { key: "noListing", label: "Hide folder listings", hint: "Options -Indexes" },
  { key: "protectFiles", label: "Block hidden and backup files", hint: ".env, .htpasswd, .sql, .log and more" },
  { key: "hideSignature", label: "Hide the server version", hint: "ServerSignature Off" },
  { key: "charset", label: "Default UTF-8 encoding", hint: "Stops garbled characters" },
];

export function HtaccessGenerator() {
  const [o, setO] = useState<HtaccessOptions>(DEFAULT_OPTIONS);
  const set = <K extends keyof HtaccessOptions>(key: K, value: HtaccessOptions[K]) => setO((prev) => ({ ...prev, [key]: value }));

  const problems = useMemo(() => htaccessProblems(o), [o]);
  const output = useMemo(() => (problems.length === 0 ? buildHtaccess(o) : ""), [problems, o]);

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label=".htaccess output">
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setO(DEFAULT_OPTIONS)}>
            Reset
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={output} label="Copy .htaccess" />
          <button type="button" className="wbBtn" onClick={() => downloadBlob(new Blob([output], { type: "application/octet-stream" }), ".htaccess")} disabled={!output}>
            <Icon name="fileText" size={15} /> Download
          </button>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="shield" size={14} /> Choices
            </span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              {TOGGLES.map((t) => (
                <label key={t.key} className="wbSwitch rounded-lg border border-line bg-white px-2.5 py-2" title={t.hint}>
                  <input type="checkbox" checked={o[t.key]} onChange={(e) => set(t.key, e.target.checked)} />
                  <span>
                    {t.label}
                    <span className="block text-[0.72rem] font-normal text-muted">{t.hint}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-[0.82rem] font-semibold text-ink">Preferred address</span>
                <SegmentedControl<WwwMode> ariaLabel="www handling" value={o.www} onChange={(v) => set("www", v)} options={[{ value: "keep", label: "Leave as is" }, { value: "add", label: "Use www" }, { value: "remove", label: "No www" }]} />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="ht-cache" className="text-[0.82rem] font-semibold text-ink">
                  Keep static files for
                </label>
                <select id="ht-cache" className="input" value={o.cacheLength} onChange={(e) => set("cacheLength", e.target.value as CacheLength)}>
                  {CACHE_LENGTHS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              {([
                ["ht-404", "404 page", "errorPage404", "/404.html"],
                ["ht-403", "403 page", "errorPage403", "/403.html"],
                ["ht-500", "500 page", "errorPage500", "/500.html"],
              ] as const).map(([id, label, key, ph]) => (
                <div key={id} className="flex flex-col gap-1">
                  <label htmlFor={id} className="text-[0.82rem] font-semibold text-ink">
                    {label}
                  </label>
                  <input id={id} className="input font-mono" value={o[key]} onChange={(e) => set(key, e.target.value)} placeholder={ph} spellCheck={false} />
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="ht-redirects" className="text-[0.82rem] font-semibold text-ink">
                Redirects <span className="font-normal text-muted">(old path, a space, new path or address)</span>
              </label>
              <textarea id="ht-redirects" className="input min-h-[4.5rem] font-mono text-[0.85rem]" value={o.redirects} onChange={(e) => set("redirects", e.target.value)} spellCheck={false} placeholder={"/old-page /new-page\n/blog https://example.com/blog"} />
              <div className="flex items-center gap-2">
                <span className="wbLabel">Type</span>
                <SegmentedControl<"301" | "302"> ariaLabel="Redirect type" value={String(o.redirectCode) as "301" | "302"} onChange={(v) => set("redirectCode", v === "301" ? 301 : 302)} options={[{ value: "301", label: "301 permanent" }, { value: "302", label: "302 temporary" }]} />
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="ht-ips" className="text-[0.82rem] font-semibold text-ink">
                  Block these IP addresses
                </label>
                <textarea id="ht-ips" className="input min-h-[4.5rem] font-mono text-[0.85rem]" value={o.blockedIps} onChange={(e) => set("blockedIps", e.target.value)} spellCheck={false} placeholder={"203.0.113.5\n198.51.100.0/24"} />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="ht-hotlink" className="text-[0.82rem] font-semibold text-ink">
                  Stop image hotlinking, allow only
                </label>
                <input id="ht-hotlink" className="input font-mono" value={o.hotlinkDomain} onChange={(e) => set("hotlinkDomain", e.target.value)} spellCheck={false} placeholder="example.com" />
                <p className="text-[0.74rem] leading-snug text-muted">Leave blank to allow hotlinking.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="code" size={14} /> .htaccess
            </span>
            <span className="wbHint">save in your site root</span>
          </div>
          <div className="wbPaneBody">
            {output ? (
              <pre className="wbCode" style={{ height: 560 }} aria-label="Generated .htaccess" data-testid="ht-output">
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

      <p className="wbHint">
        These rules are for Apache web servers, and for servers such as LiteSpeed that read .htaccess files. They do not work on nginx. Upload the file to the folder it should control, keep a copy of your old one, and test the site straight away, because a wrong rule can cause a 500 error. If you see one, remove the last block you added. Some browsers drop the leading dot when they save the file. If yours is named htaccess, rename it to .htaccess. Nothing you type is uploaded.
      </p>
    </div>
  );
}
