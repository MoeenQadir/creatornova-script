/**
 * JWT decoding (base64url-safe payload inspection with expiry checks),
 * HMAC signing, and signature checks for HS, RS, PS and ES tokens with the
 * browser's Web Crypto API. Pure, tested.
 */

export interface JwtDecoded {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  /** Signature part as-is; verifyJwt() checks it when a key is given. */
  signature: string | null;
  algorithm: string | null;
  iatIso: string | null;
  expIso: string | null;
  isExpired: boolean | null;
}

function base64UrlToBytes(part: string): Uint8Array {
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function decodePart(part: string): Record<string, unknown> {
  const json = new TextDecoder().decode(base64UrlToBytes(part));
  const value = JSON.parse(json);
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("JWT section is not a JSON object.");
  }
  return value as Record<string, unknown>;
}

export function decodeJwt(token: string): JwtDecoded {
  const parts = token.trim().split(".");
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) {
    throw new Error("A JWT must have three dot-separated sections: header.payload.signature.");
  }

  const header = decodePart(parts[0]);
  const payload = decodePart(parts[1]);

  const iat = typeof payload.iat === "number" ? payload.iat : null;
  const exp = typeof payload.exp === "number" ? payload.exp : null;

  return {
    header,
    payload,
    signature: parts[2],
    algorithm: typeof header.alg === "string" ? header.alg : null,
    iatIso: iat !== null ? new Date(iat * 1000).toISOString() : null,
    expIso: exp !== null ? new Date(exp * 1000).toISOString() : null,
    isExpired: exp !== null ? exp * 1000 < Date.now() : null,
  };
}

/* ------------------------------------------------------------------ signing */

/**
 * HMAC signing and checking (HS256, HS384, HS512) with the browser's Web
 * Crypto API. Asymmetric algorithms such as RS256 are out of scope because
 * they need a key pair, not a shared secret.
 */

export type HmacAlg = "HS256" | "HS384" | "HS512";
export const HMAC_ALGS: HmacAlg[] = ["HS256", "HS384", "HS512"];

const HASH_FOR: Record<HmacAlg, string> = { HS256: "SHA-256", HS384: "SHA-384", HS512: "SHA-512" };

export function isHmacAlg(value: unknown): value is HmacAlg {
  return typeof value === "string" && (HMAC_ALGS as string[]).includes(value);
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function textToBase64Url(text: string): string {
  return bytesToBase64Url(new TextEncoder().encode(text));
}

function parseJsonObject(text: string, what: string): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    throw new Error(`The ${what} is not valid JSON: ${e instanceof Error ? e.message : "parse error"}`);
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`The ${what} must be a JSON object, for example {"sub": "123"}.`);
  }
  return value as Record<string, unknown>;
}

async function hmac(alg: HmacAlg, secret: string, data: string): Promise<Uint8Array> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("This browser does not provide the Web Crypto API needed to sign tokens.");
  const key = await subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: HASH_FOR[alg] }, false, ["sign"]);
  const signature = await subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return new Uint8Array(signature);
}

/** Signs a token. The algorithm is read from the header's "alg" field. */
export async function signJwt(headerJson: string, payloadJson: string, secret: string): Promise<string> {
  const header = parseJsonObject(headerJson, "header");
  const payload = parseJsonObject(payloadJson, "payload");
  if (!isHmacAlg(header.alg)) throw new Error('The header "alg" must be HS256, HS384 or HS512.');
  if (secret === "") throw new Error("Enter a secret to sign with.");
  const signingInput = `${textToBase64Url(JSON.stringify(header))}.${textToBase64Url(JSON.stringify(payload))}`;
  const signature = await hmac(header.alg, secret, signingInput);
  return `${signingInput}.${bytesToBase64Url(signature)}`;
}

export interface VerifyResult {
  valid: boolean;
  alg: string | null;
  message: string;
}

/** Checks the signature of an HS256, HS384 or HS512 token against a secret. */
export async function verifyJwtHmac(token: string, secret: string): Promise<VerifyResult> {
  const parts = token.trim().split(".");
  if (parts.length !== 3 || parts[0] === "" || parts[1] === "") {
    return { valid: false, alg: null, message: "A JWT must have three dot-separated sections: header.payload.signature." };
  }
  let header: Record<string, unknown>;
  try {
    header = decodePart(parts[0]);
  } catch {
    return { valid: false, alg: null, message: "The header could not be decoded as JSON." };
  }
  const alg = typeof header.alg === "string" ? header.alg : null;
  if (alg === null) return { valid: false, alg, message: 'The header has no "alg" field.' };
  if (alg.toLowerCase() === "none") return { valid: false, alg, message: 'This token says alg "none", so it has no signature to check. Do not trust it.' };
  if (!isHmacAlg(alg)) return { valid: false, alg, message: `${alg} tokens are signed with a key pair. Only HS256, HS384 and HS512 can be checked with a shared secret here.` };
  if (secret === "") return { valid: false, alg, message: "Enter the secret to check the signature." };
  const expected = bytesToBase64Url(await hmac(alg, secret, `${parts[0]}.${parts[1]}`));
  // Compare every character so the time taken does not depend on where they differ.
  let diff = expected.length ^ parts[2].length;
  const length = Math.max(expected.length, parts[2].length);
  for (let i = 0; i < length; i++) diff |= (expected.charCodeAt(i) || 0) ^ (parts[2].charCodeAt(i) || 0);
  return diff === 0
    ? { valid: true, alg, message: "The signature matches this secret." }
    : { valid: false, alg, message: "The signature does not match. Either the secret is wrong or the token was changed." };
}

