/**
 * UTM campaign URL builder — validates the base URL and the three required
 * parameters, then appends utm_* query parameters, keeping any existing
 * query string and fragment intact.
 */

export interface UtmParams {
  source: string;
  medium: string;
  campaign: string;
  term?: string;
  content?: string;
}

const MAX_PARAM_LENGTH = 200;

function cleanParam(value: string, label: string, required: boolean): string {
  const v = value.trim();
  if (required && v === "") {
    throw new Error(`${label} is required — it identifies the traffic source.`);
  }
  if (v.length > MAX_PARAM_LENGTH) {
    throw new Error(`${label} must be ${MAX_PARAM_LENGTH} characters or fewer.`);
  }
  return v;
}

/** Build a campaign URL. Throws with a plain-language reason on bad input. */
export function buildUtmUrl(base: string, params: UtmParams): string {
  const trimmedBase = base.trim();
  if (trimmedBase === "") {
    throw new Error("Enter the page URL first (including https://).");
  }
  let url: URL;
  try {
    url = new URL(trimmedBase);
  } catch {
    throw new Error("That is not a valid URL — include the protocol, e.g. https://example.com/page.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs can carry UTM parameters.");
  }
  const source = cleanParam(params.source, "UTM source", true);
  const medium = cleanParam(params.medium, "UTM medium", true);
  const campaign = cleanParam(params.campaign, "UTM campaign", true);
  const term = params.term === undefined ? "" : cleanParam(params.term, "UTM term", false);
  const content = params.content === undefined ? "" : cleanParam(params.content, "UTM content", false);

  url.searchParams.set("utm_source", source);
  url.searchParams.set("utm_medium", medium);
  url.searchParams.set("utm_campaign", campaign);
  if (term !== "") url.searchParams.set("utm_term", term);
  if (content !== "") url.searchParams.set("utm_content", content);
  return url.toString();
}

/** Read any utm_* parameters already present on a URL (for the preview). */
export function parseUtmParams(url: string): Partial<UtmParams> {
  try {
    const u = new URL(url);
    const get = (k: string) => u.searchParams.get(k) ?? undefined;
    return {
      source: get("utm_source"),
      medium: get("utm_medium"),
      campaign: get("utm_campaign"),
      term: get("utm_term"),
      content: get("utm_content"),
    };
  } catch {
    return {};
  }
}
