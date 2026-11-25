"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { Icon } from "@/components/Icons";
import type { IconName } from "@/lib/tools/iconNames";
import { buildVCard, buildWifiString, type QrErrorCorrection } from "@/lib/tools/qr.logic";
import {
  buildEmailQr,
  buildMapsQr,
  buildQrSvg,
  buildSmsQr,
  buildTelQr,
  buildWhatsAppQr,
  normalizeUrl,
  qrDesignWarnings,
  QR_TEMPLATES,
  type EyeStyle,
  type ModuleStyle,
  type QrDesign,
} from "@/lib/tools/qrDesign";
import { ColorField, SegmentedControl, SliderField } from "../shared/Workbench";

type Kind = "url" | "text" | "wifi" | "vcard" | "whatsapp" | "email" | "sms" | "phone" | "location";

const KINDS: { id: Kind; label: string; icon: IconName; frame: string }[] = [
  { id: "url", label: "Website", icon: "link", frame: "SCAN ME" },
  { id: "whatsapp", label: "WhatsApp", icon: "message", frame: "CHAT ON WHATSAPP" },
  { id: "wifi", label: "Wi-Fi", icon: "wifi", frame: "SCAN TO JOIN WI-FI" },
  { id: "vcard", label: "Contact card", icon: "user", frame: "SAVE MY CONTACT" },
  { id: "text", label: "Text", icon: "type", frame: "SCAN ME" },
  { id: "email", label: "Email", icon: "mail", frame: "EMAIL US" },
  { id: "sms", label: "SMS", icon: "message", frame: "TEXT US" },
  { id: "phone", label: "Phone call", icon: "phone", frame: "CALL US" },
  { id: "location", label: "Location", icon: "mapPin", frame: "FIND US" },
];

const EC_HINTS: Record<QrErrorCorrection, string> = {
  L: "Low: 7% can be damaged. Smallest code.",
  M: "Medium: 15% can be damaged. Good for screens.",
  Q: "Quartile: 25% can be damaged. Good for print.",
  H: "High: 30% can be damaged. Needed with a logo.",
};

const PNG_SIZES = [512, 1024, 2048];

