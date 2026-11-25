/**
 * URL encoding/decoding and parsing. Pure functions, tested.
 */

export interface UrlParts {
  protocol: string;
  host: string;
  port: string;
  pathname: string;
  hash: string;
  params: { key: string; value: string }[];
}

export function encodeComponent(text: string): string {
  return encodeURIComponent(text);
}

export function decodeComponent(text: string): string {
  try {
    return decodeURIComponent(text.replace(/\+/g, " "));
  } catch {
    throw new Error("Malformed encoding — invalid percent sequence.");
  }
}

export function encodeFullUrl(text: string): string {
  return encodeURI(text);
}

export function parseUrl(raw: string): UrlParts {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Not a valid absolute URL (include the protocol, e.g. https://).");
  }
  const params: { key: string; value: string }[] = [];
  url.searchParams.forEach((value, key) => params.push({ key, value }));
  return {
    protocol: url.protocol.replace(/:$/, ""),
    host: url.hostname,
    port: url.port,
    pathname: url.pathname,
    hash: url.hash.replace(/^#/, ""),
    params,
  };
}
