/**
 * robots.txt builder and validator. Pure functions; the output follows the
 * Robots Exclusion Protocol (RFC 9309): groups of User-agent lines followed by
 * Allow and Disallow rules, plus Sitemap lines.
 */

export interface RobotsGroup {
  /** One user-agent token per group, e.g. "*" or "Googlebot". */
  agent: string;
  disallow: string[];
  allow: string[];
  /** Seconds between requests. Bing and some others honour it; Google ignores it. */
  crawlDelay?: number;
}

export interface RobotsConfig {
  groups: RobotsGroup[];
  sitemaps: string[];
}

export interface AiCrawler {
  agent: string;
  owner: string;
  purpose: string;
}

/** Crawlers commonly blocked by sites that do not want their content used for AI training or answers. */
export const AI_CRAWLERS: AiCrawler[] = [
  { agent: "GPTBot", owner: "OpenAI", purpose: "Collects public pages that may be used to train models" },
  { agent: "ChatGPT-User", owner: "OpenAI", purpose: "Fetches a page when a ChatGPT user asks about it" },
  { agent: "OAI-SearchBot", owner: "OpenAI", purpose: "Indexes pages for ChatGPT search results" },
  { agent: "ClaudeBot", owner: "Anthropic", purpose: "Collects public pages that may be used to train models" },
  { agent: "anthropic-ai", owner: "Anthropic", purpose: "Older Anthropic crawler token" },
  { agent: "Google-Extended", owner: "Google", purpose: "Controls use of your content for Gemini training and grounding" },
  { agent: "CCBot", owner: "Common Crawl", purpose: "Builds the open Common Crawl dataset used to train many models" },
  { agent: "PerplexityBot", owner: "Perplexity", purpose: "Indexes pages for Perplexity answers" },
  { agent: "Applebot-Extended", owner: "Apple", purpose: "Controls use of your content for Apple AI training" },
  { agent: "Bytespider", owner: "ByteDance", purpose: "ByteDance crawler" },
];

const AGENT_RE = /^[A-Za-z0-9*_.\-]+$/;

export function isValidAgent(agent: string): boolean {
  return AGENT_RE.test(agent);
}

/** A path rule must be empty (Disallow only), start with "/" or with "*". */
export function isValidPath(path: string): boolean {
  return path === "" || path.startsWith("/") || path.startsWith("*");
}

export function isValidSitemapUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateRobots(cfg: RobotsConfig): string[] {
  const problems: string[] = [];
  if (cfg.groups.length === 0 && cfg.sitemaps.length === 0) problems.push("Add at least one rule or a sitemap.");
  cfg.groups.forEach((g, i) => {
    const label = g.agent || `group ${i + 1}`;
    if (g.agent.trim() === "") problems.push(`Group ${i + 1} needs a user-agent (use * for all crawlers).`);
    else if (!isValidAgent(g.agent)) problems.push(`"${g.agent}" is not a valid user-agent token. Use letters, numbers, dots, dashes and underscores.`);
    for (const p of g.disallow) if (!isValidPath(p)) problems.push(`Disallow "${p}" in ${label} must start with / or *.`);
    for (const p of g.allow) if (!isValidPath(p)) problems.push(`Allow "${p}" in ${label} must start with / or *.`);
    if (g.crawlDelay !== undefined && (!Number.isFinite(g.crawlDelay) || g.crawlDelay < 0 || g.crawlDelay > 3600)) {
      problems.push(`Crawl-delay in ${label} must be between 0 and 3600 seconds.`);
    }
  });
  for (const s of cfg.sitemaps) {
    if (!isValidSitemapUrl(s)) problems.push(`Sitemap "${s}" must be a full URL starting with http:// or https://.`);
  }
  return problems;
}

/** Warnings that do not block the file but are worth knowing about. */
export function robotsWarnings(cfg: RobotsConfig): string[] {
  const warnings: string[] = [];
  const all = cfg.groups.find((g) => g.agent === "*");
  if (all && all.disallow.includes("/") && all.allow.length === 0) {
    warnings.push("This blocks every crawler from the whole site. Search engines will not crawl it, so it will drop out of results. Fine for a staging site, a mistake for a live one.");
  }
  if (cfg.groups.some((g) => g.crawlDelay !== undefined && g.crawlDelay > 0)) {
    warnings.push("Google ignores Crawl-delay. Bing and some other crawlers follow it.");
  }
  if (cfg.groups.some((g) => g.disallow.some((p) => /\.(css|js)$/i.test(p) || p === "/wp-includes/"))) {
    warnings.push("Blocking CSS, JavaScript or core asset folders can stop Google from rendering your pages properly.");
  }
  if (cfg.sitemaps.length === 0) warnings.push("Consider adding a Sitemap line so crawlers can find all your pages.");
  const seen = new Set<string>();
  for (const g of cfg.groups) {
    const key = g.agent.toLowerCase();
    if (seen.has(key)) warnings.push(`The user-agent "${g.agent}" appears in more than one group. Crawlers may merge or ignore duplicates.`);
    seen.add(key);
  }
  return warnings;
}

function clean(lines: string[]): string[] {
  return lines.map((l) => l.trim()).filter((l) => l !== "");
}

export function buildRobots(cfg: RobotsConfig): string {
  const out: string[] = [];
  for (const g of cfg.groups) {
    const agent = g.agent.trim();
    if (agent === "") continue;
    const disallow = clean(g.disallow);
    const allow = clean(g.allow);
    out.push(`User-agent: ${agent}`);
    for (const p of allow) out.push(`Allow: ${p}`);
    for (const p of disallow) out.push(`Disallow: ${p}`);
    // An empty Disallow is how a group says "everything is allowed".
    if (allow.length === 0 && disallow.length === 0) out.push("Disallow:");
    if (g.crawlDelay !== undefined && g.crawlDelay > 0) out.push(`Crawl-delay: ${g.crawlDelay}`);
    out.push("");
  }
  for (const s of clean(cfg.sitemaps)) out.push(`Sitemap: ${s}`);
  return out.join("\n").trim() + "\n";
}

export interface RobotsPreset {
  id: string;
  label: string;
  hint: string;
  config: Omit<RobotsConfig, "sitemaps">;
}

export const ROBOTS_PRESETS: RobotsPreset[] = [
  { id: "allow", label: "Allow everything", hint: "Let all crawlers visit the whole site", config: { groups: [{ agent: "*", disallow: [], allow: [] }] } },
  { id: "block", label: "Block everything", hint: "For staging or private sites", config: { groups: [{ agent: "*", disallow: ["/"], allow: [] }] } },
  {
    id: "wordpress",
    label: "WordPress",
    hint: "Hides the admin area but keeps ajax working",
    config: { groups: [{ agent: "*", disallow: ["/wp-admin/", "/?s=", "/search/"], allow: ["/wp-admin/admin-ajax.php"] }] },
  },
  {
    id: "shop",
    label: "Online shop",
    hint: "Keeps cart, checkout and account pages out of search",
    config: { groups: [{ agent: "*", disallow: ["/cart", "/checkout", "/account", "/*?sort=", "/*?filter="], allow: [] }] },
  },
  {
    id: "no-ai",
    label: "Block AI crawlers",
    hint: "Allow search engines but ask AI crawlers to stay out",
    config: {
      groups: [{ agent: "*", disallow: [], allow: [] }, ...AI_CRAWLERS.map((c) => ({ agent: c.agent, disallow: ["/"], allow: [] }))],
    },
  },
];