export interface TimeClaimOptions {
  nowSeconds: number;
  /** Set "iat" (issued at) to now. */
  issuedAt: boolean;
  /** Set "exp" to now plus this many seconds, or null to leave it alone. */
  expiresInSeconds: number | null;
}

/** Adds iat and exp claims to a payload written as JSON text and returns pretty-printed JSON. */
export function withTimeClaims(payloadJson: string, o: TimeClaimOptions): string {
  const payload = parseJsonObject(payloadJson, "payload");
  if (o.issuedAt) payload.iat = Math.floor(o.nowSeconds);
  if (o.expiresInSeconds !== null) payload.exp = Math.floor(o.nowSeconds) + Math.round(o.expiresInSeconds);
  return JSON.stringify(payload, null, 2);
}

/** Rewrites the "alg" field of a header written as JSON text. Returns null if the text is not an object. */
export function withAlgorithm(headerJson: string, alg: HmacAlg): string | null {
  try {
    const header = parseJsonObject(headerJson, "header");
    return JSON.stringify({ ...header, alg }, null, 2);
  } catch {
    return null;
  }
}

/* ------------------------------------------------- verifying any algorithm */

type AsymSpec = { importAlg: RsaHashedImportParams | EcKeyImportParams; verifyAlg: AlgorithmIdentifier | RsaPssParams | EcdsaParams };

function asymSpec(alg: string): AsymSpec | null {
  const m = /^(RS|PS|ES)(256|384|512)$/.exec(alg);
  if (!m) return null;
  const hash = `SHA-${m[2]}`;
  if (m[1] === "RS") return { importAlg: { name: "RSASSA-PKCS1-v1_5", hash }, verifyAlg: { name: "RSASSA-PKCS1-v1_5" } };
  if (m[1] === "PS") return { importAlg: { name: "RSA-PSS", hash }, verifyAlg: { name: "RSA-PSS", saltLength: Number(m[2]) / 8 } };
  const namedCurve = m[2] === "256" ? "P-256" : m[2] === "384" ? "P-384" : "P-521";
  return { importAlg: { name: "ECDSA", namedCurve }, verifyAlg: { name: "ECDSA", hash } };
}

/** Algorithms the decoder can check: HMAC with a secret, RSA and ECDSA with a public key. */
export function jwtKeyKind(alg: string | null): "secret" | "public" | "none" | "unsupported" {
  if (alg === null) return "unsupported";
  if (alg.toLowerCase() === "none") return "none";
  if (isHmacAlg(alg)) return "secret";
  return asymSpec(alg) ? "public" : "unsupported";
}

type ParsedKey = { format: "spki"; data: Uint8Array } | { format: "jwk"; data: JsonWebKey } | { error: string };

