/** A small rule-based reader for browser user agent strings. */

export interface UaPart {
  name: string;
  version: string;
}

export interface ParsedUa {
  browser: UaPart;
  engine: UaPart;
  os: UaPart;
  /** Desktop, Mobile, Tablet, TV, Game console, Bot or tool, or Unknown. */
  deviceType: string;
  /** Model or maker when the string names one, such as "Pixel 8". */
  deviceModel: string;
  isBot: boolean;
  notes: string[];
}

export const SAMPLE_UAS: { label: string; ua: string }[] = [
  { label: "Chrome on Windows", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" },
  { label: "Safari on iPhone", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1.2 Mobile/15E148 Safari/604.1" },
  { label: "Chrome on Android", ua: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.144 Mobile Safari/537.36" },
  { label: "Firefox on Linux", ua: "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0" },
  { label: "Edge on Windows", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.2210.91" },
  { label: "Safari on Mac", ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15" },
  { label: "Samsung Internet", ua: "Mozilla/5.0 (Linux; Android 13; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36" },
  { label: "Googlebot", ua: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" },
];

const NONE: UaPart = { name: "Unknown", version: "" };

function match(ua: string, re: RegExp): RegExpMatchArray | null {
  return ua.match(re);
}

const BOTS: [RegExp, string][] = [
  [/Googlebot(?:-[A-Za-z]+)?\/?([\d.]*)/, "Googlebot"],
  [/bingbot\/?([\d.]*)/i, "Bingbot"],
  [/Slurp/, "Yahoo Slurp"],
  [/DuckDuckBot\/?([\d.]*)/, "DuckDuckBot"],
  [/Baiduspider\/?([\d.]*)/, "Baiduspider"],
  [/YandexBot\/?([\d.]*)/, "YandexBot"],
  [/Applebot\/?([\d.]*)/, "Applebot"],
  [/facebookexternalhit\/?([\d.]*)/, "Facebook crawler"],
  [/Twitterbot\/?([\d.]*)/, "Twitterbot"],
  [/LinkedInBot\/?([\d.]*)/, "LinkedInBot"],
  [/GPTBot\/?([\d.]*)/, "GPTBot"],
  [/ClaudeBot\/?([\d.]*)/, "ClaudeBot"],
  [/PerplexityBot\/?([\d.]*)/, "PerplexityBot"],
  [/AhrefsBot\/?([\d.]*)/, "AhrefsBot"],
  [/SemrushBot\/?([\d.]*)/, "SemrushBot"],
  [/MJ12bot\/?([\d.]*)/, "MJ12bot"],
];

const TOOLS: [RegExp, string][] = [
  [/^curl\/([\d.]+)/, "curl"],
  [/^Wget\/([\d.]+)/, "Wget"],
  [/^python-requests\/([\d.]+)/, "python-requests"],
  [/^Go-http-client\/([\d.]+)/, "Go http client"],
  [/^PostmanRuntime\/([\d.]+)/, "Postman"],
  [/^axios\/([\d.]+)/, "axios"],
  [/^node-fetch\/([\d.]+)/, "node-fetch"],
  [/^okhttp\/([\d.]+)/, "OkHttp"],
];

function windowsName(nt: string): string {
  const map: Record<string, string> = { "10.0": "10 or 11", "6.3": "8.1", "6.2": "8", "6.1": "7", "6.0": "Vista", "5.2": "XP 64-bit", "5.1": "XP", "5.0": "2000" };
  return map[nt] ?? nt;
}

function parseBrowser(ua: string): UaPart {
  let m: RegExpMatchArray | null;
  if ((m = match(ua, /(?:Edg|EdgA|EdgiOS|Edge)\/([\d.]+)/))) return { name: "Edge", version: m[1] };
  if ((m = match(ua, /(?:OPR|OPiOS|OPT)\/([\d.]+)/))) return { name: "Opera", version: m[1] };
  if ((m = match(ua, /Opera[/ ]([\d.]+)/))) return { name: "Opera", version: (match(ua, /Version\/([\d.]+)/) ?? m)[1] };
  if ((m = match(ua, /SamsungBrowser\/([\d.]+)/))) return { name: "Samsung Internet", version: m[1] };
  if ((m = match(ua, /UCBrowser\/([\d.]+)/))) return { name: "UC Browser", version: m[1] };
  if ((m = match(ua, /Vivaldi\/([\d.]+)/))) return { name: "Vivaldi", version: m[1] };
  if ((m = match(ua, /YaBrowser\/([\d.]+)/))) return { name: "Yandex Browser", version: m[1] };
  if ((m = match(ua, /FBAV\/([\d.]+)/))) return { name: "Facebook app", version: m[1] };
  if ((m = match(ua, /Instagram ([\d.]+)/))) return { name: "Instagram app", version: m[1] };
  if ((m = match(ua, /(?:Firefox|FxiOS)\/([\d.]+)/))) return { name: "Firefox", version: m[1] };
  if (/; wv\)/.test(ua) && (m = match(ua, /Chrome\/([\d.]+)/))) return { name: "Android WebView", version: m[1] };
  if ((m = match(ua, /Chromium\/([\d.]+)/))) return { name: "Chromium", version: m[1] };
  if ((m = match(ua, /(?:Chrome|CriOS|CrMo)\/([\d.]+)/))) return { name: "Chrome", version: m[1] };
  if ((m = match(ua, /Version\/([\d.]+).*Safari\//))) return { name: "Safari", version: m[1] };
  if ((m = match(ua, /MSIE ([\d.]+)/))) return { name: "Internet Explorer", version: m[1] };
  if ((m = match(ua, /Trident\/[\d.]+.*rv:([\d.]+)/))) return { name: "Internet Explorer", version: m[1] };
  return NONE;
}

function parseEngine(ua: string, isIos: boolean): UaPart {
  let m: RegExpMatchArray | null;
  if ((m = match(ua, /Trident\/([\d.]+)/))) return { name: "Trident", version: m[1] };
  if ((m = match(ua, /Edge\/([\d.]+)/))) return { name: "EdgeHTML", version: m[1] };
  if (isIos) {
    m = match(ua, /AppleWebKit\/([\d.]+)/);
    return { name: "WebKit", version: m ? m[1] : "" };
  }
  if ((m = match(ua, /Presto\/([\d.]+)/))) return { name: "Presto", version: m[1] };
  if (/Gecko\/\d/.test(ua) && /Firefox\//.test(ua)) {
    m = match(ua, /rv:([\d.]+)/);
    return { name: "Gecko", version: m ? m[1] : "" };
  }
  if ((m = match(ua, /(?:Chrome|Chromium)\/([\d.]+)/))) return { name: "Blink", version: m[1] };
  if ((m = match(ua, /AppleWebKit\/([\d.]+)/))) return { name: "WebKit", version: m[1] };
  return NONE;
}

function parseOs(ua: string): UaPart {
  let m: RegExpMatchArray | null;
  if ((m = match(ua, /Windows Phone (?:OS )?([\d.]+)/))) return { name: "Windows Phone", version: m[1] };
  if ((m = match(ua, /Windows NT ([\d.]+)/))) return { name: "Windows", version: windowsName(m[1]) };
  if ((m = match(ua, /\(iPad[^)]*CPU OS ([\d_]+)/))) {
    const v = m[1].replace(/_/g, ".");
    return { name: Number(v.split(".")[0]) >= 13 ? "iPadOS" : "iOS", version: v };
  }
  if ((m = match(ua, /(?:iPhone|iPod)[^)]*OS ([\d_]+)/))) return { name: "iOS", version: m[1].replace(/_/g, ".") };
  if ((m = match(ua, /Android[ /]([\d.]+)/))) return { name: "Android", version: m[1] };
  if ((m = match(ua, /CrOS \S+ ([\d.]+)/))) return { name: "ChromeOS", version: m[1] };
  if ((m = match(ua, /Mac OS X ([\d_.]+)/))) return { name: "macOS", version: m[1].replace(/_/g, ".") };
  if (/Ubuntu/.test(ua)) return { name: "Ubuntu", version: "" };
  if (/Fedora/.test(ua)) return { name: "Fedora", version: "" };
  if (/Linux/.test(ua)) return { name: "Linux", version: "" };
  if (/X11/.test(ua)) return { name: "Unix-like", version: "" };
  return NONE;
}

function androidModel(ua: string): string {
  const m = match(ua, /Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/);
  if (!m) return "";
  const model = m[1].trim();
  return model === "K" || model === "" ? "" : model;
}

/** Read a user agent string. Browsers can say anything they like, so treat the result as a good guess. */
export function parseUserAgent(raw: string): ParsedUa | null {
  const ua = raw.trim();
  if (ua === "") return null;
  const notes: string[] = [];

  for (const [re, name] of BOTS) {
    const m = ua.match(re);
    if (m) {
      return { browser: { name, version: m[1] ?? "" }, engine: NONE, os: NONE, deviceType: "Bot or tool", deviceModel: "", isBot: true, notes: ["This is a crawler. Real crawlers can be checked by a reverse DNS lookup, because anyone can send a fake bot name."] };
    }
  }
  for (const [re, name] of TOOLS) {
    const m = ua.match(re);
    if (m) {
      return { browser: { name, version: m[1] }, engine: NONE, os: NONE, deviceType: "Bot or tool", deviceModel: "", isBot: true, notes: ["This looks like a command-line tool or code library rather than a browser."] };
    }
  }
  const generic = /Android|iPhone|iPad|iPod|Windows Phone/.test(ua) ? null : ua.match(/([A-Za-z0-9._-]*(?:bot|crawler|spider|crawling)[A-Za-z0-9._-]*)\/?([\d.]*)/i);
  if (generic) {
    return { browser: { name: generic[1], version: generic[2] ?? "" }, engine: NONE, os: NONE, deviceType: "Bot or tool", deviceModel: "", isBot: true, notes: ["The string contains a word such as bot, crawler or spider, so it is treated as an automated client."] };
  }

  const browser = parseBrowser(ua);
  const os = parseOs(ua);
  const isIos = os.name === "iOS" || os.name === "iPadOS";
  const engine = parseEngine(ua, isIos);

  let deviceType = "Unknown";
  let deviceModel = "";
  if (/iPad/.test(ua)) {
    deviceType = "Tablet";
    deviceModel = "iPad";
  } else if (/iPhone/.test(ua)) {
    deviceType = "Mobile";
    deviceModel = "iPhone";
  } else if (/iPod/.test(ua)) {
    deviceType = "Mobile";
    deviceModel = "iPod";
  } else if (os.name === "Android") {
    deviceType = /Mobile/.test(ua) ? "Mobile" : "Tablet";
    deviceModel = androidModel(ua);
    if (deviceModel === "" && /Android [\d.]+; K\)/.test(ua)) notes.push("Recent Chrome versions hide the device model and send the letter K instead.");
  } else if (os.name === "Windows Phone" || /Mobile/.test(ua)) {
    deviceType = "Mobile";
  } else if (/PlayStation|Xbox|Nintendo/.test(ua)) {
    deviceType = "Game console";
  } else if (/SmartTV|SMART-TV|Tizen|Web0S|HbbTV|AppleTV|Roku|CrKey/.test(ua)) {
    deviceType = "TV";
  } else if (["Windows", "macOS", "Linux", "Ubuntu", "Fedora", "ChromeOS", "Unix-like"].includes(os.name)) {
    deviceType = "Desktop";
  }

  if (os.name === "Windows" && os.version === "10 or 11") notes.push("Windows 10 and Windows 11 send the same version number, so a user agent cannot tell them apart.");
  if (os.name === "macOS" && os.version === "10.15.7") notes.push("Browsers keep reporting macOS 10.15.7 even on newer versions, so the real macOS version cannot be read from this string.");
  if ((browser.name === "Chrome" || browser.name === "Edge") && /^\d+\.0\.0\.0$/.test(browser.version)) notes.push("Chrome sends only the major version and shows the rest as 0.0.0 on purpose, to reduce tracking.");
  if (browser.name === "Unknown") notes.push("No known browser name was found in this string.");

  return { browser, engine, os, deviceType, deviceModel, isBot: false, notes };
}

export function partText(p: UaPart): string {
  return p.version ? `${p.name} ${p.version}` : p.name;
}
