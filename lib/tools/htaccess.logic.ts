/** Builds an Apache .htaccess file from a list of choices. */

export type WwwMode = "keep" | "add" | "remove";
export type CacheLength = "week" | "month" | "sixMonths" | "year";

export const CACHE_LENGTHS: { value: CacheLength; label: string; apache: string }[] = [
  { value: "week", label: "1 week", apache: "access plus 1 week" },
  { value: "month", label: "1 month", apache: "access plus 1 month" },
  { value: "sixMonths", label: "6 months", apache: "access plus 6 months" },
  { value: "year", label: "1 year", apache: "access plus 1 year" },
];

export interface HtaccessOptions {
  forceHttps: boolean;
  www: WwwMode;
  hsts: boolean;
  hideHtml: boolean;
  spaFallback: boolean;
  gzip: boolean;
  caching: boolean;
  cacheLength: CacheLength;
  securityHeaders: boolean;
  noListing: boolean;
  protectFiles: boolean;
  hideSignature: boolean;
  charset: boolean;
  /** One path per line, or "" for none. */
  errorPage404: string;
  errorPage403: string;
  errorPage500: string;
  /** One "old new" pair per line. */
  redirects: string;
  redirectCode: 301 | 302;
  /** One IP address or range per line. */
  blockedIps: string;
  /** A domain whose pages may still show your images, such as example.com. */
  hotlinkDomain: string;
}

export const DEFAULT_OPTIONS: HtaccessOptions = {
  forceHttps: true,
  www: "keep",
  hsts: false,
  hideHtml: false,
  spaFallback: false,
  gzip: true,
  caching: true,
  cacheLength: "month",
  securityHeaders: true,
  noListing: true,
  protectFiles: true,
  hideSignature: true,
  charset: true,
  errorPage404: "/404.html",
  errorPage403: "",
  errorPage500: "",
  redirects: "",
  redirectCode: 301,
  blockedIps: "",
  hotlinkDomain: "",
};

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/;
const IPV6 = /^[0-9a-fA-F:]+(?:\/\d{1,3})?$/;
const DOMAIN = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function isValidIp(value: string): boolean {
  const v = value.trim();
  const m = v.match(IPV4);
  if (m) {
    if (m.slice(1, 5).some((p) => Number(p) > 255)) return false;
    return m[5] === undefined || Number(m[5]) <= 32;
  }
  if (v.includes(":") && IPV6.test(v)) {
    const [addr, bits] = v.split("/");
    if (!/^[0-9a-fA-F:]+$/.test(addr) || addr.split(":").length > 8 || addr.split("::").length > 2) return false;
    return bits === undefined || Number(bits) <= 128;
  }
  return false;
}

export function isValidDomain(value: string): boolean {
  return DOMAIN.test(value.trim());
}

function lines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"));
}

