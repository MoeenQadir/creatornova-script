"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { AI_CRAWLERS, ROBOTS_PRESETS, buildRobots, robotsWarnings, validateRobots, type RobotsConfig, type RobotsGroup } from "@/lib/tools/robots.logic";
import { downloadBlob } from "../shared/canvas";
import { CopyButton } from "../shared/Workbench";

interface GroupDraft {
  id: number;
  agent: string;
  disallow: string;
  allow: string;
  crawlDelay: string;
}

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
let counter = 1;
const draft = (over: Partial<GroupDraft> = {}): GroupDraft => ({ id: counter++, agent: "*", disallow: "", allow: "", crawlDelay: "", ...over });

export function RobotsTxtGenerator() {
  const [groups, setGroups] = useState<GroupDraft[]>(() => [draft({ disallow: "/admin/\n/private/" })]);
  const [sitemaps, setSitemaps] = useState("https://example.com/sitemap.xml");

  const config: RobotsConfig = useMemo(
    () => ({
      groups: groups.map<RobotsGroup>((g) => ({
        agent: g.agent.trim(),
        disallow: lines(g.disallow),
        allow: lines(g.allow),
        crawlDelay: g.crawlDelay.trim() === "" ? undefined : Number(g.crawlDelay),
      })),
      sitemaps: lines(sitemaps),
    }),
    [groups, sitemaps],
  );

  const problems = useMemo(() => validateRobots(config), [config]);
  const warnings = useMemo(() => robotsWarnings(config), [config]);
  const output = useMemo(() => (problems.length === 0 ? buildRobots(config) : ""), [problems, config]);

  function update(id: number, patch: Partial<GroupDraft>) {
    setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }

  function applyPreset(id: string) {
    const preset = ROBOTS_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setGroups(
      preset.config.groups.map((g) =>
        draft({ agent: g.agent, disallow: g.disallow.join("\n"), allow: g.allow.join("\n"), crawlDelay: g.crawlDelay ? String(g.crawlDelay) : "" }),
      ),
    );
  }

  function addAiBlocks() {
    const existing = new Set(groups.map((g) => g.agent.toLowerCase()));
    const add = AI_CRAWLERS.filter((c) => !existing.has(c.agent.toLowerCase())).map((c) => draft({ agent: c.agent, disallow: "/" }));
    setGroups((gs) => [...gs, ...add]);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="robots.txt presets">
        <div className="wbGroup">
          <span className="wbLabel">Presets</span>
          <div className="wbSeg" role="group" aria-label="Starting points">
            {ROBOTS_PRESETS.map((p) => (
              <button key={p.id} type="button" className="wbSegBtn" title={p.hint} onClick={() => applyPreset(p.id)}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="wbGroup">
          <CopyButton text={output} label="Copy robots.txt" />
          <button type="button" className="wbBtn" onClick={() => downloadBlob(new Blob([output], { type: "text/plain" }), "robots.txt")} disabled={!output}>
            <Icon name="fileText" size={15} /> Download
          </button>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="shield" size={14} /> Rules
            </span>
            <span className="wbHint">one path per line</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {groups.map((g, i) => (
              <fieldset key={g.id} className="flex flex-col gap-2 rounded-xl border border-line p-3">
                <legend className="px-1 text-[0.78rem] font-bold uppercase tracking-wide text-muted">Group {i + 1}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`rb-agent-${g.id}`} className="text-[0.82rem] font-semibold text-ink">
                      User-agent
                    </label>
                    <input id={`rb-agent-${g.id}`} className="input font-mono" value={g.agent} onChange={(e) => update(g.id, { agent: e.target.value })} spellCheck={false} placeholder="* or Googlebot" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`rb-delay-${g.id}`} className="text-[0.82rem] font-semibold text-ink">
                      Crawl-delay (optional)
                    </label>
                    <input id={`rb-delay-${g.id}`} className="input" type="number" min={0} max={3600} value={g.crawlDelay} onChange={(e) => update(g.id, { crawlDelay: e.target.value })} placeholder="seconds" />
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`rb-dis-${g.id}`} className="text-[0.82rem] font-semibold text-ink">
                      Disallow
                    </label>
                    <textarea id={`rb-dis-${g.id}`} className="input min-h-[5.5rem] font-mono text-[0.85rem]" value={g.disallow} onChange={(e) => update(g.id, { disallow: e.target.value })} spellCheck={false} placeholder={"/admin/\n/private/"} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`rb-allow-${g.id}`} className="text-[0.82rem] font-semibold text-ink">
                      Allow
                    </label>
                    <textarea id={`rb-allow-${g.id}`} className="input min-h-[5.5rem] font-mono text-[0.85rem]" value={g.allow} onChange={(e) => update(g.id, { allow: e.target.value })} spellCheck={false} placeholder="/admin/public/" />
                  </div>
                </div>
                {groups.length > 1 && (
                  <button type="button" className="wbBtn wbBtnDanger self-start" onClick={() => setGroups((gs) => gs.filter((x) => x.id !== g.id))}>
                    Remove group
                  </button>
                )}
              </fieldset>
            ))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="wbBtn" onClick={() => setGroups((gs) => [...gs, draft({ agent: "Googlebot" })])}>
                Add group
              </button>
              <button type="button" className="wbBtn" onClick={addAiBlocks}>
                Add AI crawler blocks
              </button>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="rb-sitemaps" className="text-[0.82rem] font-semibold text-ink">
                Sitemap URLs
              </label>
              <textarea id="rb-sitemaps" className="input min-h-[4rem] font-mono text-[0.85rem]" value={sitemaps} onChange={(e) => setSitemaps(e.target.value)} spellCheck={false} placeholder="https://example.com/sitemap.xml" />
            </div>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="code" size={14} /> robots.txt
            </span>
            <span className="wbHint">save at your site root</span>
          </div>
          <div className="wbPaneBody">
            {output ? (
              <pre className="wbCode" aria-label="Generated robots.txt">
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

      {warnings.length > 0 && output && (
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
        Upload the file as /robots.txt at the root of your domain. robots.txt is a request that well-behaved crawlers follow, not a security feature: blocked pages can still be listed if other sites link to them, and it does not hide anything from people. To keep a page out of search results, use a noindex tag.
      </p>
    </div>
  );
}
