/**
 * Conservative SVG cleaner — strips comments, editor metadata and
 * non-rendering attributes; keeps the drawing intact. Pure, tested.
 */

export interface SvgOptimizeResult {
  svg: string;
  before: number;
  after: number;
  removed: string[];
}

const EDITOR_ATTRS = [
  /(?:sodipodi|inkscape):[\w-]+="[^"]*"/g,
  /(?:xmlns:sodipodi|xmlns:inkscape|xmlns:dc|xmlns:cc|xmlns:rdf|xmlns:svg)="[^"]*"/g,
  /\sdata-name="[^"]*"/g,
  /\sid="[^"]*"/g,
  /\sclass="[^"]*"/g,
];

const BLOCKS = [
  /<metadata[\s\S]*?<\/metadata>/g,
  /<!--[\s\S]*?-->/g,
  /<title[\s\S]*?<\/title>/g,
  /<desc[\s\S]*?<\/desc>/g,
  /<\?xml[\s\S]*?\?>/g,
  /<!DOCTYPE[^>]*>/g,
];

export function optimizeSvg(input: string): SvgOptimizeResult {
  const before = input.length;
  const removed: string[] = [];
  let svg = input;

  for (const re of BLOCKS) {
    if (re.test(svg)) removed.push(re.source.replace(/[\s\S]*?<|>\$/g, "").slice(0, 24));
    svg = svg.replace(re, "");
  }

  // Keep the required xmlns but drop editor namespace declarations.
  svg = svg.replace(/<(svg)\b([^>]*)>/, (_m, tag, attrs: string) => {
    let cleaned = attrs;
    for (const re of EDITOR_ATTRS) cleaned = cleaned.replace(re, "");
    cleaned = cleaned.replace(/\s{2,}/g, " ").trim();
    if (!/xmlns=/.test(cleaned)) {
      cleaned += ' xmlns="http://www.w3.org/2000/svg"';
    }
    return `<${tag} ${cleaned}>`;
  });

  // Collapse whitespace between elements and trim each attribute list.
  svg = svg.replace(/>\s+</g, "><").replace(/\s{2,}/g, " ").trim();

  return {
    svg,
    before,
    after: svg.length,
    removed: [...new Set(removed)],
  };
}

export function svgDimensions(svg: string): { width: string | null; height: string | null } {
  const w = /(?:^|\s)width="([^"]+)"/.exec(svg);
  const h = /(?:^|\s)height="([^"]+)"/.exec(svg);
  const vb = /viewBox="([^"]+)"/.exec(svg);
  if (w && h) return { width: w[1], height: h[1] };
  if (vb) {
    const parts = vb[1].trim().split(/\s+/);
    return { width: parts[2] ?? null, height: parts[3] ?? null };
  }
  return { width: null, height: null };
}
