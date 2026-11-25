/**
 * Meta tag generator: builds the HTML head tags for SEO, Open Graph and
 * Twitter cards, with length checks and a search-result preview. Values are
 * escaped for use inside HTML attributes, so pasted text cannot break out.
 */

export interface MetaInput {
  title: string;
  description: string;
  canonical: string;
  /** "index" or "noindex". */
  index: boolean;
  follow: boolean;
  author: string;
  themeColor: string;
  viewport: boolean;
  og: boolean;
  ogType: "website" | "article" | "product";
  siteName: string;
  image: string;
  twitterCard: "none" | "summary" | "summary_large_image";
  twitterSite: string;
}

export const DEFAULT_META: MetaInput = {
  title: "",
  description: "",
  canonical: "",
  index: true,
  follow: true,
  author: "",
  themeColor: "",
  viewport: true,
  og: true,
  ogType: "website",
  siteName: "",
  image: "",
  twitterCard: "summary_large_image",
  twitterSite: "",
};

export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 70;
export const DESCRIPTION_MAX = 160;

export function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function isAbsoluteUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function isHexColor(value: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value);
}

export function metaProblems(m: MetaInput): string[] {
  const problems: string[] = [];
  if (m.canonical.trim() !== "" && !isAbsoluteUrl(m.canonical.trim())) problems.push("The canonical URL must be a full address starting with http:// or https://.");
  if (m.image.trim() !== "" && !isAbsoluteUrl(m.image.trim())) problems.push("The share image must be a full address starting with http:// or https://.");
  if (m.themeColor.trim() !== "" && !isHexColor(m.themeColor.trim())) problems.push("The theme colour must be a hex value such as #2563eb.");
  if (m.twitterSite.trim() !== "" && !/^@?[A-Za-z0-9_]{1,15}$/.test(m.twitterSite.trim())) problems.push("The Twitter / X handle can only contain letters, numbers and underscores (up to 15).");
  return problems;
}

export function metaWarnings(m: MetaInput): string[] {
  const w: string[] = [];
  const t = m.title.trim().length;
  const d = m.description.trim().length;
  if (t === 0) w.push("Add a title: it is the most important on-page SEO element.");
  else if (t > TITLE_MAX) w.push(`The title is ${t} characters. Google usually shows about ${TITLE_MAX}, so the end may be cut off.`);
  if (d === 0) w.push("Add a description. Without one, Google picks text from the page.");
  else if (d < DESCRIPTION_MIN) w.push(`The description is only ${d} characters. Around ${DESCRIPTION_MIN} to ${DESCRIPTION_MAX} gives you room to explain the page.`);
  else if (d > DESCRIPTION_MAX) w.push(`The description is ${d} characters. Google usually shows about ${DESCRIPTION_MAX}, so the end may be cut off.`);
  if (m.og && m.image.trim() === "") w.push("Add a share image (about 1200 x 630 pixels) so links look good when shared.");
  if (!m.index) w.push("noindex asks search engines to leave this page out of results. Use it only for pages you do not want found.");
  if (m.canonical.trim() === "") w.push("A canonical URL helps avoid duplicate-content problems when the same page has several addresses.");
  return w;
}

export function buildMetaTags(m: MetaInput): string {
  const lines: string[] = [];
  const title = m.title.trim();
  const description = m.description.trim();
  const canonical = m.canonical.trim();
  if (title) lines.push(`<title>${escapeText(title)}</title>`);
  if (description) lines.push(`<meta name="description" content="${escapeAttr(description)}">`);
  if (canonical) lines.push(`<link rel="canonical" href="${escapeAttr(canonical)}">`);
  if (m.viewport) lines.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
  if (!m.index || !m.follow) lines.push(`<meta name="robots" content="${m.index ? "index" : "noindex"}, ${m.follow ? "follow" : "nofollow"}">`);
  if (m.author.trim()) lines.push(`<meta name="author" content="${escapeAttr(m.author.trim())}">`);
  if (m.themeColor.trim()) lines.push(`<meta name="theme-color" content="${escapeAttr(m.themeColor.trim())}">`);

  if (m.og) {
    if (lines.length > 0) lines.push("");
    lines.push("<!-- Open Graph -->");
    lines.push(`<meta property="og:type" content="${m.ogType}">`);
    if (title) lines.push(`<meta property="og:title" content="${escapeAttr(title)}">`);
    if (description) lines.push(`<meta property="og:description" content="${escapeAttr(description)}">`);
    if (canonical) lines.push(`<meta property="og:url" content="${escapeAttr(canonical)}">`);
    if (m.siteName.trim()) lines.push(`<meta property="og:site_name" content="${escapeAttr(m.siteName.trim())}">`);
    if (m.image.trim()) lines.push(`<meta property="og:image" content="${escapeAttr(m.image.trim())}">`);
  }

  if (m.twitterCard !== "none") {
    if (lines.length > 0) lines.push("");
    lines.push("<!-- X (Twitter) card -->");
    lines.push(`<meta name="twitter:card" content="${m.twitterCard}">`);
    if (title) lines.push(`<meta name="twitter:title" content="${escapeAttr(title)}">`);
    if (description) lines.push(`<meta name="twitter:description" content="${escapeAttr(description)}">`);
    if (m.image.trim()) lines.push(`<meta name="twitter:image" content="${escapeAttr(m.image.trim())}">`);
    const handle = m.twitterSite.trim().replace(/^@/, "");
    if (handle) lines.push(`<meta name="twitter:site" content="@${escapeAttr(handle)}">`);
  }
  return lines.join("\n") + (lines.length ? "\n" : "");
}

/** Truncates the way a search result does, with an ellipsis. */
export function truncate(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return t.slice(0, max - 1).trimEnd() + "…";
}

/** "https://example.com/blog/post" -> "example.com › blog › post" */
export function breadcrumbUrl(url: string): string {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    return [u.host, ...parts].join(" › ");
  } catch {
    return "example.com";
  }
}
