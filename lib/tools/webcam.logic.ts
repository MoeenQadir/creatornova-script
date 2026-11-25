/** Labels and numbers for the webcam tester. */

export interface ResolutionPreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

export const RESOLUTIONS: ResolutionPreset[] = [
  { id: "qvga", label: "320 × 240", width: 320, height: 240 },
  { id: "vga", label: "640 × 480 (VGA)", width: 640, height: 480 },
  { id: "hd", label: "1280 × 720 (HD)", width: 1280, height: 720 },
  { id: "fhd", label: "1920 × 1080 (Full HD)", width: 1920, height: 1080 },
  { id: "uhd", label: "3840 × 2160 (4K)", width: 3840, height: 2160 },
];

/** A common name for a video size, judged by its shorter side so portrait video gets the same name. */
export function resolutionName(width: number, height: number): string {
  const h = Math.min(width, height);
  if (h >= 2160) return "4K Ultra HD";
  if (h >= 1440) return "QHD (1440p)";
  if (h >= 1080) return "Full HD (1080p)";
  if (h >= 720) return "HD (720p)";
  if (h >= 480) return "Standard definition (480p)";
  return "Low resolution";
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

const COMMON_RATIOS: [number, number][] = [
  [16, 9],
  [4, 3],
  [16, 10],
  [3, 2],
  [21, 9],
  [1, 1],
  [9, 16],
  [3, 4],
];

/** "16:9" for 1920 × 1080, and also for 1366 × 768, which is within 1% of it. */
export function aspectRatio(width: number, height: number): string {
  if (!(width > 0) || !(height > 0)) return "";
  const ratio = width / height;
  for (const [w, h] of COMMON_RATIOS) {
    if (Math.abs(ratio - w / h) / (w / h) < 0.01) return `${w}:${h}`;
  }
  const g = gcd(Math.round(width), Math.round(height));
  return `${Math.round(width) / g}:${Math.round(height) / g}`;
}

export function megapixels(width: number, height: number): number {
  return Math.round((width * height) / 100000) / 10;
}

/**
 * Frames per second from the times (in milliseconds) at which frames were
 * shown. Uses the span between the first and last frame in the list.
 */
export function fpsFromTimes(times: number[]): number | null {
  if (times.length < 2) return null;
  const span = times[times.length - 1] - times[0];
  if (!(span > 0)) return null;
  return Math.round(((times.length - 1) / span) * 10000) / 10;
}

export type CameraProblem = "denied" | "not-found" | "busy" | "unsupported" | "insecure" | "other";

/** A plain message for the errors getUserMedia can throw. */
export function cameraProblem(name: string | undefined, secure: boolean, hasApi: boolean): CameraProblem {
  if (!hasApi) return secure ? "unsupported" : "insecure";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
    case "PermissionDeniedError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return "not-found";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "busy";
    default:
      return "other";
  }
}

export const CAMERA_MESSAGES: Record<CameraProblem, string> = {
  denied: "Camera access was blocked. Click the camera icon in the address bar, allow the camera for this site, and press Start again.",
  "not-found": "No camera was found that fits those settings. Plug one in, or pick a lower resolution and try again.",
  busy: "The camera could not be started. Another app or browser tab may be using it. Close it and try again.",
  unsupported: "This browser cannot open a camera from a web page.",
  insecure: "Cameras only work on secure (https) pages.",
  other: "The camera could not be started. Check that it is connected and allowed, then try again.",
};