/** Reads a public key pasted as PEM (BEGIN PUBLIC KEY), a JWK or a JWKS, picking the JWKS key by kid. */
export function parsePublicKey(text: string, kid?: unknown): ParsedKey {
  const t = text.trim();
  if (t === "") return { error: "Paste the issuer's public key to check the signature." };
  if (/PRIVATE KEY/.test(t)) {
    return { error: "That is a private key. Never paste a private key into a website. The public key is enough to check a signature." };
  }
  if (/BEGIN CERTIFICATE/.test(t)) {
    return { error: "That is a certificate. Paste its public key instead: openssl x509 -in cert.pem -pubkey -noout prints it." };
  }
  if (/BEGIN RSA PUBLIC KEY/.test(t)) {
    return { error: "That is an RSA key in the older PKCS#1 format. Convert it with: openssl rsa -RSAPublicKey_in -in key.pem -pubout" };
  }
  if (t.startsWith("{")) {
    let json: unknown;
    try {
      json = JSON.parse(t);
    } catch {
      return { error: "The key looks like JSON but could not be read. Check it is a complete JWK." };
    }
    const obj = json as { keys?: JsonWebKey[] } & JsonWebKey;
    let jwk: JsonWebKey | undefined = obj;
    if (Array.isArray(obj.keys)) {
      if (typeof kid === "string") {
        jwk = obj.keys.find((k) => (k as { kid?: unknown }).kid === kid);
        if (!jwk) return { error: `This key set has no key with the token's kid "${kid}".` };
      } else {
        jwk = obj.keys.length === 1 ? obj.keys[0] : undefined;
        if (!jwk) return { error: "The token has no kid, so it is unclear which key in this set to use. Paste the single key instead." };
      }
    }
    if (typeof jwk.kty !== "string") return { error: 'A JWK needs a "kty" field, such as "RSA" or "EC".' };
    // Usage hints in a published key must not stop a plain verify.
    const clean: JsonWebKey = { ...jwk };
    delete clean.key_ops;
    delete clean.use;
    delete clean.ext;
    return { format: "jwk", data: clean };
  }
  const pem = /-----BEGIN PUBLIC KEY-----([\s\S]+?)-----END PUBLIC KEY-----/.exec(t);
  const body = (pem ? pem[1] : t).replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(body)) return { error: "Paste a PEM public key (-----BEGIN PUBLIC KEY-----) or a JWK." };
  try {
    return { format: "spki", data: Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) };
  } catch {
    return { error: "The PEM key could not be decoded." };
  }
}

/**
 * Checks a token's signature. HS256/384/512 use the shared secret (as text,
 * or as Base64 when the issuer gives the secret that way); RS, PS and ES
 * tokens use the issuer's public key. Runs in the browser's Web Crypto API.
 */
export async function verifyJwt(token: string, key: string, opts: { secretIsBase64?: boolean } = {}): Promise<VerifyResult> {
  const parts = token.trim().split(".");
  if (parts.length !== 3 || parts[0] === "" || parts[1] === "") {
    return { valid: false, alg: null, message: "A JWT must have three dot-separated sections: header.payload.signature." };
  }
  let header: Record<string, unknown>;
  try {
    header = decodePart(parts[0]);
  } catch {
    return { valid: false, alg: null, message: "The header could not be decoded as JSON." };
  }
  const alg = typeof header.alg === "string" ? header.alg : null;
  const kind = jwtKeyKind(alg);
  if (alg === null) return { valid: false, alg, message: 'The header has no "alg" field.' };
  if (kind === "none") return { valid: false, alg, message: 'This token says alg "none", so it has no signature to check. Do not trust it.' };
  if (kind === "unsupported") return { valid: false, alg, message: `${alg} is not a standard JWT signing algorithm this tool can check.` };
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return { valid: false, alg, message: "This browser does not provide the Web Crypto API needed to check signatures." };
  const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  let signature: Uint8Array;
  try {
    signature = base64UrlToBytes(parts[2]);
  } catch {
    return { valid: false, alg, message: "The signature section is not valid Base64URL." };
  }

  if (kind === "secret") {
    if (key === "") return { valid: false, alg, message: "Enter the secret to check the signature." };
    let secret: Uint8Array;
    try {
      secret = opts.secretIsBase64 ? base64UrlToBytes(key.trim()) : new TextEncoder().encode(key);
    } catch {
      return { valid: false, alg, message: "The secret is not valid Base64. Untick Base64 if it is plain text." };
    }
    const hmacKey = await subtle.importKey("raw", secret as BufferSource, { name: "HMAC", hash: HASH_FOR[alg as HmacAlg] }, false, ["verify"]);
    const ok = await subtle.verify("HMAC", hmacKey, signature as BufferSource, data);
    return ok
      ? { valid: true, alg, message: "Signature verified: this secret produced the token, and it has not been changed." }
      : { valid: false, alg, message: "The signature does not match. Either the secret is wrong or the token was changed." };
  }

  const spec = asymSpec(alg)!;
  const parsed = parsePublicKey(key, header.kid);
  if ("error" in parsed) return { valid: false, alg, message: parsed.error };
  let cryptoKey: CryptoKey;
  try {
    cryptoKey =
      parsed.format === "jwk"
        ? await subtle.importKey("jwk", parsed.data, spec.importAlg, false, ["verify"])
        : await subtle.importKey("spki", parsed.data as BufferSource, spec.importAlg, false, ["verify"]);
  } catch {
    return { valid: false, alg, message: `This key cannot be used for ${alg}. Check that it is the issuer's ${alg.startsWith("ES") ? "EC" : "RSA"} public key for this token.` };
  }
  const ok = await subtle.verify(spec.verifyAlg, cryptoKey, signature as BufferSource, data);
  return ok
    ? { valid: true, alg, message: "Signature verified with this public key: the token came from its holder and has not been changed." }
    : { valid: false, alg, message: "The signature does not match this public key. The key is wrong, or the token was changed." };
}
