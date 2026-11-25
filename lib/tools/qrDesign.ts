/**
 * QR code studio: payload builders for the extra content types (website,
 * WhatsApp, email, SMS, phone, map location) and an SVG renderer for styled
 * codes: module shapes, corner ("eye") shapes, gradient, centre logo and a
 * "Scan me" frame. Everything is a pure function, so the same SVG drives the
 * live preview, the SVG download and the PNG export.
 */
import { contrastRatio, parseHexColor, relativeLuminance } from "./contrast.logic";

/* ------------------------------------------------------------------ payloads */

/** Adds https:// to a bare domain like "example.com/menu"; leaves other schemes alone. */
export function normalizeUrl(raw: string): string {
  const value = raw.trim();
  if (value === "") throw new Error("Enter the web address the code should open.");
  if (/\s/.test(value)) throw new Error("A web address cannot contain spaces.");
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;
  if (/^[^\s/.]+(\.[^\s/.]+)+(\/.*)?$/.test(value) && /\.[a-z]{2,}/i.test(value)) return `https://${value}`;
  throw new Error("That does not look like a web address. Try something like example.com.");
}

/** Keeps a leading + and the digits of a phone number. */
export function cleanPhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 3) throw new Error("Enter a phone number.");
  if (digits.length > 15) throw new Error("That phone number is too long. Numbers have at most 15 digits.");
  return (trimmed.startsWith("+") ? "+" : "") + digits;
}

export function buildTelQr(phone: string): string {
  return `tel:${cleanPhone(phone)}`;
}

/** SMSTO is the format phone cameras on Android and iPhone both open as a new text message. */
export function buildSmsQr(phone: string, message: string): string {
  const number = cleanPhone(phone);
  const text = message.trim();
  return text ? `SMSTO:${number}:${text}` : `SMSTO:${number}`;
}

/** wa.me link: needs the full international number without + or a leading 0. */
export function buildWhatsAppQr(phone: string, message: string): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 0) throw new Error("Enter the WhatsApp number with its country code.");
  if (!trimmed.startsWith("+") && digits.startsWith("0")) {
    throw new Error("Write the number with the country code and without the first 0, e.g. 923001234567 instead of 03001234567.");
  }
  if (digits.length < 8 || digits.length > 15) {
    throw new Error("A WhatsApp number with its country code has 8 to 15 digits.");
  }
  const text = message.trim();
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function buildEmailQr(to: string, subject: string, body: string): string {
  const address = to.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new Error("Enter a valid email address.");
  const params: string[] = [];
  if (subject.trim()) params.push(`subject=${encodeURIComponent(subject.trim())}`);
  if (body.trim()) params.push(`body=${encodeURIComponent(body.trim())}`);
  return `mailto:${address}${params.length ? `?${params.join("&")}` : ""}`;
}

/** A Google Maps link for an address, a place name or "lat, lng" coordinates. Opens in any phone's browser or maps app. */
export function buildMapsQr(place: string): string {
  const value = place.trim();
  if (value === "") throw new Error("Enter an address, a place name or coordinates.");
  const coords = /^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(value);
  if (coords) {
    const lat = Number(coords[1]);
    const lng = Number(coords[2]);
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new Error("Latitude must be between -90 and 90, and longitude between -180 and 180.");
    }
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`;
}

/* ------------------------------------------------------------------- design */

export type ModuleStyle = "square" | "rounded" | "dots";
export type EyeStyle = "square" | "rounded" | "circle";

export interface QrLogo {
  /** Data URL of the image. */
  href: string;
  /** Logo width as a share of the code width, 0.1 to 0.3. */
  scale: number;
  /** Draw a background-coloured plate behind the logo. */
  plate: boolean;
}

export interface QrDesign {
  moduleStyle: ModuleStyle;
  eyeStyle: EyeStyle;
  fg: string;
  /** Second colour for a diagonal gradient; null for a solid colour. */
  fg2: string | null;
  bg: string;
  transparent: boolean;
  /** Colour for the three corner squares; null to match the code. */
  eyeColor: string | null;
  /** Quiet zone around the code, in modules. */
  margin: number;
  logo: QrLogo | null;
  /** Label printed under the code inside a frame; null or empty for no frame. */
  frameText: string | null;
}

/** The part of the `qrcode` package's BitMatrix this renderer needs. */
export interface QrMatrix {
  size: number;
  get(row: number, col: number): boolean | number;
}

const n = (value: number) => Number(value.toFixed(3));

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h / 2);
  return (
    `M${n(x + rr)} ${n(y)}h${n(w - 2 * rr)}a${n(rr)} ${n(rr)} 0 0 1 ${n(rr)} ${n(rr)}` +
    `v${n(h - 2 * rr)}a${n(rr)} ${n(rr)} 0 0 1 ${n(-rr)} ${n(rr)}` +
    `h${n(-(w - 2 * rr))}a${n(rr)} ${n(rr)} 0 0 1 ${n(-rr)} ${n(-rr)}` +
    `v${n(-(h - 2 * rr))}a${n(rr)} ${n(rr)} 0 0 1 ${n(rr)} ${n(-rr)}z`
  );
}

function circle(cx: number, cy: number, r: number): string {
  return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`;
}

