"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { HMAC_ALGS, decodeJwt, isHmacAlg, signJwt, verifyJwtHmac, withAlgorithm, withTimeClaims, type HmacAlg, type VerifyResult } from "@/lib/tools/jwt.logic";
import { CopyButton, DualPane, SegmentedControl } from "../shared/Workbench";

type Mode = "create" | "check";

const MODES: { value: Mode; label: string }[] = [
  { value: "create", label: "Create a token" },
  { value: "check", label: "Check a signature" },
];

const EXAMPLE_HEADER = '{\n  "alg": "HS256",\n  "typ": "JWT"\n}';
const EXAMPLE_PAYLOAD = '{\n  "sub": "1234567890",\n  "name": "John Doe",\n  "iat": 1516239022\n}';
const EXAMPLE_SECRET = "your-256-bit-secret";
const EXPIRIES: { label: string; seconds: number }[] = [
  { label: "15 minutes", seconds: 900 },
  { label: "1 hour", seconds: 3600 },
  { label: "24 hours", seconds: 86400 },
  { label: "7 days", seconds: 604800 },
];

function algOfHeader(header: string): HmacAlg | null {
  try {
    const value = JSON.parse(header) as { alg?: unknown };
    return isHmacAlg(value?.alg) ? value.alg : null;
  } catch {
    return null;
  }
}

