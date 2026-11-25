"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { calculateMarketing, marketingProblem, maxAffordableCpa } from "@/lib/tools/marketing.logic";
import { NumberField } from "../shared/Fields";
import { CopyButton, StatCard } from "../shared/Workbench";

/** Blank becomes null so a missing number is not mistaken for zero. */
function opt(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function MarketingMetricsCalculator() {
  const [symbol, setSymbol] = useState("$");
  const [spend, setSpend] = useState("1000");
  const [impressions, setImpressions] = useState("200000");
  const [clicks, setClicks] = useState("4000");
  const [conversions, setConversions] = useState("200");
  const [revenue, setRevenue] = useState("6000");
  const [margin, setMargin] = useState("40");

  const input = {
    spend: opt(spend),
    impressions: opt(impressions),
    clicks: opt(clicks),
    conversions: opt(conversions),
    revenue: opt(revenue),
    marginPercent: opt(margin),
  };
  const problem = marketingProblem(input);
  const r = useMemo(() => (problem ? null : calculateMarketing(input)), [problem, spend, impressions, clicks, conversions, revenue, margin]); // eslint-disable-line react-hooks/exhaustive-deps

  const sym = symbol.trim().slice(0, 4);
  const money = (n: number) => `${n < 0 ? "−" : ""}${sym}${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const pct = (n: number) => `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  const times = (n: number) => `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;

  const any = r && Object.values(r).some((v) => v !== null);
  const afford = r && r.revenuePerConversion !== null && input.marginPercent !== null ? maxAffordableCpa(r.revenuePerConversion, input.marginPercent) : null;

  let verdict: { tone: "ok" | "bad" | "info"; text: string } | null = null;
  if (r) {
    if (r.roas !== null && r.breakEvenRoas !== null && r.profit !== null) {
      verdict =
        r.roas >= r.breakEvenRoas
          ? { tone: "ok", text: `A return of ${times(r.roas)} is above the break-even return of ${times(r.breakEvenRoas)}. After product costs the ads made ${money(r.profit)}.` }
          : { tone: "bad", text: `A return of ${times(r.roas)} is below the break-even return of ${times(r.breakEvenRoas)}. After product costs the ads lost ${money(Math.abs(r.profit))}.` };
    } else if (r.roas !== null) {
      verdict = { tone: "info", text: "Add your gross margin to see whether the ads pay for themselves after product costs." };
    }
  }

  const summary = r
    ? [
        r.ctr !== null && `CTR ${pct(r.ctr)}`,
        r.cpc !== null && `CPC ${money(r.cpc)}`,
        r.cpm !== null && `CPM ${money(r.cpm)}`,
        r.conversionRate !== null && `Conversion rate ${pct(r.conversionRate)}`,
        r.cpa !== null && `CPA ${money(r.cpa)}`,
        r.roas !== null && `ROAS ${times(r.roas)}`,
        r.roi !== null && `ROI ${pct(r.roi)}`,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  function clear() {
    setSpend("");
    setImpressions("");
    setClicks("");
    setConversions("");
    setRevenue("");
    setMargin("");
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Marketing metrics options">
        <div className="wbGroup flex items-center gap-2">
          <label htmlFor="mm-symbol" className="wbLabel">
            Currency symbol
          </label>
          <input id="mm-symbol" className="input w-20 text-center" value={symbol} maxLength={4} onChange={(e) => setSymbol(e.target.value)} />
        </div>
        <div className="wbGroup flex items-center gap-2">
          <button type="button" className="wbBtn" onClick={clear}>
            Clear all
          </button>
          <CopyButton text={summary} label="Copy results" />
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="trendingUp" size={14} /> Your campaign
          </span>
          <span className="wbHint">Fill in what you know. Each result appears when its numbers are there.</span>
        </div>
        <div className="wbPaneBody grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
          <NumberField id="mm-spend" label="Ad spend" value={spend} onChange={setSpend} prefix={sym} min={0} />
          <NumberField id="mm-impressions" label="Impressions" value={impressions} onChange={setImpressions} min={0} step={1} hint="Times the ad was shown" />
          <NumberField id="mm-clicks" label="Clicks" value={clicks} onChange={setClicks} min={0} step={1} />
          <NumberField id="mm-conversions" label="Conversions" value={conversions} onChange={setConversions} min={0} step={1} hint="Sales, sign-ups or leads" />
          <NumberField id="mm-revenue" label="Revenue from the ads" value={revenue} onChange={setRevenue} prefix={sym} min={0} />
          <NumberField id="mm-margin" label="Gross margin (optional)" value={margin} onChange={setMargin} suffix="%" min={0} hint="Share of each sale left after product costs" />
        </div>
      </div>

      {problem && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {problem}
        </p>
      )}

      {r && !any && <p className="wbEmpty">Enter a few numbers, for example spend and clicks, to see the results.</p>}

      {r && any && (
        <>
          {verdict && (
            <div className={`rounded-lg border p-3 text-[0.9rem] ${verdict.tone === "ok" ? "border-success/40 bg-success/10 text-ink" : verdict.tone === "bad" ? "border-danger/40 bg-danger/10 text-ink" : "border-line bg-canvas text-muted"}`} data-testid="mm-verdict" aria-live="polite">
              {verdict.text}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite" data-testid="mm-results">
            {r.ctr !== null && <StatCard label="CTR" value={pct(r.ctr)} hint="Clicks ÷ impressions" copyValue={r.ctr.toFixed(2)} />}
            {r.cpc !== null && <StatCard label="CPC" value={money(r.cpc)} hint="Cost per click" copyValue={r.cpc.toFixed(2)} />}
            {r.cpm !== null && <StatCard label="CPM" value={money(r.cpm)} hint="Cost per 1,000 impressions" copyValue={r.cpm.toFixed(2)} />}
            {r.conversionRate !== null && <StatCard label="Conversion rate" value={pct(r.conversionRate)} hint="Conversions ÷ clicks" copyValue={r.conversionRate.toFixed(2)} />}
            {r.cpa !== null && <StatCard emphasis label="CPA / CAC" value={money(r.cpa)} hint="Cost per conversion" copyValue={r.cpa.toFixed(2)} />}
            {r.revenuePerConversion !== null && <StatCard label="Revenue per conversion" value={money(r.revenuePerConversion)} hint="Revenue ÷ conversions" copyValue={r.revenuePerConversion.toFixed(2)} />}
            {r.roas !== null && <StatCard emphasis label="ROAS" value={times(r.roas)} hint="Revenue per 1 spent" copyValue={r.roas.toFixed(2)} />}
            {r.roi !== null && <StatCard label="ROI" value={pct(r.roi)} hint="(Revenue − spend) ÷ spend" copyValue={r.roi.toFixed(2)} />}
            {r.netRevenue !== null && <StatCard label="Revenue minus spend" value={money(r.netRevenue)} hint="Before product costs" copyValue={r.netRevenue.toFixed(2)} />}
            {r.profit !== null && <StatCard emphasis label="Profit after costs" value={money(r.profit)} hint="Revenue × margin − spend" copyValue={r.profit.toFixed(2)} />}
            {r.breakEvenRoas !== null && <StatCard label="Break-even ROAS" value={times(r.breakEvenRoas)} hint="1 ÷ margin" copyValue={r.breakEvenRoas.toFixed(2)} />}
            {afford !== null && <StatCard label="Most you can pay per conversion" value={money(afford)} hint="Revenue per conversion × margin" copyValue={afford.toFixed(2)} />}
          </div>
        </>
      )}

      <p className="wbHint">
        CTR is clicks divided by impressions. CPC is spend divided by clicks. CPM is spend divided by impressions, times 1,000. Conversion rate is conversions divided by clicks. CPA, also called customer acquisition cost when the conversion is a new customer, is spend divided by conversions. ROAS is revenue divided by spend, and ROI is profit as a share of spend. ROAS alone does not tell you whether you made money, because it ignores what the product cost you. That is why the break-even return is 1 divided by your gross margin, so a 40% margin needs at least 2.5x. Figures are only as good as the numbers you enter, and platforms count clicks and conversions in different ways. Nothing is uploaded.
      </p>
    </div>
  );
}