/** One module with each corner rounded only where both neighbouring sides are empty. */
function softModule(x: number, y: number, up: boolean, right: boolean, down: boolean, left: boolean): string {
  const r = 0.5;
  const tl = !up && !left ? r : 0;
  const tr = !up && !right ? r : 0;
  const br = !down && !right ? r : 0;
  const bl = !down && !left ? r : 0;
  let d = `M${n(x + tl)} ${n(y)}H${n(x + 1 - tr)}`;
  if (tr) d += `A${r} ${r} 0 0 1 ${n(x + 1)} ${n(y + tr)}`;
  d += `V${n(y + 1 - br)}`;
  if (br) d += `A${r} ${r} 0 0 1 ${n(x + 1 - br)} ${n(y + 1)}`;
  d += `H${n(x + bl)}`;
  if (bl) d += `A${r} ${r} 0 0 1 ${n(x)} ${n(y + 1 - bl)}`;
  d += `V${n(y + tl)}`;
  if (tl) d += `A${r} ${r} 0 0 1 ${n(x + tl)} ${n(y)}`;
  return `${d}Z`;
}

function eyePaths(style: EyeStyle, x: number, y: number): { ring: string; ball: string } {
  if (style === "circle") {
    return {
      ring: circle(x + 3.5, y + 3.5, 3.5) + circle(x + 3.5, y + 3.5, 2.5),
      ball: circle(x + 3.5, y + 3.5, 1.5),
    };
  }
  if (style === "rounded") {
    return {
      ring: roundedRect(x, y, 7, 7, 2.2) + roundedRect(x + 1, y + 1, 5, 5, 1.4),
      ball: roundedRect(x + 2, y + 2, 3, 3, 0.9),
    };
  }
  return {
    ring: `M${x} ${y}h7v7h-7z M${x + 1} ${y + 1}h5v5h-5z`,
    ball: `M${x + 2} ${y + 2}h3v3h-3z`,
  };
}

/** Centre coordinates (row/col) of the alignment patterns for a code `size` modules wide. */
export function alignmentCenters(size: number): [number, number][] {
  const version = (size - 17) / 4;
  if (!Number.isInteger(version) || version < 2) return [];
  const count = Math.floor(version / 7) + 2;
  const step = size === 145 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2;
  const coords = [size - 7];
  for (let i = 1; i < count - 1; i++) coords[i] = coords[i - 1] - step;
  coords.push(6);
  coords.reverse();
  const centers: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) {
      // The three corners already hold finder patterns.
      if ((i === 0 && j === 0) || (i === 0 && j === count - 1) || (i === count - 1 && j === 0)) continue;
      centers.push([coords[i], coords[j]]);
    }
  }
  return centers;
}

function alignmentPath(style: EyeStyle, x: number, y: number): string {
  if (style === "circle") return circle(x + 2.5, y + 2.5, 2.5) + circle(x + 2.5, y + 2.5, 1.5) + circle(x + 2.5, y + 2.5, 0.5);
  if (style === "rounded") return roundedRect(x, y, 5, 5, 1.5) + roundedRect(x + 1, y + 1, 3, 3, 0.8) + roundedRect(x + 2, y + 2, 1, 1, 0.3);
  return `M${x} ${y}h5v5h-5z M${x + 1} ${y + 1}h3v3h-3z M${x + 2} ${y + 2}h1v1h-1z`;
}

export interface QrLayout {
  /** Total width and height in module units. */
  width: number;
  height: number;
  /** Where the top-left module sits. */
  offset: number;
}

const FRAME_BORDER = 1.2;

export function qrLayout(size: number, design: Pick<QrDesign, "margin" | "frameText">): QrLayout {
  const box = size + 2 * design.margin;
  if (!design.frameText?.trim()) return { width: box, height: box, offset: design.margin };
  const band = Math.max(5, box * 0.17);
  return { width: box + 2 * FRAME_BORDER, height: box + 2 * FRAME_BORDER + band, offset: design.margin + FRAME_BORDER };
}

