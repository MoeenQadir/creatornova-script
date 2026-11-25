/**
 * Shared validation for server-side tools (Phase A jobs).
 *
 * These tools upload a file to POST /api/v1/jobs, so the client checks
 * mirror the server's rules: PDF only, 100 MB cap. Passwords (protect /
 * unlock) are validated here too — the server re-checks them, so a
 * bypassed client check still fails safely server-side.
 */

/** Server upload cap — matches settings.job_upload_max_bytes. */
export const MAX_JOB_FILE_BYTES = 100 * 1024 * 1024;

/** Server password cap — matches the upload route's limit. */
export const MAX_JOB_PASSWORD_CHARS = 128;

/** True for filenames ending in .pdf (case-insensitive). */
export function isPdfFilename(name: string): boolean {
  return name.trim().toLowerCase().endsWith(".pdf");
}

/**
 * Validates a file for a server PDF tool. Returns an error message, or
 * null when the file is acceptable.
 */
export function validateServerPdfFile(name: string, sizeBytes: number): string | null {
  if (!name.trim()) return "Choose a file first.";
  if (!isPdfFilename(name)) return "Only PDF files are accepted — choose a .pdf file.";
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return "That file looks empty.";
  if (sizeBytes > MAX_JOB_FILE_BYTES) {
    return "That file is larger than the 100 MB limit for this tool.";
  }
  return null;
}

/**
 * Validates a job password (protect / unlock). Returns an error message,
 * or null when the password is acceptable.
 */
export function validateJobPassword(password: string): string | null {
  if (password.length === 0) return "Enter a password first.";
  if (password.length > MAX_JOB_PASSWORD_CHARS) {
    return `Passwords are at most ${MAX_JOB_PASSWORD_CHARS} characters.`;
  }
  return null;
}

/** Rough strength label for the password hint — length plus variety. */
export function passwordStrength(password: string): "weak" | "fair" | "strong" {
  const classes = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length;
  if (password.length >= 12 && classes >= 3) return "strong";
  if (password.length >= 8 && classes >= 2) return "fair";
  return "weak";
}

export function passwordStrengthLabel(password: string): string {
  if (password.length === 0) return "";
  const strength = passwordStrength(password);
  if (strength === "strong") return "Strong password.";
  if (strength === "fair") return "Fair — longer with mixed characters is stronger.";
  return "Weak — use at least 8 characters with letters and numbers.";
}