function SecretInput({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[0.82rem] font-semibold text-ink">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input id={id} className="input min-w-0 flex-1 font-mono" type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" spellCheck={false} placeholder="your-256-bit-secret" />
        <button type="button" className="wbBtn" onClick={() => setShow((s) => !s)} aria-pressed={show}>
          <Icon name="eye" size={15} /> {show ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

export function JwtGenerator() {
  const [mode, setMode] = useState<Mode>("create");
  const [header, setHeader] = useState(EXAMPLE_HEADER);
  const [payload, setPayload] = useState(EXAMPLE_PAYLOAD);
  const [secret, setSecret] = useState(EXAMPLE_SECRET);
  const [token, setToken] = useState("");
  const [signError, setSignError] = useState<string | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);

  const [checkToken, setCheckToken] = useState("");
  const [checkSecret, setCheckSecret] = useState(EXAMPLE_SECRET);
  const [verdict, setVerdict] = useState<VerifyResult | null>(null);

  const alg = algOfHeader(header);

  useEffect(() => {
    let cancelled = false;
    signJwt(header, payload, secret)
      .then((t) => {
        if (cancelled) return;
        setToken(t);
        setSignError(null);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setToken("");
        setSignError(e instanceof Error ? e.message : "The token could not be signed.");
      });
    return () => {
      cancelled = true;
    };
  }, [header, payload, secret]);

  useEffect(() => {
    let cancelled = false;
    if (checkToken.trim() === "") {
      setVerdict(null);
      return;
    }
    verifyJwtHmac(checkToken, checkSecret).then((v) => {
      if (!cancelled) setVerdict(v);
    });
    return () => {
      cancelled = true;
    };
  }, [checkToken, checkSecret]);

  const parts = token ? token.split(".") : [];
  const decoded = useMemo(() => {
    if (checkToken.trim() === "") return null;
    try {
      return decodeJwt(checkToken);
    } catch {
      return null;
    }
  }, [checkToken]);

  const weakSecret = secret !== "" && alg !== null && new TextEncoder().encode(secret).length < (alg === "HS256" ? 32 : alg === "HS384" ? 48 : 64);

  function setAlg(next: HmacAlg) {
    const updated = withAlgorithm(header, next);
    if (updated !== null) setHeader(updated);
    else setHeader(JSON.stringify({ alg: next, typ: "JWT" }, null, 2));
  }

  function addTimes(expiresInSeconds: number | null, issuedAt: boolean) {
    try {
      setPayload(withTimeClaims(payload, { nowSeconds: Date.now() / 1000, issuedAt, expiresInSeconds }));
      setTimeError(null);
    } catch (e) {
      setTimeError(e instanceof Error ? e.message : "The payload could not be changed.");
    }
  }

  function reset() {
    setHeader(EXAMPLE_HEADER);
    setPayload(EXAMPLE_PAYLOAD);
    setSecret(EXAMPLE_SECRET);
    setTimeError(null);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="JWT generator options">
        <div className="wbGroup">
          <SegmentedControl ariaLabel="Mode" value={mode} onChange={setMode} options={MODES} />
        </div>
        {mode === "create" ? (
          <>
            <div className="wbGroup">
              <label htmlFor="jg-alg" className="wbLabel">
                Algorithm
              </label>
              <select id="jg-alg" className="input" value={alg ?? ""} onChange={(e) => setAlg(e.target.value as HmacAlg)}>
                {alg === null && <option value="">Set alg in header</option>}
                {HMAC_ALGS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div className="wbGroup">
              <button type="button" className="wbBtn" onClick={reset}>
                <Icon name="key" size={15} /> Example
              </button>
              <button
                type="button"
                className="wbBtn"
                onClick={() => {
                  setCheckToken(token);
                  setCheckSecret(secret);
                  setMode("check");
                }}
                disabled={token === ""}
              >
                <Icon name="shield" size={15} /> Check this token
              </button>
            </div>
            <div className="wbGroup">
              <CopyButton text={token} label="Copy token" />
            </div>
          </>
        ) : (
          <div className="wbGroup">
            <button
              type="button"
              className="wbBtn wbBtnDanger"
              onClick={() => {
                setCheckToken("");
                setCheckSecret("");
              }}
              disabled={checkToken === "" && checkSecret === ""}
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {mode === "create" ? (
        <>
          <DualPane
            leftTitle={
              <>
                <Icon name="braces" size={14} /> Header
              </>
            }
            rightTitle={
              <>
                <Icon name="braces" size={14} /> Payload (claims)
              </>
            }
            left={<textarea id="jg-header" className="wbArea" rows={7} spellCheck={false} aria-label="JWT header as JSON" value={header} onChange={(e) => setHeader(e.target.value)} />}
            right={<textarea id="jg-payload" className="wbArea" rows={7} spellCheck={false} aria-label="JWT payload as JSON" value={payload} onChange={(e) => setPayload(e.target.value)} />}
          />

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="clock" size={14} /> Time claims
              </span>
              <span className="wbHint">added to the payload as seconds since 1970</span>
            </div>
            <div className="wbPaneBody flex flex-col gap-2 p-3">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Add time claims">
                <button type="button" className="wbBtn" onClick={() => addTimes(null, true)}>
                  Set iat to now
                </button>
                <span className="wbLabel">Expires in</span>
                {EXPIRIES.map((e) => (
                  <button key={e.label} type="button" className="wbBtn" onClick={() => addTimes(e.seconds, true)}>
                    {e.label}
                  </button>
                ))}
              </div>
              {timeError && (
                <p className="text-[0.85rem] text-danger" role="alert">
                  {timeError}
                </p>
              )}
            </div>
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="lock" size={14} /> Secret
              </span>
              <span className="wbHint">used as plain text (UTF-8), not decoded from base64</span>
            </div>
            <div className="wbPaneBody flex flex-col gap-2 p-3">
              <SecretInput id="jg-secret" label="Signing secret" value={secret} onChange={setSecret} />
              {weakSecret && (
                <p className="text-[0.8rem] text-muted">
                  This secret is shorter than the {alg === "HS256" ? "32" : alg === "HS384" ? "48" : "64"} bytes recommended for {alg}. Fine for a test, too short for real use.
                </p>
              )}
            </div>
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="key" size={14} /> Signed token
              </span>
              {alg && <span className="wbChip">{alg}</span>}
            </div>
            <div className="wbPaneBody p-3">
              {signError ? (
                <p className="text-[0.85rem] font-semibold text-danger" role="alert">
                  {signError}
                </p>
              ) : (
                <div className="wbCode break-all font-mono text-[0.85rem] leading-relaxed" aria-label="Signed token" aria-live="polite" data-testid="jwt-output">
                  <span className="text-ink">{parts[0]}</span>
                  <span className="text-muted">.</span>
                  <span className="text-action">{parts[1]}</span>
                  <span className="text-muted">.</span>
                  <span className="text-success">{parts[2]}</span>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          <DualPane
            leftTitle={
              <>
                <Icon name="key" size={14} /> Token to check
              </>
            }
            leftActions={<CopyButton text={checkToken.trim()} label="Copy" />}
            rightTitle={
              <>
                <Icon name="shield" size={14} /> Result
              </>
            }
            left={<textarea id="jg-check-token" className="wbArea" rows={8} spellCheck={false} aria-label="JWT to check" placeholder="Paste a token — eyJhbGciOi…" value={checkToken} onChange={(e) => setCheckToken(e.target.value)} />}
            right={
              verdict ? (
                <div className="wbPaneBody flex flex-col gap-2 p-3" aria-live="polite">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={verdict.valid ? "wbChip wbChipOk" : "wbChip wbChipBad"}>{verdict.valid ? "Signature valid" : "Signature not confirmed"}</span>
                    {verdict.alg && <span className="wbChip">alg {verdict.alg}</span>}
                  </div>
                  <p className="text-[0.88rem] text-ink">{verdict.message}</p>
                  {decoded && <p className="wbHint">Payload{verdict.valid ? "" : " (decoded, not verified)"}</p>}
                  {decoded && (
                    <pre className="max-h-56 overflow-auto rounded-lg border border-line bg-canvas p-2 font-mono text-[0.75rem] break-words whitespace-pre-wrap text-muted">{JSON.stringify(decoded.payload, null, 2)}</pre>
                  )}
                </div>
              ) : (
                <div className="wbEmpty">
                  <Icon name="shield" size={22} />
                  <span>Paste a token and enter its secret to check the signature.</span>
                </div>
              )
            }
          />
          <div className="wbPane">
            <div className="wbPaneBody p-3">
              <SecretInput id="jg-check-secret" label="Secret" value={checkSecret} onChange={setCheckSecret} />
            </div>
          </div>
        </>
      )}

      <p className="wbHint">
        Tokens are signed with HMAC (HS256, HS384 or HS512) using the Web Crypto API in this tab. The header, payload and secret are never sent anywhere. Use this for testing and learning: put real secrets in your server, not in a web page. RS256, ES256 and other key-pair algorithms are not supported. A valid signature proves the token was not changed, not that its claims are true or that it has not expired.
      </p>
    </div>
  );
}
