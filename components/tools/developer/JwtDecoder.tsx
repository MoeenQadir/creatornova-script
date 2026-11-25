"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { decodeJwt, jwtKeyKind, verifyJwt, type VerifyResult } from "@/lib/tools/jwt.logic";
import { CopyButton, DualPane, StatCard } from "../shared/Workbench";

const SAMPLE_ACTIVE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjo0MTAyNDQ0ODAwLCJzY29wZSI6InJlYWQ6dG9vbHMgd3JpdGU6cHJvZmlsZSJ9.XjeYh0QJITj8CdwL7rNtmsEOJsuY-7mAO1wANfA087s";
const SAMPLE_EXPIRED =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZW1vLXVzZXIiLCJuYW1lIjoiRXhwaXJlZCBUb2tlbiIsImlhdCI6MTYwMDAwMDAwMCwiZXhwIjoxNjAwMDAzNjAwfQ.HgseHRA9Rt2kfCSwG_3TziTC7VK4jNj75xEZJigJ3u4";
const SAMPLE_FUTURE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzY2hlZHVsZWQtam9iIiwibmFtZSI6Ik5vdCBZZXQgVmFsaWQiLCJpYXQiOjQxMDI0NDQ4MDAsIm5iZiI6NDEwMjQ0NDgwMCwiZXhwIjo0MTAyNDQ0ODAwfQ.NSdPd0b9qhnNiJGRCy0mf86_aTsdNnf96B5CH6DLlGI";
/** The examples above are signed with this HS256 secret, so the checker can be tried. */
const SAMPLE_SECRET = "demo-secret-key";

const CLAIM_MEANINGS: Record<string, string> = {
  iss: "Issuer, who created the token",
  sub: "Subject, who the token is about",
  aud: "Audience, who should accept it",
  exp: "Expiry, rejected after this instant",
  nbf: "Not before, rejected before this instant",
  iat: "Issued at, when the token was created",
  jti: "Token ID: unique identifier for this token",
  scope: "Granted scopes",
  scp: "Granted scopes",
  azp: "Authorised party. The client that requested it",
  nonce: "Replay-protection nonce",
  auth_time: "When the user actually authenticated",
  sid: "Session ID",
  email: "User email",
  name: "User name",
  role: "User role",
  roles: "User roles",
  typ: "Token type",
  kid: "Key ID, which key signed it",
};

const TIME_CLAIMS = new Set(["exp", "nbf", "iat", "auth_time"]);

type ExpiryStatus = "expired" | "valid" | "not-yet-valid" | "no-expiry";