/** Renders the matrix as a standalone SVG document `pixelWidth` pixels wide. */
export function buildQrSvg(matrix: QrMatrix, design: QrDesign, pixelWidth = 512): string {
  const N = matrix.size;
  const layout = qrLayout(N, design);
  const o = layout.offset;
  const framed = !!design.frameText?.trim();
  const paper = design.transparent ? "#ffffff" : design.bg;
  const defs: string[] = [];
  let fill = design.fg;
  if (design.fg2) {
    defs.push(
      `<linearGradient id="qrFill" gradientUnits="userSpaceOnUse" x1="${n(o)}" y1="${n(o)}" x2="${n(o + N)}" y2="${n(o + N)}">` +
        `<stop offset="0" stop-color="${design.fg}"/><stop offset="1" stop-color="${design.fg2}"/></linearGradient>`,
    );
    fill = "url(#qrFill)";
  }
  const eyeFill = design.eyeColor ?? fill;

  // Area the logo covers; modules there are left out so the logo reads cleanly.
  let logoBox: { x: number; y: number; size: number } | null = null;
  let plateBox: { x: number; y: number; size: number } | null = null;
  if (design.logo) {
    const scale = Math.min(0.3, Math.max(0.1, design.logo.scale));
    const size = N * scale;
    const pad = design.logo.plate ? Math.max(0.6, size * 0.08) : 0;
    logoBox = { x: o + (N - size) / 2, y: o + (N - size) / 2, size };
    plateBox = { x: logoBox.x - pad, y: logoBox.y - pad, size: size + 2 * pad };
  }
  const hidden = (row: number, col: number) => {
    if (!plateBox) return false;
    const cx = o + col + 0.5;
    const cy = o + row + 0.5;
    return cx > plateBox.x - 0.3 && cx < plateBox.x + plateBox.size + 0.3 && cy > plateBox.y - 0.3 && cy < plateBox.y + plateBox.size + 0.3;
  };
  // Alignment patterns are drawn whole, like the corners: some scanners look
  // for their solid ring and miss it when it is broken into dots.
  const aligns = alignmentCenters(N);
  const inAlign = (row: number, col: number) => aligns.some(([r, c]) => Math.abs(row - r) <= 2 && Math.abs(col - c) <= 2);
  const inEye = (row: number, col: number) =>
    (row < 7 && col < 7) || (row < 7 && col >= N - 7) || (row >= N - 7 && col < 7) || inAlign(row, col);
  const dark = (row: number, col: number) =>
    row >= 0 && col >= 0 && row < N && col < N && !!matrix.get(row, col) && !inEye(row, col) && !hidden(row, col);

  let body = "";
  for (let row = 0; row < N; row++) {
    if (design.moduleStyle === "square") {
      // Merge runs of dark modules into one rectangle: smaller file, no seams.
      let col = 0;
      while (col < N) {
        if (!dark(row, col)) {
          col++;
          continue;
        }
        let end = col;
        while (end + 1 < N && dark(row, end + 1)) end++;
        body += `M${o + col} ${o + row}h${end - col + 1}v1h${-(end - col + 1)}z`;
        col = end + 1;
      }
    } else {
      for (let col = 0; col < N; col++) {
        if (!dark(row, col)) continue;
        if (design.moduleStyle === "dots") body += circle(o + col + 0.5, o + row + 0.5, 0.45);
        else body += softModule(o + col, o + row, dark(row - 1, col), dark(row, col + 1), dark(row + 1, col), dark(row, col - 1));
      }
    }
  }

  let eyes = "";
  for (const [row, col] of [
    [0, 0],
    [0, N - 7],
    [N - 7, 0],
  ]) {
    const { ring, ball } = eyePaths(design.eyeStyle, o + col, o + row);
    eyes += `<path fill-rule="evenodd" d="${ring}"/><path d="${ball}"/>`;
  }
  let alignment = "";
  for (const [row, col] of aligns) {
    if (hidden(row, col)) continue;
    alignment += alignmentPath(design.eyeStyle, o + col - 2, o + row - 2);
  }

  const parts: string[] = [];
  if (framed) {
    const box = N + 2 * design.margin;
    parts.push(`<rect x="0" y="0" width="${n(layout.width)}" height="${n(layout.height)}" rx="${n(Math.min(3, box * 0.06))}" fill="${fill}"/>`);
    parts.push(
      `<rect x="${FRAME_BORDER}" y="${FRAME_BORDER}" width="${n(box)}" height="${n(box)}" rx="${n(Math.min(2, box * 0.04))}" fill="${paper}"/>`,
    );
    const band = layout.height - box - 2 * FRAME_BORDER;
    const text = design.frameText!.trim().slice(0, 40);
    const fontSize = band * 0.5;
    const room = layout.width * 0.86;
    const fit = text.length * fontSize * 0.62 > room ? ` textLength="${n(room)}" lengthAdjust="spacingAndGlyphs"` : "";
    parts.push(
      `<text x="${n(layout.width / 2)}" y="${n(box + FRAME_BORDER + band / 2 + FRAME_BORDER / 2)}" fill="${paper}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${n(fontSize)}" text-anchor="middle" dominant-baseline="central"${fit}>${escapeXml(text)}</text>`,
    );
  } else if (!design.transparent) {
    parts.push(`<rect width="${n(layout.width)}" height="${n(layout.height)}" fill="${design.bg}"/>`);
  }
  parts.push(`<path fill="${fill}"${design.moduleStyle === "square" ? ' shape-rendering="crispEdges"' : ""} d="${body}"/>`);
  if (alignment) parts.push(`<path fill="${fill}" fill-rule="evenodd" d="${alignment}"/>`);
  parts.push(`<g fill="${eyeFill}">${eyes}</g>`);
  if (design.logo && logoBox && plateBox) {
    if (design.logo.plate) {
      parts.push(`<rect x="${n(plateBox.x)}" y="${n(plateBox.y)}" width="${n(plateBox.size)}" height="${n(plateBox.size)}" rx="${n(plateBox.size * 0.14)}" fill="${paper}"/>`);
    }
    const href = escapeXml(design.logo.href);
    parts.push(
      `<image x="${n(logoBox.x)}" y="${n(logoBox.y)}" width="${n(logoBox.size)}" height="${n(logoBox.size)}" preserveAspectRatio="xMidYMid meet" href="${href}" xlink:href="${href}"/>`,
    );
  }

  const pixelHeight = Math.round((pixelWidth * layout.height) / layout.width);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${n(layout.width)} ${n(layout.height)}" width="${pixelWidth}" height="${pixelHeight}">` +
    (defs.length ? `<defs>${defs.join("")}</defs>` : "") +
    parts.join("") +
    `</svg>`
  );
}

