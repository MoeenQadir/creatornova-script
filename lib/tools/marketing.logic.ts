/**
 * Advertising metrics from a campaign's raw numbers. Each result is shown only
 * when the numbers it needs are given and the divisor is above zero.
 */

export interface MarketingInput {
  spend: number | null;
  impressions: number | null;
  clicks: number | null;
  conversions: number | null;
  revenue: number | null;
  /** Gross margin on the sale, in percent. Optional. */
  marginPercent: number | null;
}

export interface MarketingResult {
  /** Click-through rate, percent. */
  ctr: number | null;
  /** Cost per click. */
  cpc: number | null;
  /** Cost per thousand impressions. */
  cpm: number | null;
  /** Conversion rate from clicks, percent. */
  conversionRate: number | null;
  /** Cost per conversion, also called CPA or CAC. */
  cpa: number | null;
  /** Revenue per conversion. */
  revenuePerConversion: number | null;
  /** Return on ad spend as a multiple, for example 4 means 4 per 1 spent. */
  roas: number | null;
  /** Return on investment as a percentage of spend, using revenue. */
  roi: number | null;
  /** Revenue minus spend. */
  netRevenue: number | null;
  /** Gross profit minus spend, when a margin is given. */
  profit: number | null;
  /** ROAS needed to cover the ad cost at the given margin. */
  breakEvenRoas: number | null;
}

const ok = (n: number | null): n is number => n !== null && Number.isFinite(n) && n >= 0;
const pos = (n: number | null): n is number => ok(n) && n > 0;

export function marketingProblem(input: MarketingInput): string | null {
  const fields: [string, number | null][] = [
    ["Ad spend", input.spend],
    ["Impressions", input.impressions],
    ["Clicks", input.clicks],
    ["Conversions", input.conversions],
    ["Revenue", input.revenue],
  ];
  for (const [name, v] of fields) {
    if (v !== null && (!Number.isFinite(v) || v < 0)) return `${name} cannot be negative.`;
  }
  if (input.marginPercent !== null && (!Number.isFinite(input.marginPercent) || input.marginPercent <= 0 || input.marginPercent > 100)) {
    return "Gross margin must be above 0 and at most 100 percent.";
  }
  if (input.clicks !== null && input.impressions !== null && input.clicks > input.impressions) return "Clicks cannot be higher than impressions.";
  if (input.conversions !== null && input.clicks !== null && input.conversions > input.clicks) return "Conversions cannot be higher than clicks. Count each click once.";
  return null;
}

export function calculateMarketing(i: MarketingInput): MarketingResult {
  const { spend, impressions, clicks, conversions, revenue, marginPercent } = i;
  const r: MarketingResult = {
    ctr: pos(impressions) && ok(clicks) ? (clicks / impressions) * 100 : null,
    cpc: ok(spend) && pos(clicks) ? spend / clicks : null,
    cpm: ok(spend) && pos(impressions) ? (spend / impressions) * 1000 : null,
    conversionRate: pos(clicks) && ok(conversions) ? (conversions / clicks) * 100 : null,
    cpa: ok(spend) && pos(conversions) ? spend / conversions : null,
    revenuePerConversion: ok(revenue) && pos(conversions) ? revenue / conversions : null,
    roas: ok(revenue) && pos(spend) ? revenue / spend : null,
    roi: ok(revenue) && pos(spend) ? ((revenue - spend) / spend) * 100 : null,
    netRevenue: ok(revenue) && ok(spend) ? revenue - spend : null,
    profit: ok(revenue) && ok(spend) && marginPercent !== null && marginPercent > 0 ? (revenue * marginPercent) / 100 - spend : null,
    breakEvenRoas: marginPercent !== null && marginPercent > 0 && marginPercent <= 100 ? 100 / marginPercent : null,
  };
  return r;
}

/** Cost per conversion you can afford, from revenue per conversion and margin. */
export function maxAffordableCpa(revenuePerConversion: number, marginPercent: number): number | null {
  if (!(revenuePerConversion > 0) || !(marginPercent > 0) || marginPercent > 100) return null;
  return (revenuePerConversion * marginPercent) / 100;
}