/** Shrinks an uploaded logo to at most 600 px so the SVG stays small. */
async function logoToDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Draws the SVG onto a canvas `width` pixels wide. */
async function rasterize(svg: string, width: number, height: number, background?: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = svgDataUrl(svg);
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not draw the image.");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Field({ id, label, children, hint }: { id: string; label: string; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[0.82rem] font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && <p className="text-[0.74rem] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

export function QrGenerator() {
  const [kind, setKind] = useState<Kind>("url");
  // Content fields
  const [url, setUrl] = useState("https://example.com");
  const [text, setText] = useState("");
  const [ssid, setSsid] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [encryption, setEncryption] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [org, setOrg] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [waNumber, setWaNumber] = useState("");
  const [waMessage, setWaMessage] = useState("");
  const [mailTo, setMailTo] = useState("");
  const [mailSubject, setMailSubject] = useState("");
  const [mailBody, setMailBody] = useState("");
  const [smsNumber, setSmsNumber] = useState("");
  const [smsMessage, setSmsMessage] = useState("");
  const [callNumber, setCallNumber] = useState("");
  const [place, setPlace] = useState("");
  // Design
  const [moduleStyle, setModuleStyle] = useState<ModuleStyle>("square");
  const [eyeStyle, setEyeStyle] = useState<EyeStyle>("square");
  const [fg, setFg] = useState("#000000");
  const [useGradient, setUseGradient] = useState(false);
  const [fg2, setFg2] = useState("#1d4ed8");
  const [useEyeColor, setUseEyeColor] = useState(false);
  const [eyeColor, setEyeColor] = useState("#1d4ed8");
  const [bg, setBg] = useState("#ffffff");
  const [transparent, setTransparent] = useState(false);
  const [logo, setLogo] = useState<{ href: string; name: string } | null>(null);
  const [logoScale, setLogoScale] = useState(22);
  const [logoPlate, setLogoPlate] = useState(true);
  const [framed, setFramed] = useState(false);
  const [frameText, setFrameText] = useState("SCAN ME");
  const [margin, setMargin] = useState(3);
  const [ecChoice, setEcChoice] = useState<QrErrorCorrection>("M");
  const [pngSize, setPngSize] = useState(1024);
  const [scan, setScan] = useState<"checking" | "ok" | "fail" | "idle">("idle");
  const [status, setStatus] = useState("");
  const logoInput = useRef<HTMLInputElement>(null);

  const ecLevel: QrErrorCorrection = logo ? "H" : ecChoice;
  const kindInfo = KINDS.find((k) => k.id === kind) ?? KINDS[0];

  const content = useMemo((): { payload: string; error: string | null } => {
    try {
      switch (kind) {
        case "url":
          return { payload: normalizeUrl(url), error: null };
        case "text":
          if (!text.trim()) throw new Error("Type the text the code should show.");
          return { payload: text, error: null };
        case "wifi":
          return { payload: buildWifiString({ ssid, password: wifiPassword, encryption }), error: null };
        case "vcard":
          return {
            payload: buildVCard({ firstName, lastName, org, phone, email, url: website.trim() ? normalizeUrl(website) : "" }),
            error: null,
          };
        case "whatsapp":
          return { payload: buildWhatsAppQr(waNumber, waMessage), error: null };
        case "email":
          return { payload: buildEmailQr(mailTo, mailSubject, mailBody), error: null };
        case "sms":
          return { payload: buildSmsQr(smsNumber, smsMessage), error: null };
        case "phone":
          return { payload: buildTelQr(callNumber), error: null };
        case "location":
          return { payload: buildMapsQr(place), error: null };
      }
    } catch (e) {
      return { payload: "", error: (e as Error).message };
    }
  }, [kind, url, text, ssid, wifiPassword, encryption, firstName, lastName, org, phone, email, website, waNumber, waMessage, mailTo, mailSubject, mailBody, smsNumber, smsMessage, callNumber, place]);

  const design: QrDesign = useMemo(
    () => ({
      moduleStyle,
      eyeStyle,
      fg,
      fg2: useGradient ? fg2 : null,
      bg,
      transparent,
      eyeColor: useEyeColor ? eyeColor : null,
      margin,
      logo: logo ? { href: logo.href, scale: logoScale / 100, plate: logoPlate } : null,
      frameText: framed ? frameText : null,
    }),
    [moduleStyle, eyeStyle, fg, useGradient, fg2, bg, transparent, useEyeColor, eyeColor, margin, logo, logoScale, logoPlate, framed, frameText],
  );

  const code = useMemo((): { svg: string; version: number; modules: number; ratio: number } | { error: string } | null => {
    if (!content.payload) return null;
    try {
      const qr = QRCode.create(content.payload, { errorCorrectionLevel: ecLevel });
      const svg = buildQrSvg(qr.modules, design, 512);
      const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
      return { svg, version: qr.version, modules: qr.modules.size, ratio: m ? Number(m[2]) / Number(m[1]) : 1 };
    } catch {
      return {
        error: `That is too much for one QR code at error correction ${ecLevel}. Shorten the content${ecLevel !== "L" ? " or lower the error correction" : ""}.`,
      };
    }
  }, [content.payload, ecLevel, design]);

  const svg = code && "svg" in code ? code.svg : null;
  const warnings = useMemo(() => qrDesignWarnings(design), [design]);

  // Read the finished code back with a QR decoder, the way a phone would.
  useEffect(() => {
    if (!svg) {
      setScan("idle");
      return;
    }
    let cancelled = false;
    setScan("checking");
    const timer = window.setTimeout(async () => {
      try {
        const [{ default: jsQR }, canvas] = await Promise.all([
          import("jsqr"),
          rasterize(svg, 600, Math.round(600 * (code && "ratio" in code ? code.ratio : 1)), "#ffffff"),
        ]);
        const ctx = canvas.getContext("2d");
        if (!ctx || cancelled) return;
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(data.data, data.width, data.height, { inversionAttempts: "attemptBoth" });
        const expected = new TextEncoder().encode(content.payload);
        const same =
          !!found &&
          (found.data === content.payload ||
            (found.binaryData.length === expected.length && found.binaryData.every((b, i) => b === expected[i])));
        if (!cancelled) setScan(same ? "ok" : "fail");
      } catch {
        if (!cancelled) setScan("fail");
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svg]);

  function pickKind(next: Kind) {
    const oldFrame = KINDS.find((k) => k.id === kind)?.frame;
    setKind(next);
    // Keep a custom label; swap a suggested one for the new type's suggestion.
    if (frameText === oldFrame) setFrameText(KINDS.find((k) => k.id === next)?.frame ?? "SCAN ME");
    setStatus("");
  }

  function applyTemplate(id: string) {
    const t = QR_TEMPLATES.find((x) => x.id === id);
    if (!t) return;
    setModuleStyle(t.design.moduleStyle);
    setEyeStyle(t.design.eyeStyle);
    setFg(t.design.fg);
    setUseGradient(!!t.design.fg2);
    if (t.design.fg2) setFg2(t.design.fg2);
    setUseEyeColor(!!t.design.eyeColor);
    if (t.design.eyeColor) setEyeColor(t.design.eyeColor);
    setBg(t.design.bg);
    setTransparent(false);
  }

  async function onLogo(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("Choose an image file (PNG, JPG, SVG or WebP) for the logo.");
      return;
    }
    try {
      setLogo({ href: await logoToDataUrl(file), name: file.name });
      setStatus("Logo added. Error correction is set to High so the code still scans.");
    } catch {
      setStatus("That image could not be opened. Try a PNG or JPG.");
    }
  }

  const baseName = `qr-${kind}`;

  async function downloadPng() {
    if (!svg || !code || !("ratio" in code)) return;
    const canvas = await rasterize(svg, pngSize, Math.round(pngSize * code.ratio));
    canvas.toBlob((blob) => blob && downloadBlob(blob, `${baseName}.png`), "image/png");
    setStatus(`PNG saved, ${pngSize} px wide.`);
  }

  function downloadSvg() {
    if (!svg) return;
    downloadBlob(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`], { type: "image/svg+xml" }), `${baseName}.svg`);
    setStatus("SVG saved. It stays sharp at any print size.");
  }

  async function copyPng() {
    if (!svg || !code || !("ratio" in code)) return;
    try {
      const canvas = await rasterize(svg, 1024, Math.round(1024 * code.ratio));
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setStatus("Copied. Paste it into a document, chat or design app.");
    } catch {
      setStatus("Your browser did not allow copying images. Use Download PNG instead.");
    }
  }

  function clearContent() {
    setUrl("");
    setText("");
    setSsid("");
    setWifiPassword("");
    setFirstName("");
    setLastName("");
    setOrg("");
    setPhone("");
    setEmail("");
    setWebsite("");
    setWaNumber("");
    setWaMessage("");
    setMailTo("");
    setMailSubject("");
    setMailBody("");
    setSmsNumber("");
    setSmsMessage("");
    setCallNumber("");
    setPlace("");
    setStatus("");
  }

  const input = "input h-10 py-1.5";

  return (
    <div className="wb">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)]">
        {/* 1. Content */}
        <section className="wbPane min-w-0 lg:col-start-1 lg:row-start-1" aria-labelledby="qr-step-1">
          <div className="wbPaneHead">
            <span className="wbPaneTitle" id="qr-step-1">
              <Icon name="qr" size={14} /> 1. What should the code open?
            </span>
            <button type="button" className="wbBtn" onClick={clearContent}>
              <Icon name="eraser" size={14} /> Clear
            </button>
          </div>
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-9" role="radiogroup" aria-label="QR code type">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={kind === k.id}
                  onClick={() => pickKind(k.id)}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center text-[0.74rem] font-semibold leading-tight transition ${
                    kind === k.id
                      ? "border-action bg-action/10 text-action-hover ring-1 ring-action/30"
                      : "border-line-strong bg-white text-ink hover:border-action hover:text-action"
                  }`}
                >
                  <Icon name={k.icon} size={18} />
                  {k.label}
                </button>
              ))}
            </div>

            {kind === "url" && (
              <Field id="qr-url" label="Web address" hint="Paste any link: a website, menu, Google review page, YouTube video or form. https:// is added if you leave it out.">
                <input id="qr-url" className={input} type="url" inputMode="url" autoCapitalize="off" spellCheck={false} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="example.com/menu" />
              </Field>
            )}

            {kind === "text" && (
              <Field id="qr-text" label="Text" hint="Phones show this text when the code is scanned. Any language works, including Urdu and Arabic.">
                <textarea id="qr-text" className="textarea" dir="auto" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message, a code or a note" />
              </Field>
            )}

            {kind === "wifi" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="qr-ssid" label="Network name (SSID)">
                  <input id="qr-ssid" className={input} type="text" autoCapitalize="off" spellCheck={false} value={ssid} onChange={(e) => setSsid(e.target.value)} placeholder="e.g. HomeWifi" />
                </Field>
                <Field id="qr-encryption" label="Security">
                  <select id="qr-encryption" className="select h-10 py-1.5" value={encryption} onChange={(e) => setEncryption(e.target.value as "WPA" | "WEP" | "nopass")}>
                    <option value="WPA">WPA / WPA2 / WPA3 (most routers)</option>
                    <option value="WEP">WEP (old routers)</option>
                    <option value="nopass">Open (no password)</option>
                  </select>
                </Field>
                {encryption !== "nopass" && (
                  <Field id="qr-wifi-pass" label="Wi-Fi password">
                    <input id="qr-wifi-pass" className={input} type="text" autoCapitalize="off" autoComplete="off" spellCheck={false} value={wifiPassword} onChange={(e) => setWifiPassword(e.target.value)} />
                  </Field>
                )}
                <p className="text-[0.74rem] leading-snug text-muted sm:col-span-2">
                  Guests point their camera at the code and join without typing the password. Anyone who scans it can read
                  the password, so put it where only your guests can see it.
                </p>
              </div>
            )}

            {kind === "vcard" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="qr-first" label="First name">
                  <input id="qr-first" className={input} type="text" autoCapitalize="words" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                </Field>
                <Field id="qr-last" label="Last name">
                  <input id="qr-last" className={input} type="text" autoCapitalize="words" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                </Field>
                <Field id="qr-phone" label="Phone">
                  <input id="qr-phone" className={input} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+92 300 1234567" />
                </Field>
                <Field id="qr-email" label="Email">
                  <input id="qr-email" className={input} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
                </Field>
                <Field id="qr-org" label="Company (optional)">
                  <input id="qr-org" className={input} type="text" value={org} onChange={(e) => setOrg(e.target.value)} />
                </Field>
                <Field id="qr-site" label="Website (optional)">
                  <input id="qr-site" className={input} type="url" inputMode="url" autoCapitalize="off" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="example.com" />
                </Field>
                <p className="text-[0.74rem] leading-snug text-muted sm:col-span-2">
                  Scanning offers to save you as a contact, with every field filled in. Handy on business cards and shop counters.
                </p>
              </div>
            )}

            {kind === "whatsapp" && (
              <div className="grid gap-3">
                <Field id="qr-wa" label="WhatsApp number with country code" hint="For Pakistan, 03001234567 becomes 923001234567.">
                  <input id="qr-wa" className={input} type="tel" inputMode="tel" value={waNumber} onChange={(e) => setWaNumber(e.target.value)} placeholder="923001234567" />
                </Field>
                <Field id="qr-wa-msg" label="Message ready to send (optional)">
                  <textarea id="qr-wa-msg" className="textarea" dir="auto" rows={3} value={waMessage} onChange={(e) => setWaMessage(e.target.value)} placeholder="Hi, I saw your ad and would like to order..." />
                </Field>
              </div>
            )}

            {kind === "email" && (
              <div className="grid gap-3">
                <Field id="qr-mail" label="Send to">
                  <input id="qr-mail" className={input} type="email" value={mailTo} onChange={(e) => setMailTo(e.target.value)} placeholder="hello@example.com" />
                </Field>
                <Field id="qr-mail-sub" label="Subject (optional)">
                  <input id="qr-mail-sub" className={input} type="text" value={mailSubject} onChange={(e) => setMailSubject(e.target.value)} />
                </Field>
                <Field id="qr-mail-body" label="Message (optional)">
                  <textarea id="qr-mail-body" className="textarea" dir="auto" rows={3} value={mailBody} onChange={(e) => setMailBody(e.target.value)} />
                </Field>
              </div>
            )}

            {kind === "sms" && (
              <div className="grid gap-3">
                <Field id="qr-sms" label="Phone number">
                  <input id="qr-sms" className={input} type="tel" inputMode="tel" value={smsNumber} onChange={(e) => setSmsNumber(e.target.value)} placeholder="+92 300 1234567" />
                </Field>
                <Field id="qr-sms-msg" label="Message (optional)">
                  <textarea id="qr-sms-msg" className="textarea" dir="auto" rows={3} value={smsMessage} onChange={(e) => setSmsMessage(e.target.value)} />
                </Field>
              </div>
            )}

            {kind === "phone" && (
              <Field id="qr-call" label="Phone number" hint="Scanning opens the dialler with this number, ready to call.">
                <input id="qr-call" className={input} type="tel" inputMode="tel" value={callNumber} onChange={(e) => setCallNumber(e.target.value)} placeholder="+92 300 1234567" />
              </Field>
            )}

            {kind === "location" && (
              <Field id="qr-place" label="Address, place name or coordinates" hint="Opens Google Maps on the phone. Coordinates look like 24.8607, 67.0011.">
                <input id="qr-place" className={input} type="text" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Badshahi Mosque, Lahore" />
              </Field>
            )}
          </div>
        </section>

        {/* Preview: second on phones, a sticky column on wide screens */}
        <section className="wbPane min-w-0 self-start lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-labelledby="qr-preview-title">
          <div className="wbPaneHead">
            <span className="wbPaneTitle" id="qr-preview-title">
              <Icon name="image" size={14} /> Your QR code
            </span>
            <span className="wbHint">updates as you type</span>
          </div>
          <div className="wbPaneBody flex flex-col items-center gap-3 p-4">
            <div
              className="flex aspect-square w-full max-w-[18rem] items-center justify-center rounded-xl border border-line p-3"
              style={{ background: transparent ? "repeating-conic-gradient(#e5e7eb 0% 25%, #ffffff 0% 50%) 50% / 16px 16px" : "var(--color-canvas)" }}
            >
              {svg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={svgDataUrl(svg)} alt={`QR code that opens: ${content.payload.slice(0, 80)}`} className="max-h-full max-w-full" />
              ) : (
                <div className="wbEmpty text-center">
                  <Icon name="qr" size={22} />
                  <span>{content.error ?? (code && "error" in code ? code.error : "Fill in the details to see your code.")}</span>
                </div>
              )}
            </div>

            {svg && (
              <p
                role="status"
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.78rem] font-semibold ${
                  scan === "ok" ? "bg-success/10 text-success" : scan === "fail" ? "bg-danger/10 text-danger" : "bg-canvas text-muted"
                }`}
              >
                {scan === "ok" && <><Icon name="check" size={14} /> Tested: scans correctly</>}
                {scan === "fail" && <>Could not read this code. Raise the contrast, make the logo smaller or pick High error correction.</>}
                {scan === "checking" && <>Checking that it scans…</>}
              </p>
            )}
            {svg && code && "version" in code && (
              <p className="text-center text-[0.72rem] text-muted">
                {code.modules}×{code.modules} squares (version {code.version}), error correction {ecLevel},{" "}
                {content.payload.length.toLocaleString()} characters inside
              </p>
            )}

            <div className="flex w-full flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.78rem] font-semibold text-ink">PNG size (px)</span>
                <div className="chipRow" role="group" aria-label="PNG size">
                  {PNG_SIZES.map((s) => (
                    <button key={s} type="button" className={`chip${pngSize === s ? " chipActive" : ""}`} aria-pressed={pngSize === s} onClick={() => setPngSize(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="wbBtn wbBtnPrimary justify-center" disabled={!svg} onClick={() => void downloadPng()}>
                  <Icon name="download" size={15} /> PNG
                </button>
                <button type="button" className="wbBtn wbBtnPrimary justify-center" disabled={!svg} onClick={downloadSvg}>
                  <Icon name="download" size={15} /> SVG (print)
                </button>
              </div>
              <button type="button" className="wbBtn justify-center" disabled={!svg} onClick={() => void copyPng()}>
                <Icon name="copy" size={14} /> Copy image
              </button>
              {status && (
                <p className="text-center text-[0.76rem] text-muted" role="status">
                  {status}
                </p>
              )}
            </div>
            {warnings.length > 0 && svg && (
              <ul className="w-full list-disc space-y-1 rounded-lg border border-warning/40 bg-warning/10 py-2 pr-3 pl-6 text-[0.76rem] text-ink">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 2. Design */}
        <section className="wbPane min-w-0 lg:col-start-1 lg:row-start-2" aria-labelledby="qr-step-2">
          <div className="wbPaneHead">
            <span className="wbPaneTitle" id="qr-step-2">
              <Icon name="palette" size={14} /> 2. Make it yours
            </span>
            <span className="wbHint">optional</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-5 p-3">
            <div className="flex flex-col gap-2">
              <span className="text-[0.82rem] font-semibold text-ink">Quick styles</span>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {QR_TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applyTemplate(t.id)}
                    className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border border-line-strong bg-white px-1 py-2 text-[0.74rem] font-semibold text-ink transition hover:border-action"
                  >
                    <span
                      aria-hidden="true"
                      className="size-6 rounded-md border border-line"
                      style={{
                        background: t.design.fg2 ? `linear-gradient(135deg, ${t.design.fg}, ${t.design.fg2})` : t.design.fg,
                        borderRadius: t.design.moduleStyle === "dots" ? "9999px" : t.design.moduleStyle === "rounded" ? "0.5rem" : "0.15rem",
                      }}
                    />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-[0.82rem] font-semibold text-ink">Pattern</span>
                <SegmentedControl<ModuleStyle>
                  ariaLabel="Pattern shape"
                  value={moduleStyle}
                  onChange={setModuleStyle}
                  options={[
                    { value: "square", label: "Square" },
                    { value: "rounded", label: "Rounded" },
                    { value: "dots", label: "Dots" },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[0.82rem] font-semibold text-ink">Corners</span>
                <SegmentedControl<EyeStyle>
                  ariaLabel="Corner shape"
                  value={eyeStyle}
                  onChange={setEyeStyle}
                  options={[
                    { value: "square", label: "Square" },
                    { value: "rounded", label: "Rounded" },
                    { value: "circle", label: "Circle" },
                  ]}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <ColorField id="qr-fg" label="Code colour" value={fg} onChange={setFg} />
                <label className="flex items-center gap-2 text-[0.8rem] text-ink">
                  <input type="checkbox" checked={useGradient} onChange={(e) => setUseGradient(e.target.checked)} /> Blend into a second colour
                </label>
                {useGradient && <ColorField id="qr-fg2" label="Second colour" value={fg2} onChange={setFg2} />}
                <label className="flex items-center gap-2 text-[0.8rem] text-ink">
                  <input type="checkbox" checked={useEyeColor} onChange={(e) => setUseEyeColor(e.target.checked)} /> Different colour for the corners
                </label>
                {useEyeColor && <ColorField id="qr-eye" label="Corner colour" value={eyeColor} onChange={setEyeColor} />}
              </div>
              <div className="flex flex-col gap-2">
                <ColorField id="qr-bg" label="Background" value={bg} onChange={setBg} disabled={transparent} />
                <label className="flex items-center gap-2 text-[0.8rem] text-ink">
                  <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} /> Transparent background (PNG and SVG)
                </label>
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-line bg-canvas p-3">
              <span className="text-[0.82rem] font-semibold text-ink">Logo in the middle</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={logoInput}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  aria-label="Choose a logo image"
                  onChange={(e) => {
                    void onLogo(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button type="button" className="wbBtn" onClick={() => logoInput.current?.click()}>
                  <Icon name="upload" size={14} /> {logo ? "Change logo" : "Add your logo"}
                </button>
                {logo && (
                  <>
                    <span className="max-w-[12rem] truncate text-[0.76rem] text-muted">{logo.name}</span>
                    <button type="button" className="wbBtn wbBtnDanger" onClick={() => setLogo(null)}>
                      Remove
                    </button>
                  </>
                )}
              </div>
              {logo && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <SliderField id="qr-logo-size" label="Logo size" value={logoScale} min={10} max={30} onChange={setLogoScale} format={(v) => `${v}%`} />
                  <label className="flex items-center gap-2 self-end text-[0.8rem] text-ink">
                    <input type="checkbox" checked={logoPlate} onChange={(e) => setLogoPlate(e.target.checked)} /> Plain background behind the logo
                  </label>
                </div>
              )}
              <p className="text-[0.74rem] leading-snug text-muted">
                PNG with a transparent background looks best. Your logo stays on this device and is built into the image here.
              </p>
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-line bg-canvas p-3">
              <label className="flex items-center gap-2 text-[0.82rem] font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={framed}
                  onChange={(e) => {
                    setFramed(e.target.checked);
                    if (e.target.checked && !frameText.trim()) setFrameText(kindInfo.frame);
                  }}
                />
                Add a frame with a label
              </label>
              {framed && (
                <Field id="qr-frame" label="Label text" hint="People scan more when they know what they will get, like 'SCAN FOR MENU'.">
                  <input id="qr-frame" className={input} type="text" maxLength={40} value={frameText} onChange={(e) => setFrameText(e.target.value)} />
                </Field>
              )}
            </div>

            <details className="rounded-xl border border-line p-3">
              <summary className="cursor-pointer text-[0.82rem] font-semibold text-ink">Advanced: error correction and border</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field id="qr-ec" label="Error correction" hint={logo ? "Locked to High while a logo covers part of the code." : EC_HINTS[ecChoice]}>
                  <select id="qr-ec" className="select h-10 py-1.5" value={ecLevel} disabled={!!logo} onChange={(e) => setEcChoice(e.target.value as QrErrorCorrection)}>
                    {(["L", "M", "Q", "H"] as const).map((l) => (
                      <option key={l} value={l}>
                        {EC_HINTS[l].split(":")[0]} ({l})
                      </option>
                    ))}
                  </select>
                </Field>
                <SliderField id="qr-margin" label="Border (quiet zone)" value={margin} min={0} max={8} onChange={setMargin} format={(v) => `${v} squares`} />
              </div>
            </details>
          </div>
        </section>
      </div>

      <p className="wbHint">
        Your QR code is drawn in this browser tab and never sent anywhere, so it works offline too. Codes made here are
        static: they hold the link or text itself, never expire and have no scan limits. Test it with your own phone
        before you print hundreds of copies.
      </p>
    </div>
  );
}