function isPath(p: string): boolean {
  return /^\/[^\s"'<>\\]*$/.test(p);
}

function isTarget(p: string): boolean {
  return isPath(p) || /^https?:\/\/[^\s"'<>\\]+$/i.test(p);
}

/** Everything wrong with the options, one message per problem. Empty when the file can be built. */
export function htaccessProblems(o: HtaccessOptions): string[] {
  const out: string[] = [];
  for (const [label, value] of [
    ["404 page", o.errorPage404],
    ["403 page", o.errorPage403],
    ["500 page", o.errorPage500],
  ] as const) {
    const v = value.trim();
    if (v !== "" && !isPath(v)) out.push(`The ${label} must be a path that starts with / and has no spaces, for example /404.html.`);
  }
  for (const line of lines(o.redirects)) {
    const parts = line.split(/\s+/);
    if (parts.length !== 2 || !isPath(parts[0]) || !isTarget(parts[1])) out.push(`Redirect line "${line}" must be an old path and a new path or address, separated by a space, such as /old-page /new-page.`);
  }
  for (const line of lines(o.blockedIps)) {
    if (!isValidIp(line)) out.push(`"${line}" is not a valid IP address or range.`);
  }
  const d = o.hotlinkDomain.trim();
  if (d !== "" && !isValidDomain(d)) out.push(`"${d}" is not a valid domain. Use a name such as example.com.`);
  if (o.hsts && !o.forceHttps) out.push("HSTS tells browsers to use only HTTPS, so turn on the HTTPS redirect first.");
  return out;
}

function escapeDomain(d: string): string {
  return d.trim().toLowerCase().replace(/^www\./, "").replace(/\./g, "\\.");
}

/** The .htaccess text for the options. Call htaccessProblems first. */
export function buildHtaccess(o: HtaccessOptions): string {
  const blocks: string[] = [];
  const rewrite: string[] = [];
  const scheme = o.forceHttps ? "https" : "%{REQUEST_SCHEME}";

  if (o.www === "add") {
    rewrite.push("# Always use www", "RewriteCond %{HTTP_HOST} !^www\\. [NC]", `RewriteRule ^ ${scheme}://www.%{HTTP_HOST}%{REQUEST_URI} [L,R=301]`);
  } else if (o.www === "remove") {
    rewrite.push("# Never use www", "RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]", `RewriteRule ^ ${scheme}://%1%{REQUEST_URI} [L,R=301]`);
  }
  if (o.forceHttps) {
    rewrite.push("# Send HTTP visitors to HTTPS", "RewriteCond %{HTTPS} off", "RewriteCond %{HTTP:X-Forwarded-Proto} !https", "RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]");
  }
  const domain = o.hotlinkDomain.trim();
  if (domain !== "") {
    rewrite.push(
      "# Stop other sites from showing your images",
      "RewriteCond %{HTTP_REFERER} !^$",
      `RewriteCond %{HTTP_REFERER} !^https?://([a-z0-9-]+\\.)*${escapeDomain(domain)}(/|$) [NC]`,
      "RewriteRule \\.(jpe?g|png|gif|webp|avif|svg)$ - [F,NC,L]",
    );
  }
  if (o.hideHtml) {
    rewrite.push(
      "# Show /about for about.html",
      "RewriteCond %{THE_REQUEST} \\s/+(.+?)\\.html[\\s?]",
      "RewriteRule ^ /%1 [R=301,L]",
      "RewriteCond %{REQUEST_FILENAME} !-d",
      "RewriteCond %{REQUEST_FILENAME}.html -f",
      "RewriteRule ^(.+?)/?$ $1.html [L]",
    );
  }
  if (rewrite.length) blocks.push(["<IfModule mod_rewrite.c>", "RewriteEngine On", ...rewrite, "</IfModule>"].join("\n"));

  if (o.hsts) blocks.push(["<IfModule mod_headers.c>", '  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"', "</IfModule>"].join("\n"));

  const redirects = lines(o.redirects).map((l) => {
    const [from, to] = l.split(/\s+/);
    return `Redirect ${o.redirectCode} ${from} ${to}`;
  });
  if (redirects.length) blocks.push(["# Redirects", ...redirects].join("\n"));

  if (o.spaFallback) blocks.push("# Single-page app: unknown URLs open index.html\nFallbackResource /index.html");

  const errors: string[] = [];
  if (o.errorPage403.trim()) errors.push(`ErrorDocument 403 ${o.errorPage403.trim()}`);
  if (o.errorPage404.trim()) errors.push(`ErrorDocument 404 ${o.errorPage404.trim()}`);
  if (o.errorPage500.trim()) errors.push(`ErrorDocument 500 ${o.errorPage500.trim()}`);
  if (errors.length) blocks.push(["# Custom error pages", ...errors].join("\n"));

  const ips = lines(o.blockedIps);
  if (ips.length) blocks.push(["# Block these visitors", "<RequireAll>", "  Require all granted", ...ips.map((ip) => `  Require not ip ${ip}`), "</RequireAll>"].join("\n"));

  const misc: string[] = [];
  if (o.noListing) misc.push("# Do not list the files in a folder", "Options -Indexes");
  if (o.hideSignature) misc.push("# Hide the server version", "ServerSignature Off");
  if (o.charset) misc.push("# Default text encoding", "AddDefaultCharset UTF-8");
  if (misc.length) blocks.push(misc.join("\n"));

  if (o.protectFiles) {
    blocks.push(["# Block hidden, backup and log files", '<FilesMatch "^\\.(ht|env)">', "  Require all denied", "</FilesMatch>", '<FilesMatch "\\.(bak|old|sql|log|ini)$">', "  Require all denied", "</FilesMatch>"].join("\n"));
  }

  if (o.securityHeaders) {
    blocks.push(
      [
        "# Security headers",
        "<IfModule mod_headers.c>",
        '  Header always set X-Content-Type-Options "nosniff"',
        '  Header always set X-Frame-Options "SAMEORIGIN"',
        '  Header always set Referrer-Policy "strict-origin-when-cross-origin"',
        '  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"',
        "</IfModule>",
      ].join("\n"),
    );
  }

  if (o.gzip) {
    blocks.push(
      [
        "# Compress text files",
        "<IfModule mod_deflate.c>",
        "  AddOutputFilterByType DEFLATE text/html text/plain text/css text/xml text/javascript",
        "  AddOutputFilterByType DEFLATE application/javascript application/json application/xml application/rss+xml image/svg+xml",
        "</IfModule>",
      ].join("\n"),
    );
  }

  if (o.caching) {
    const apache = (CACHE_LENGTHS.find((c) => c.value === o.cacheLength) ?? CACHE_LENGTHS[1]).apache;
    blocks.push(
      [
        "# Let browsers keep static files",
        "<IfModule mod_expires.c>",
        "  ExpiresActive On",
        '  ExpiresByType text/html "access plus 0 seconds"',
        ...["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif", "image/svg+xml", "image/x-icon", "text/css", "text/javascript", "application/javascript", "font/woff", "font/woff2"].map((t) => `  ExpiresByType ${t} "${apache}"`),
        "</IfModule>",
      ].join("\n"),
    );
  }

  if (blocks.length === 0) return "# Nothing selected. Turn on at least one option.\n";
  return `# Generated online. Keep a copy of your old file before you replace it.\n\n${blocks.join("\n\n")}\n`;
}
