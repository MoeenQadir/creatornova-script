/**
 * Base64 encode/decode with full UTF-8 support (TextEncoder/TextDecoder),
 * so multi-byte characters survive the round trip. Pure async-free helpers
 * around btoa/atob — both run in the browser and Node ≥ 16.
 */

export function encodeBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

/** Throws on invalid Base64 input (bad length, illegal characters). */
export function decodeBase64(input: string): string {
  const trimmed = input.trim();
  const binary = atob(trimmed);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/** Loose validation used for a friendlier error message before decoding. */
export function isProbablyBase64(input: string): boolean {
  const t = input.trim();
  if (t.length === 0 || t.length % 4 !== 0) return false;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(t);
}
