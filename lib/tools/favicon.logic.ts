/**
 * Favicon packaging — ICO container writer, web manifest and the HTML
 * snippet. Pure byte assembly; PNG encoding happens on a canvas in the
 * component. No server involved.
 */

export interface IcoImage {
  size: number;
  png: Uint8Array;
}

/**
 * Builds a classic .ico container with PNG payloads (supported by Windows
 * Vista and every browser that still asks for /favicon.ico).
 */
export function buildIco(images: IcoImage[]): Uint8Array {
  const list = images.filter((i) => i.size >= 1 && i.size <= 256).sort((a, b) => a.size - b.size);
  if (list.length === 0) throw new Error("An ICO needs at least one image.");
  const header = 6 + list.length * 16;
  const total = header + list.reduce((n, i) => n + i.png.byteLength, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);

  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, list.length, true);

  let offset = header;
  list.forEach((img, i) => {
    const p = 6 + i * 16;
    out[p] = img.size >= 256 ? 0 : img.size; // 0 means 256
    out[p + 1] = img.size >= 256 ? 0 : img.size;
    out[p + 2] = 0; // palette colours
    out[p + 3] = 0; // reserved
    view.setUint16(p + 4, 1, true); // colour planes
    view.setUint16(p + 6, 32, true); // bits per pixel
    view.setUint32(p + 8, img.png.byteLength, true);
    view.setUint32(p + 12, offset, true);
    out.set(img.png, offset);
    offset += img.png.byteLength;
  });
  return out;
}

export interface ManifestOptions {
  name: string;
  shortName: string;
  themeColor: string;
  background: string;
  maskable: boolean;
}

export function buildManifest(opts: ManifestOptions): string {
  return JSON.stringify(
    {
      name: opts.name,
      short_name: opts.shortName,
      start_url: "/",
      display: "standalone",
      background_color: opts.background,
      theme_color: opts.themeColor,
      icons: [
        { src: "/favicon-192.png", sizes: "192x192", type: "image/png", purpose: opts.maskable ? "any maskable" : "any" },
        { src: "/favicon-512.png", sizes: "512x512", type: "image/png", purpose: opts.maskable ? "any maskable" : "any" },
      ],
    },
    null,
    2,
  );
}

/** The tags to paste into <head>; file names match the ZIP contents. */
export function buildHeadSnippet(): string {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="any" />',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />',
    '<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180.png" />',
    '<link rel="manifest" href="/site.webmanifest" />',
  ].join("\n");
}

/** Filename used inside the downloadable ZIP for each generated size. */
export function iconFileName(size: number): string {
  return `favicon-${size}.png`;
}
