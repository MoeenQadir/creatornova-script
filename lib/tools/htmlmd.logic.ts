/**
 * HTML -> Markdown using Turndown (plus the GFM plugin for tables,
 * strikethrough and task lists). Loaded on demand. Turndown parses the HTML
 * into a detached document, so scripts in the input never run.
 */

export interface HtmlMdOptions {
  heading: "atx" | "setext";
  bullet: "-" | "*" | "+";
  codeBlock: "fenced" | "indented";
  gfm: boolean;
}

export const DEFAULT_HTML_MD: HtmlMdOptions = { heading: "atx", bullet: "-", codeBlock: "fenced", gfm: true };

export const MAX_HTML_CHARS = 2_000_000;

type Plugin = (service: unknown) => void;
type GfmModule = { gfm?: Plugin; default?: { gfm?: Plugin } };

export async function htmlToMarkdown(html: string, options: HtmlMdOptions = DEFAULT_HTML_MD): Promise<string> {
  if (html.trim() === "") throw new Error("Paste some HTML to convert.");
  if (html.length > MAX_HTML_CHARS) throw new Error("The HTML is over 2 million characters. Convert it in smaller parts.");
  const mod = await import("turndown");
  const TurndownService = (mod as unknown as { default: typeof import("turndown") }).default;
  const service = new TurndownService({
    headingStyle: options.heading,
    bulletListMarker: options.bullet,
    codeBlockStyle: options.codeBlock,
    emDelimiter: "*",
    hr: "---",
  });
  service.remove(["script", "style", "noscript", "template"]);
  if (options.gfm) {
    const plugin = (await import("turndown-plugin-gfm")) as unknown as GfmModule;
    const gfm = plugin.gfm ?? plugin.default?.gfm;
    if (gfm) service.use(gfm as never);
  }
  return service.turndown(html).trim();
}