function toIso(seconds: number): string | null {
  const date = new Date(seconds * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().replace(".000Z", "Z");
}

function relativeTo(seconds: number, nowMs: number): string {
  if (!Number.isFinite(seconds)) return "unknown";
  const diff = seconds * 1000 - nowMs;
  const abs = Math.abs(diff);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (abs > 100 * 365 * day) return diff >= 0 ? "in over 100 years" : "over 100 years ago";
  const units: [number, string][] = [
    [365 * day, "year"],
    [30 * day, "month"],
    [day, "day"],
    [hour, "hour"],
    [minute, "minute"],
  ];
  let text = `${Math.round(abs / 1000)} second${Math.round(abs / 1000) === 1 ? "" : "s"}`;
  for (const [ms, name] of units) {
    if (abs >= ms) {
      const n = Math.floor(abs / ms);
      text = `${n} ${name}${n === 1 ? "" : "s"}`;
      break;
    }
  }
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

function claimValue(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value) ?? String(value);
}

function statusText(status: ExpiryStatus): string {
  switch (status) {
    case "expired":
      return "Expired";
    case "valid":
      return "Valid";
    case "not-yet-valid":
      return "Not yet valid";
    case "no-expiry":
      return "No expiry claim";
  }
}

function statusChipClass(status: ExpiryStatus): string {
  if (status === "expired") return "wbChip wbChipBad";
  if (status === "valid") return "wbChip wbChipOk";
  return "wbChip wbChipWarn";
}

export function JwtDecoder() {
  const [token, setToken] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const [verifyKey, setVerifyKey] = useState("");
  const [keyIsBase64, setKeyIsBase64] = useState(false);
  const [verdict, setVerdict] = useState<VerifyResult | null>(null);

  function loadSample(sample: string) {
    setToken(sample);
    setVerifyKey(SAMPLE_SECRET);
    setKeyIsBase64(false);
  }

  // The clock is read after mount only, so server and client render the same
  // markup first. It then refreshes so the expiry chip stays honest.
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const { decoded, error } = useMemo(() => {
    if (token.trim() === "") return { decoded: null, error: null as string | null };
    try {
      return { decoded: decodeJwt(token), error: null as string | null };
    } catch (e) {
      return { decoded: null, error: `Could not decode this token: ${(e as Error).message}` };
    }
  }, [token]);

  const expSeconds = decoded && typeof decoded.payload.exp === "number" ? decoded.payload.exp : null;
  const nbfSeconds = decoded && typeof decoded.payload.nbf === "number" ? decoded.payload.nbf : null;

  const status = useMemo<ExpiryStatus | null>(() => {
    if (!decoded || now === null) return null;
    if (nbfSeconds !== null && nbfSeconds * 1000 > now) return "not-yet-valid";
    if (expSeconds !== null && expSeconds * 1000 <= now) return "expired";
    if (expSeconds === null) return "no-expiry";
    return "valid";
  }, [decoded, now, expSeconds, nbfSeconds]);

  const expRelative = expSeconds !== null && now !== null ? relativeTo(expSeconds, now) : null;
  const nbfRelative = nbfSeconds !== null && now !== null ? relativeTo(nbfSeconds, now) : null;

  const headerJson = useMemo(() => (decoded ? JSON.stringify(decoded.header, null, 2) : ""), [decoded]);
  const payloadJson = useMemo(() => (decoded ? JSON.stringify(decoded.payload, null, 2) : ""), [decoded]);

  const claims = useMemo(() => {
    if (!decoded) return [];
    return Object.entries(decoded.payload).map(([claim, value]) => {
      const seconds = typeof value === "number" && TIME_CLAIMS.has(claim) ? value : null;
      return {
        claim,
        value: claimValue(value),
        meaning: CLAIM_MEANINGS[claim] ?? "Custom claim, application defined",
        iso: seconds !== null ? toIso(seconds) : null,
        relative: seconds !== null && now !== null ? relativeTo(seconds, now) : null,
      };
    });
  }, [decoded, now]);

  const keyKind = jwtKeyKind(decoded?.algorithm ?? null);

  useEffect(() => {
    if (!decoded || verifyKey.trim() === "" || (keyKind !== "secret" && keyKind !== "public")) {
      setVerdict(null);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(() => {
      verifyJwt(token, verifyKey, { secretIsBase64: keyIsBase64 })
        .then((v) => {
          if (!cancelled) setVerdict(v);
        })
        .catch(() => {
          if (!cancelled) setVerdict({ valid: false, alg: decoded.algorithm, message: "The signature could not be checked with this key." });
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [decoded, token, verifyKey, keyIsBase64, keyKind]);

  const signaturePreview = decoded?.signature
    ? decoded.signature.length > 40
      ? `${decoded.signature.slice(0, 40)}…`
      : decoded.signature
    : "";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="JWT actions">
        <div className="wbGroup">
          <span className="wbLabel">Example</span>
          <button type="button" className="wbBtn" onClick={() => loadSample(SAMPLE_ACTIVE)}>
            <Icon name="clock" size={15} /> Active
          </button>
          <button type="button" className="wbBtn" onClick={() => loadSample(SAMPLE_EXPIRED)}>
            Expired
          </button>
          <button type="button" className="wbBtn" onClick={() => loadSample(SAMPLE_FUTURE)}>
            Not yet valid
          </button>
        </div>

        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setToken("");
              setVerifyKey("");
            }}
            disabled={token === "" && verifyKey === ""}
          >
            Clear
          </button>
        </div>

        <div className="wbGroup">
          <CopyButton text={token.trim()} label="Copy token" />
        </div>
      </div>

      <div className="wbChips">
        {error ? (
          <span className="wbChip wbChipBad">Invalid token</span>
        ) : !decoded ? (
          <span className="wbChip">Waiting for a JWT</span>
        ) : status === null ? (
          <span className="wbChip">Checking the clock…</span>
        ) : (
          <span className={statusChipClass(status)}>
            {statusText(status)}
            {status === "expired" && expRelative ? ` · ${expRelative}` : ""}
            {status === "valid" && expRelative ? ` · expires ${expRelative}` : ""}
            {status === "not-yet-valid" && nbfRelative ? ` · valid ${nbfRelative}` : ""}
          </span>
        )}
        {decoded && (
          <>
            <span className="wbChip">alg {decoded.algorithm ?? "missing"}</span>
            <span className="wbChip">
              {claims.length} claim{claims.length === 1 ? "" : "s"}
            </span>
            {verdict?.valid ? (
              <span className="wbChip wbChipOk">Signature verified</span>
            ) : verdict ? (
              <span className="wbChip wbChipBad">Signature not verified</span>
            ) : (
              <span className={decoded.signature ? "wbChip wbChipWarn" : "wbChip wbChipBad"}>
                {decoded.signature ? "Signature present · add a key to check it" : "No signature"}
              </span>
            )}
          </>
        )}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="key" size={14} /> Token
          </>
        }
        leftActions={
          <div className="flex items-center gap-2">
            <span className="wbHint">
              {token.trim() === "" ? "header.payload.signature" : `${token.trim().split(".").length} sections`}
            </span>
            <CopyButton text={token.trim()} label="Copy" />
          </div>
        }
        rightTitle={
          <>
            <Icon name="shield" size={14} /> Signature &amp; status
          </>
        }
        rightHint="checked in your browser"
        left={
          <textarea
            id="jwt-input"
            className="wbArea"
            spellCheck={false}
            rows={8}
            aria-label="JWT to decode"
            placeholder="Paste a JWT — eyJhbGciOi…"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        }
        right={
          decoded ? (
            <div className="wbPaneBody flex flex-col gap-2 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="wbChip">alg {decoded.algorithm ?? "missing"}</span>
                <span className="wbChip">
                  {decoded.signature ? `${decoded.signature.length} signature chars` : "unsigned"}
                </span>
                {typeof decoded.header.typ === "string" && <span className="wbChip">typ {decoded.header.typ}</span>}
              </div>
              {keyKind === "secret" || keyKind === "public" ? (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="jwt-key" className="text-[0.82rem] font-semibold text-ink">
                    {keyKind === "secret" ? `${decoded.algorithm} secret` : `${decoded.algorithm} public key (PEM or JWK)`}
                  </label>
                  {keyKind === "secret" ? (
                    <input
                      id="jwt-key"
                      className="input mono"
                      spellCheck={false}
                      autoComplete="off"
                      placeholder="The shared secret the issuer signs with"
                      value={verifyKey}
                      onChange={(e) => setVerifyKey(e.target.value)}
                    />
                  ) : (
                    <textarea
                      id="jwt-key"
                      className="input mono min-h-28 text-[0.75rem]"
                      spellCheck={false}
                      placeholder={"-----BEGIN PUBLIC KEY-----\n…\n-----END PUBLIC KEY-----\nor a JWK / JWKS from the issuer's jwks.json"}
                      value={verifyKey}
                      onChange={(e) => setVerifyKey(e.target.value)}
                    />
                  )}
                  {keyKind === "secret" && (
                    <label className="wbSwitch text-[0.8rem]">
                      <input type="checkbox" checked={keyIsBase64} onChange={(e) => setKeyIsBase64(e.target.checked)} />
                      Secret is Base64-encoded
                    </label>
                  )}
                  {verdict ? (
                    <p
                      className={`text-[0.82rem] font-semibold ${verdict.valid ? "text-success" : "text-danger"}`}
                      role={verdict.valid ? "status" : "alert"}
                    >
                      {verdict.valid ? "✓ " : "✗ "}
                      {verdict.message}
                    </p>
                  ) : (
                    <p className="wbHint">
                      {keyKind === "secret"
                        ? "Without the secret the signature cannot be checked, so the payload could have been edited by anyone."
                        : "Public keys are safe to paste: they can check a signature but cannot create one."}{" "}
                      The key never leaves this tab.
                    </p>
                  )}
                </div>
              ) : (
                <p className="wbHint">
                  {keyKind === "none"
                    ? "This token has no signature, so anyone could have written it."
                    : `${decoded.algorithm ?? "This algorithm"} cannot be checked here. HS, RS, PS and ES tokens can.`}
                </p>
              )}
              {signaturePreview && (
                <pre className="overflow-auto rounded-lg border border-line bg-canvas px-2 py-1.5 font-mono text-[0.72rem] break-all text-muted">
                  {signaturePreview}
                </pre>
              )}
              {decoded.algorithm === "none" && (
                <p className="text-[0.82rem] font-semibold text-danger" role="alert">
                  This token declares <span className="mono">alg: none</span> — it is unsigned and must never be trusted.
                </p>
              )}
            </div>
          ) : (
            <div className="wbEmpty">
              <Icon name="key" size={22} />
              <span>
                {error
                  ? "Fix the token and its sections appear here."
                  : "Paste a JWT to see its algorithm, expiry and signature state."}
              </span>
            </div>
          )
        }
      />

      {decoded ? (
        <>
          <DualPane
            leftTitle={
              <>
                <Icon name="braces" size={14} /> Header
              </>
            }
            leftActions={
              <div className="flex items-center gap-2">
                <span className="wbHint">{Object.keys(decoded.header).length} keys</span>
                <CopyButton text={headerJson} label="Copy" />
              </div>
            }
            rightTitle={
              <>
                <Icon name="braces" size={14} /> Payload
              </>
            }
            rightActions={
              <div className="flex items-center gap-2">
                <span className="wbHint">{claims.length} claims</span>
                <CopyButton text={payloadJson} label="Copy" />
              </div>
            }
            left={
              <pre className="wbCode whitespace-pre-wrap break-all" aria-label="Decoded JWT header">
                {headerJson}
              </pre>
            }
            right={
              <pre className="wbCode whitespace-pre-wrap break-all" aria-label="Decoded JWT payload">
                {payloadJson}
              </pre>
            }
          />

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Algorithm"
              value={decoded.algorithm ?? "missing"}
              hint={decoded.algorithm === "none" ? "unsigned token" : "declared in the header"}
            />
            <StatCard
              label="Status"
              value={status === null ? "Checking…" : statusText(status)}
              hint={expRelative ? `exp ${expRelative}` : "no exp claim"}
            />
            <StatCard
              label="Expires"
              value={<span className="block break-all text-[0.85rem]">{decoded.expIso ?? "No exp claim"}</span>}
              hint={expRelative ?? "add an exp claim to enforce expiry"}
            />
            <StatCard
              label="Issued"
              value={<span className="block break-all text-[0.85rem]">{decoded.iatIso ?? "No iat claim"}</span>}
              hint={decoded.signature ? `${decoded.signature.length} signature chars` : "no signature"}
            />
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="table" size={14} /> Claims
              </span>
              <span className="wbHint">
                {claims.length} in payload
                {nbfRelative ? ` · nbf ${nbfRelative}` : ""}
              </span>
            </div>
            {claims.length > 0 ? (
              <div className="wbScroll">
                <table className="wbTable">
                  <thead>
                    <tr>
                      <th>Claim</th>
                      <th>Value</th>
                      <th>Meaning</th>
                    </tr>
                  </thead>
                  <tbody>
                    {claims.map((row) => (
                      <tr key={row.claim}>
                        <td className="whitespace-nowrap font-mono font-semibold">{row.claim}</td>
                        <td className="break-all font-mono text-[0.78rem]">
                          {row.value}
                          {row.iso && (
                            <span className="mt-0.5 block text-[0.72rem] font-normal text-muted">
                              {row.iso}
                              {row.relative ? ` · ${row.relative}` : ""}
                            </span>
                          )}
                        </td>
                        <td className="text-[0.78rem] text-muted">{row.meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="wbEmpty">
                <span>The payload has no claims.</span>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="wbPane">
          <div className="wbEmpty">
            <Icon name="fileText" size={22} />
            <span>Paste a token, or load one of the three examples above.</span>
            <span className="text-[0.78rem]">
              The header and payload are decoded here, and the signature is checked when you add the key. Nothing is sent anywhere.
            </span>
          </div>
        </div>
      )}

      <p className="wbHint">
        Everything runs in this tab: the token is Base64URL-decoded locally, the expiry status comes from your device
        clock, and signatures are checked with your browser&apos;s Web Crypto engine. A decoded payload proves nothing on
        its own: trust it only when the signature checks out with the issuer&apos;s real key.
      </p>
    </div>
  );
}
