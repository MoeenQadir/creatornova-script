"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { buildUtmUrl, parseUtmParams } from "@/lib/tools/utm.logic";
import { CopyButton, SegmentedControl, StatCard } from "../shared/Workbench";

const PRESETS = [
  { value: "google", label: "Google Ads", source: "google", medium: "cpc" },
  { value: "newsletter", label: "Newsletter", source: "newsletter", medium: "email" },
  { value: "facebook", label: "Facebook", source: "facebook", medium: "social" },
  { value: "qr", label: "QR / print", source: "qr", medium: "offline" },
  { value: "affiliate", label: "Affiliate", source: "partner", medium: "affiliate" },
] as const;

type PresetId = (typeof PRESETS)[number]["value"];

const PARAM_ROWS: { key: "source" | "medium" | "campaign" | "term" | "content"; name: string; required: boolean }[] = [
  { key: "source", name: "utm_source", required: true },
  { key: "medium", name: "utm_medium", required: true },
  { key: "campaign", name: "utm_campaign", required: true },
  { key: "term", name: "utm_term", required: false },
  { key: "content", name: "utm_content", required: false },
];

export function UtmLinkBuilder() {
  const [base, setBase] = useState("https://example.com/tools");
  const [source, setSource] = useState("google");
  const [medium, setMedium] = useState("cpc");
  const [campaign, setCampaign] = useState("spring-sale");
  const [term, setTerm] = useState("");
  const [content, setContent] = useState("");
  const [preset, setPreset] = useState<PresetId>("google");

  const { url, error } = useMemo(() => {
    try {
      return { url: buildUtmUrl(base, { source, medium, campaign, term, content }), error: null as string | null };
    } catch (e) {
      return { url: null as string | null, error: (e as Error).message };
    }
  }, [base, source, medium, campaign, term, content]);

  const existing = useMemo(() => {
    try {
      const parsed = parseUtmParams(base);
      return Object.values(parsed).filter((v) => typeof v === "string" && v !== "").length;
    } catch {
      return 0;
    }
  }, [base]);

  const destination = useMemo(() => {
    try {
      const u = new URL(base);
      return { host: u.host, path: u.pathname === "/" ? "/" : u.pathname };
    } catch {
      return null;
    }
  }, [base]);

  const values: Record<(typeof PARAM_ROWS)[number]["key"], string> = {
    source,
    medium,
    campaign,
    term,
    content,
  };

  const activeParams = PARAM_ROWS.filter((p) => values[p.key].trim() !== "");
  const missingRequired = PARAM_ROWS.filter((p) => p.required && values[p.key].trim() === "");

  function applyPreset(id: PresetId) {
    const p = PRESETS.find((x) => x.value === id);
    if (!p) return;
    setPreset(id);
    setSource(p.source);
    setMedium(p.medium);
  }

  function clearOptional() {
    setTerm("");
    setContent("");
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="UTM actions">
        <div className="wbGroup">
          <span className="wbLabel">Presets</span>
          <SegmentedControl
            ariaLabel="Campaign preset"
            value={preset}
            onChange={applyPreset}
            options={PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={clearOptional} title="Clear the optional tags">
            <Icon name="eraser" size={15} /> Clear optional
          </button>
          <CopyButton text={url ?? ""} label="Copy link" className="wbBtn wbBtnPrimary" />
        </div>
      </div>

      <div className="wbChips">
        {url ? (
          <>
            <span className="wbChip wbChipOk">{activeParams.length} tags set</span>
            <span className="wbChip">{url.length} characters</span>
            <span className="wbChip">
              {source} / {medium}
            </span>
            {existing > 0 && <span className="wbChip wbChipWarn">{existing} existing tags overwritten</span>}
          </>
        ) : (
          <span className="wbChip">Fill the destination and the three required tags</span>
        )}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="link" size={14} /> Campaign tags
            </span>
            <span className="wbHint">three required</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="utm-base" className="text-[0.82rem] font-semibold text-ink">
                Destination URL
              </label>
              <input
                id="utm-base"
                className="input mono"
                type="url"
                inputMode="url"
                placeholder="https://example.com/landing-page"
                value={base}
                onChange={(e) => setBase(e.target.value)}
              />
              {destination && (
                <p className="text-[0.72rem] text-muted">
                  Points at <strong className="text-ink">{destination.host}</strong>
                  {destination.path}
                </p>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="utm-source" className="text-[0.82rem] font-semibold text-ink">
                  utm_source <span className="text-danger">*</span>
                </label>
                <input
                  id="utm-source"
                  className="input"
                  type="text"
                  autoCapitalize="off"
                  placeholder="google, newsletter…"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="utm-medium" className="text-[0.82rem] font-semibold text-ink">
                  utm_medium <span className="text-danger">*</span>
                </label>
                <input
                  id="utm-medium"
                  className="input"
                  type="text"
                  autoCapitalize="off"
                  placeholder="cpc, email, social…"
                  value={medium}
                  onChange={(e) => setMedium(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="utm-campaign" className="text-[0.82rem] font-semibold text-ink">
                utm_campaign <span className="text-danger">*</span>
              </label>
              <input
                id="utm-campaign"
                className="input"
                type="text"
                autoCapitalize="off"
                placeholder="spring-sale"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="utm-term" className="text-[0.82rem] font-semibold text-ink">
                  utm_term <span className="text-muted">(optional)</span>
                </label>
                <input
                  id="utm-term"
                  className="input"
                  type="text"
                  autoCapitalize="off"
                  placeholder="paid keyword"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="utm-content" className="text-[0.82rem] font-semibold text-ink">
                  utm_content <span className="text-muted">(optional)</span>
                </label>
                <input
                  id="utm-content"
                  className="input"
                  type="text"
                  autoCapitalize="off"
                  placeholder="header-link, version-a"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </div>
            </div>

            {missingRequired.length > 0 && (
              <p className="text-[0.74rem] leading-snug text-muted">
                Still needed: {missingRequired.map((p) => p.name).join(", ")}. Analytics platforms use these
                three to group a visit into a campaign.
              </p>
            )}
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="link" size={14} /> Tagged link
            </span>
            <span className="wbHint">ready to paste</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {url ? (
              <>
                <div className="break-all rounded-lg border border-line bg-canvas px-2.5 py-2 font-mono text-[0.78rem] leading-relaxed text-ink">
                  {url}
                </div>
                <div className="overflow-x-auto">
                  <table className="wbTable">
                    <thead>
                      <tr>
                        <th>Parameter</th>
                        <th>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PARAM_ROWS.map((row) => (
                        <tr key={row.name}>
                          <td className="mono text-[0.76rem]">
                            {row.name}
                            {row.required && <span className="ml-1 text-danger">*</span>}
                          </td>
                          <td className={values[row.key].trim() === "" ? "text-muted" : "font-semibold"}>
                            {values[row.key].trim() === "" ? "not set" : values[row.key]}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[0.74rem] leading-snug text-muted">
                  Existing query parameters and the #fragment are kept. Spaces and special characters are
                  URL-encoded automatically. Changing a tag replaces the same key rather than adding a
                  duplicate.
                </p>
              </>
            ) : (
              <div className="wbEmpty">
                <Icon name="link" size={22} />
                <span>Complete the required fields to build the link.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {url && (
        <div className="grid gap-2 sm:grid-cols-3">
          <StatCard emphasis label="Link length" value={`${url.length} chars`} hint="Includes the protocol and tags" />
          <StatCard label="Tags set" value={`${activeParams.length} of 5`} hint="Required plus optional" />
          <StatCard
            label="Source / medium"
            value={`${source || "—"} / ${medium || "—"}`}
            hint="What analytics will record"
          />
        </div>
      )}

      <p className="wbHint">
        UTM tags are plain query parameters. The destination site reads them; this page never sends the link anywhere.
        Lowercase tags are the convention; analytics tools treat <code className="mono">Google</code> and{" "}
        <code className="mono">google</code> as two different sources.
      </p>
    </div>
  );
}
