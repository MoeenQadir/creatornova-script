/**
 * QR payload builders — vCard and Wi-Fi strings — plus validation of the
 * render options (size, margin, colours, error-correction level).
 * The actual matrix rendering is done by the `qrcode` package in the
 * component; this module only builds and validates the inputs.
 */

export interface VCardDetails {
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  org?: string;
  url?: string;
}

function escapeVCard(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

/** Build a vCard 3.0 string. Needs at least a name, phone or email. */
export function buildVCard(details: VCardDetails): string {
  const first = (details.firstName ?? "").trim();
  const last = (details.lastName ?? "").trim();
  const phone = (details.phone ?? "").trim();
  const email = (details.email ?? "").trim();
  const org = (details.org ?? "").trim();
  const url = (details.url ?? "").trim();
  if (first === "" && last === "" && phone === "" && email === "") {
    throw new Error("Enter at least a name, a phone number or an email for the vCard.");
  }
  if (email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("That email address does not look valid.");
  }
  const lines = ["BEGIN:VCARD", "VERSION:3.0"];
  lines.push(`N:${escapeVCard(last)};${escapeVCard(first)};;;`);
  const fullName = [first, last].filter(Boolean).join(" ");
  if (fullName !== "") lines.push(`FN:${escapeVCard(fullName)}`);
  if (org !== "") lines.push(`ORG:${escapeVCard(org)}`);
  if (phone !== "") lines.push(`TEL;TYPE=CELL:${escapeVCard(phone)}`);
  if (email !== "") lines.push(`EMAIL:${escapeVCard(email)}`);
  if (url !== "") lines.push(`URL:${escapeVCard(url)}`);
  lines.push("END:VCARD");
  return lines.join("\n");
}

export type WifiEncryption = "WPA" | "WEP" | "nopass";

export interface WifiDetails {
  ssid: string;
  password?: string;
  encryption: WifiEncryption;
}

function escapeWifi(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/"/g, '\\"').replace(/:/g, "\\:");
}

/** Build a WIFI: URI string (WPA/WEP/nopass) for QR scanners. */
export function buildWifiString(details: WifiDetails): string {
  const ssid = details.ssid.trim();
  if (ssid === "") {
    throw new Error("Enter the Wi-Fi network name (SSID).");
  }
  const password = (details.password ?? "").trim();
  if (details.encryption !== "nopass" && password === "") {
    throw new Error("Enter the Wi-Fi password, or choose 'No password' for an open network.");
  }
  const parts = [`WIFI:T:${details.encryption}`, `S:${escapeWifi(ssid)}`];
  if (details.encryption !== "nopass") parts.push(`P:${escapeWifi(password)}`);
  return `${parts.join(";")};;`;
}

export type QrErrorCorrection = "L" | "M" | "Q" | "H";

export interface QrRenderOptions {
  size: number;
  margin: number;
  dark: string;
  light: string;
  errorCorrectionLevel: QrErrorCorrection;
}

export function validateQrOptions(options: QrRenderOptions): void {
  if (!Number.isInteger(options.size) || options.size < 128 || options.size > 2048) {
    throw new Error("QR size must be between 128 and 2048 pixels.");
  }
  if (!Number.isInteger(options.margin) || options.margin < 0 || options.margin > 10) {
    throw new Error("QR margin must be between 0 and 10 modules.");
  }
  for (const [label, value] of [
    ["Dark colour", options.dark],
    ["Light colour", options.light],
  ] as const) {
    if (!/^#[0-9a-fA-F]{6}$/.test(value.trim())) {
      throw new Error(`${label} must be a 6-digit hex colour like #000000.`);
    }
  }
  if (!["L", "M", "Q", "H"].includes(options.errorCorrectionLevel)) {
    throw new Error("Error correction level must be L, M, Q or H.");
  }
  if (options.dark.toLowerCase() === options.light.toLowerCase()) {
    throw new Error("Dark and light colours must be different, or the code will not scan.");
  }
}