/* ----------------------------------------------------------------- warnings */

/** Plain-language problems that make a code hard to scan. */
export function qrDesignWarnings(design: QrDesign): string[] {
  const warnings: string[] = [];
  const paper = design.transparent ? "#ffffff" : design.bg;
  const inks = [design.fg, ...(design.fg2 ? [design.fg2] : []), ...(design.eyeColor ? [design.eyeColor] : [])];
  const weakest = Math.min(...inks.map((ink) => contrastRatio(ink, paper)));
  if (weakest < 3) {
    warnings.push(`The code colour and the background are too close (contrast ${weakest.toFixed(1)}:1). Use a darker code colour or a lighter background, or phones may not read it.`);
  }
  const lum = (hex: string) => relativeLuminance(parseHexColor(hex));
  if (!design.transparent && inks.some((ink) => lum(ink) > lum(design.bg))) {
    warnings.push("The code is lighter than its background. Many scanner apps cannot read light-on-dark codes, so dark on light is safer.");
  }
  if (design.transparent) {
    warnings.push("With a transparent background, place the code on a light surface so it stays readable.");
  }
  if (design.margin < 2) {
    warnings.push("A very thin border can make the code hard to read when it is printed close to other things. Keep at least 2.");
  }
  return warnings;
}

export interface QrTemplate {
  id: string;
  label: string;
  design: Pick<QrDesign, "moduleStyle" | "eyeStyle" | "fg" | "fg2" | "bg" | "eyeColor">;
}

/** One-click looks. All keep a dark code on a light background so they scan. */
export const QR_TEMPLATES: QrTemplate[] = [
  { id: "classic", label: "Classic", design: { moduleStyle: "square", eyeStyle: "square", fg: "#000000", fg2: null, bg: "#ffffff", eyeColor: null } },
  { id: "soft-blue", label: "Soft blue", design: { moduleStyle: "rounded", eyeStyle: "rounded", fg: "#1d4ed8", fg2: null, bg: "#ffffff", eyeColor: null } },
  { id: "dots", label: "Purple dots", design: { moduleStyle: "dots", eyeStyle: "circle", fg: "#4c1d95", fg2: null, bg: "#ffffff", eyeColor: "#7c3aed" } },
  { id: "sunset", label: "Sunset", design: { moduleStyle: "rounded", eyeStyle: "rounded", fg: "#be123c", fg2: "#c2410c", bg: "#fff7ed", eyeColor: null } },
  { id: "ocean", label: "Ocean", design: { moduleStyle: "dots", eyeStyle: "rounded", fg: "#0e7490", fg2: "#1e3a8a", bg: "#ffffff", eyeColor: "#0f172a" } },
  { id: "forest", label: "Forest", design: { moduleStyle: "square", eyeStyle: "circle", fg: "#14532d", fg2: null, bg: "#f0fdf4", eyeColor: "#15803d" } },
];
