/**
 * Consistent stroke icon set (24×24, currentColor). No external icon
 * dependency — one file, tree-shakeable, always available offline.
 */

import type { IconName } from "@/lib/tools/iconNames";

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

function Base({
  size = 20,
  className,
  children,
}: {
  size?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function Icon({ name, size, className }: IconProps) {
  switch (name) {
    case "percent":
      return (
        <Base size={size} className={className}>
          <line x1="19" y1="5" x2="5" y2="19" />
          <circle cx="6.5" cy="6.5" r="2.5" />
          <circle cx="17.5" cy="17.5" r="2.5" />
        </Base>
      );
    case "calendar":
      return (
        <Base size={size} className={className}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </Base>
      );
    case "braces":
      return (
        <Base size={size} className={className}>
          <path d="M8 3H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1" />
          <path d="M16 21h1a2 2 0 0 0 2-2v-4a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
        </Base>
      );
    case "type":
      return (
        <Base size={size} className={className}>
          <polyline points="4 7 4 4 20 4 20 7" />
          <line x1="9" y1="20" x2="15" y2="20" />
          <line x1="12" y1="4" x2="12" y2="20" />
        </Base>
      );
    case "qr":
      return (
        <Base size={size} className={className}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <path d="M14 14h3v3h-3z" />
          <path d="M21 14h.01" />
          <path d="M21 21h.01" />
          <path d="M17.5 17.5h.01" />
          <path d="M14 21h.01" />
        </Base>
      );
    case "calculator":
      return (
        <Base size={size} className={className}>
          <rect x="4" y="2" width="16" height="20" rx="2" />
          <line x1="8" y1="6" x2="16" y2="6" />
          <path d="M8 10h.01" />
          <path d="M12 10h.01" />
          <path d="M16 10h.01" />
          <path d="M8 14h.01" />
          <path d="M12 14h.01" />
          <path d="M16 14h.01" />
          <path d="M8 18h.01" />
          <path d="M12 18h.01" />
          <path d="M16 18h.01" />
        </Base>
      );
    case "code":
      return (
        <Base size={size} className={className}>
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </Base>
      );
    case "shield":
      return (
        <Base size={size} className={className}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </Base>
      );
    case "bolt":
      return (
        <Base size={size} className={className}>
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
        </Base>
      );
    case "check":
      return (
        <Base size={size} className={className}>
          <polyline points="20 6 9 17 4 12" />
        </Base>
      );
    case "file":
      return (
        <Base size={size} className={className}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </Base>
      );
    case "search":
      return (
        <Base size={size} className={className}>
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </Base>
      );
    case "menu":
      return (
        <Base size={size} className={className}>
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="18" x2="20" y2="18" />
        </Base>
      );
    case "close":
      return (
        <Base size={size} className={className}>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </Base>
      );
    case "chevronDown":
      return (
        <Base size={size} className={className}>
          <polyline points="6 9 12 15 18 9" />
        </Base>
      );
    case "bank":
      return (
        <Base size={size} className={className}>
          <line x1="3" y1="22" x2="21" y2="22" />
          <line x1="6" y1="18" x2="6" y2="11" />
          <line x1="10" y1="18" x2="10" y2="11" />
          <line x1="14" y1="18" x2="14" y2="11" />
          <line x1="18" y1="18" x2="18" y2="11" />
          <polygon points="12 2 20 7 4 7" />
        </Base>
      );
    case "activity":
      return (
        <Base size={size} className={className}>
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </Base>
      );
    case "tag":
      return (
        <Base size={size} className={className}>
          <path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.42 0l8.58-8.58a1 1 0 0 0 0-1.42Z" />
          <path d="M7 7h.01" />
        </Base>
      );
    case "caseSensitive":
      return (
        <Base size={size} className={className}>
          <path d="M3 18 8 6l5 12" />
          <path d="M5.2 13.5h5.6" />
          <circle cx="17" cy="15" r="3" />
          <path d="M20 12v6" />
        </Base>
      );
    case "eraser":
      return (
        <Base size={size} className={className}>
          <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
          <path d="M22 21H7" />
          <path d="m5 11 9 9" />
        </Base>
      );
    case "swap":
      return (
        <Base size={size} className={className}>
          <path d="m8 3-4 4 4 4" />
          <path d="M4 7h16" />
          <path d="m16 21 4-4-4-4" />
          <path d="M20 17H4" />
        </Base>
      );
    case "hash":
      return (
        <Base size={size} className={className}>
          <line x1="4" y1="9" x2="20" y2="9" />
          <line x1="4" y1="15" x2="20" y2="15" />
          <line x1="10" y1="3" x2="8" y2="21" />
          <line x1="16" y1="3" x2="14" y2="21" />
        </Base>
      );
    case "link":
      return (
        <Base size={size} className={className}>
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </Base>
      );
    case "user":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </Base>
      );
    case "mail":
      return (
        <Base size={size} className={className}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </Base>
      );
    case "sparkles":
      return (
        <Base size={size} className={className}>
          <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
          <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
        </Base>
      );
    case "download":
      return (
        <Base size={size} className={className}>
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 21h14" />
        </Base>
      );
    case "lock":
      return (
        <Base size={size} className={className}>
          <rect x="3" y="11" width="18" height="11" rx="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </Base>
      );
    case "alignLeft":
      return (
        <Base size={size} className={className}>
          <line x1="21" y1="6" x2="3" y2="6" />
          <line x1="15" y1="12" x2="3" y2="12" />
          <line x1="17" y1="18" x2="3" y2="18" />
        </Base>
      );
    case "flame":
      return (
        <Base size={size} className={className}>
          <path d="M12 22c4.4 0 7-2.8 7-6.5 0-3.2-2.2-5-4-7.5-.6 2-1.4 2.8-2.5 3-.3-3.5-1.5-6.5-4.5-9 .5 3.5-1 5.6-2.5 7.5C3.9 11.4 5 13 5 15.5 5 19.2 7.6 22 12 22Z" />
          <path d="M12 22c-1.7 0-2.5-1.2-2.5-2.5 0-1.6 1.4-2.2 2.5-4.5 1.1 2.3 2.5 2.9 2.5 4.5 0 1.3-.8 2.5-2.5 2.5Z" />
        </Base>
      );
    case "coin":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="12" r="9" />
          <path d="M14.5 9.2c-.5-.9-1.4-1.2-2.5-1.2-1.5 0-2.5.7-2.5 2 0 2.6 5 1.4 5 4 0 1.3-1 2-2.5 2-1.1 0-2-.3-2.5-1.2" />
          <path d="M12 6.5v11" />
        </Base>
      );
    case "sigma":
      return (
        <Base size={size} className={className}>
          <path d="M18 6H7l5 6-5 6h11" />
        </Base>
      );
    case "divide":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="6" r="1" fill="currentColor" />
          <circle cx="12" cy="18" r="1" fill="currentColor" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </Base>
      );
    case "pie":
      return (
        <Base size={size} className={className}>
          <path d="M21 12A9 9 0 1 1 12 3v9Z" />
          <path d="M12 3a9 9 0 0 1 9 9h-9Z" />
        </Base>
      );
    case "trendingUp":
      return (
        <Base size={size} className={className}>
          <polyline points="3 17 9 11 13 15 21 7" />
          <polyline points="15 7 21 7 21 13" />
        </Base>
      );
    case "receipt":
      return (
        <Base size={size} className={className}>
          <path d="M5 2h14v20l-2.5-1.5L14 22l-2-1.5L10 22l-2.5-1.5L5 22Z" />
          <line x1="9" y1="7" x2="15" y2="7" />
          <line x1="9" y1="11" x2="15" y2="11" />
          <line x1="9" y1="15" x2="13" y2="15" />
        </Base>
      );
    case "chart":
      return (
        <Base size={size} className={className}>
          <path d="M3 3v18h18" />
          <rect x="7" y="10" width="3" height="8" rx="1" />
          <rect x="12" y="6" width="3" height="12" rx="1" />
          <rect x="17" y="13" width="3" height="5" rx="1" />
        </Base>
      );
    case "piggy":
      return (
        <Base size={size} className={className}>
          <path d="M19 13c1 .3 2 .8 2 2v2a1 1 0 0 1-1 1h-1.5a8.9 8.9 0 0 1-2.5 2v2h-2v-1.5a9.5 9.5 0 0 1-4 0V21H8v-2a7.4 7.4 0 0 1-3.5-4.5A5 5 0 0 1 6 6.5 7 7 0 0 1 11.5 4c3.6 0 6.3 2 7.2 5l.3 1h2l-1 2 .5 1Z" />
          <path d="M15.5 10.5h.01" />
        </Base>
      );
    case "wallet":
      return (
        <Base size={size} className={className}>
          <path d="M21 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" />
          <path d="M22 8h-6a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h6a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1Z" />
        </Base>
      );
    case "ruler":
      return (
        <Base size={size} className={className}>
          <path d="M3 15 15 3l6 6L9 21Z" />
          <path d="m8 8 1.5 1.5" />
          <path d="m11 5 1.5 1.5" />
          <path d="m5 11 1.5 1.5" />
          <path d="m14 8 2 2" />
        </Base>
      );
    case "scale":
      return (
        <Base size={size} className={className}>
          <path d="M12 3v18" />
          <path d="M8 21h8" />
          <path d="M3 7h18" />
          <path d="M6 7 3 13a3 3 0 0 0 6 0Z" />
          <path d="M18 7l-3 6a3 3 0 0 0 6 0Z" />
        </Base>
      );
    case "thermometer":
      return (
        <Base size={size} className={className}>
          <path d="M12 2a2 2 0 0 0-2 2v9.5a4 4 0 1 0 4 0V4a2 2 0 0 0-2-2Z" />
          <path d="M12 8v7" />
        </Base>
      );
    case "gauge":
      return (
        <Base size={size} className={className}>
          <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
          <path d="m14 11 4-4" />
          <path d="M3.5 15A9.5 9.5 0 1 1 20.5 15" />
        </Base>
      );
    case "frame":
      return (
        <Base size={size} className={className}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <line x1="9" y1="3" x2="9" y2="21" />
          <line x1="15" y1="3" x2="15" y2="21" />
          <line x1="3" y1="9" x2="21" y2="9" />
          <line x1="3" y1="15" x2="21" y2="15" />
        </Base>
      );
    case "flask":
      return (
        <Base size={size} className={className}>
          <path d="M9 3h6" />
          <path d="M10 3v5L4.6 18a2 2 0 0 0 1.8 3h11.2a2 2 0 0 0 1.8-3L14 8V3" />
          <path d="M7.5 14h9" />
        </Base>
      );
    case "clock":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </Base>
      );
    case "hardDrive":
      return (
        <Base size={size} className={className}>
          <line x1="22" y1="12" x2="2" y2="12" />
          <path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1Z" />
          <path d="M6 16h.01" />
          <path d="M10 16h.01" />
        </Base>
      );
    case "copy":
      return (
        <Base size={size} className={className}>
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </Base>
      );
    case "sort":
      return (
        <Base size={size} className={className}>
          <path d="M11 5h10" />
          <path d="M11 12h7" />
          <path d="M11 19h4" />
          <path d="m4 8 3-3 3 3" />
          <path d="M7 5v14" />
        </Base>
      );
    case "bookOpen":
      return (
        <Base size={size} className={className}>
          <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2Z" />
          <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7Z" />
        </Base>
      );
    case "fileText":
      return (
        <Base size={size} className={className}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
          <path d="M14 2v6h6" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="16" y2="17" />
        </Base>
      );
    case "globe":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z" />
        </Base>
      );
    case "key":
      return (
        <Base size={size} className={className}>
          <circle cx="8" cy="15" r="4" />
          <path d="m10.9 12.1 8.6-8.6" />
          <path d="M16.5 6.5 19 9" />
          <path d="m19 3.5 1.5 1.5-2 2-1.5-1.5Z" />
        </Base>
      );
    case "fingerprint":
      return (
        <Base size={size} className={className}>
          <path d="M12 11a3 3 0 0 0-3 3c0 3-.5 5-1.5 7" />
          <path d="M15 14a3 3 0 0 0-3-3" />
          <path d="M19 14a7 7 0 0 0-11.3-5.5" />
          <path d="M20.5 10a9 9 0 0 0-16.9 1.5" />
          <path d="M8.6 21.5A15 15 0 0 0 9 14a3 3 0 0 1 6 0c0 4-.5 6.5-1.5 8.5" />
        </Base>
      );
    case "eye":
      return (
        <Base size={size} className={className}>
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
          <circle cx="12" cy="12" r="3" />
        </Base>
      );
    case "zap":
      return (
        <Base size={size} className={className}>
          <path d="M13 2 4 14h6l-1 8 9-12h-6Z" />
        </Base>
      );
    case "table":
      return (
        <Base size={size} className={className}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <line x1="3" y1="15" x2="21" y2="15" />
          <line x1="9" y1="4" x2="9" y2="20" />
        </Base>
      );
    case "barcode":
      return (
        <Base size={size} className={className}>
          <line x1="4" y1="6" x2="4" y2="18" />
          <line x1="8" y1="6" x2="8" y2="18" />
          <line x1="11" y1="6" x2="11" y2="18" />
          <line x1="13" y1="6" x2="13" y2="18" />
          <line x1="17" y1="6" x2="17" y2="18" />
          <line x1="20" y1="6" x2="20" y2="18" />
        </Base>
      );
    case "palette":
      return (
        <Base size={size} className={className}>
          <path d="M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3 3h-2a2 2 0 0 0-1.5 3.3c.3.4.5.8.5 1.2a1.5 1.5 0 0 1-1.5 1.5Z" />
          <circle cx="7.5" cy="11" r="1" fill="currentColor" />
          <circle cx="10.5" cy="7.5" r="1" fill="currentColor" />
          <circle cx="15" cy="7.5" r="1" fill="currentColor" />
        </Base>
      );
    case "droplet":
      return (
        <Base size={size} className={className}>
          <path d="M12 2.7 6.7 8a7.5 7.5 0 1 0 10.6 0Z" />
        </Base>
      );
    case "box":
      return (
        <Base size={size} className={className}>
          <path d="M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z" />
          <path d="M3.3 7 12 12l8.7-5" />
          <path d="M12 22V12" />
        </Base>
      );
    case "square":
      return (
        <Base size={size} className={className}>
          <rect x="4" y="4" width="16" height="16" rx="4" />
        </Base>
      );
    case "star":
      return (
        <Base size={size} className={className}>
          <path d="m12 2 3 6.6 7 .8-5.2 4.7L18.3 21 12 17.3 5.7 21l1.5-6.9L2 9.4l7-.8Z" />
        </Base>
      );
    case "database":
      return (
        <Base size={size} className={className}>
          <ellipse cx="12" cy="5" rx="8" ry="3" />
          <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
          <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
        </Base>
      );
    case "dice":
      return (
        <Base size={size} className={className}>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="8.5" cy="8.5" r="1" fill="currentColor" />
          <circle cx="15.5" cy="8.5" r="1" fill="currentColor" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
          <circle cx="8.5" cy="15.5" r="1" fill="currentColor" />
          <circle cx="15.5" cy="15.5" r="1" fill="currentColor" />
        </Base>
      );
    case "image":
      return (
        <Base size={size} className={className}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-4-4-8 8" />
        </Base>
      );
    case "crop":
      return (
        <Base size={size} className={className}>
          <path d="M6 2v14a2 2 0 0 0 2 2h14" />
          <path d="M18 22V8a2 2 0 0 0-2-2H2" />
        </Base>
      );
    case "rotateCw":
      return (
        <Base size={size} className={className}>
          <path d="M21 8a9 9 0 1 0 1 6" />
          <path d="M21 3v5h-5" />
        </Base>
      );
    case "undo":
      return (
        <Base size={size} className={className}>
          <path d="M3 7v6h6" />
          <path d="M21 17a9 9 0 0 0-15-6.7L3 13" />
        </Base>
      );
    case "wifi":
      return (
        <Base size={size} className={className}>
          <path d="M12 20h.01" />
          <path d="M2 8.8a15 15 0 0 1 20 0" />
          <path d="M5 12.9a10 10 0 0 1 14 0" />
          <path d="M8.5 16.4a5 5 0 0 1 7 0" />
        </Base>
      );
    case "phone":
      return (
        <Base size={size} className={className}>
          <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
        </Base>
      );
    case "mapPin":
      return (
        <Base size={size} className={className}>
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </Base>
      );
    case "message":
      return (
        <Base size={size} className={className}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
        </Base>
      );
    case "pen":
      return (
        <Base size={size} className={className}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </Base>
      );
    case "minimize2":
      return (
        <Base size={size} className={className}>
          <path d="m4 14 6 6" />
          <path d="m14 4 6 6" />
          <path d="m20 10-6 0 0-6" />
          <path d="m4 14 6 0 0 6" />
        </Base>
      );
    case "pipette":
      return (
        <Base size={size} className={className}>
          <path d="m2 22 1-1h3l9-9" />
          <path d="M3 21v-3l9-9" />
          <path d="m15 6 3 3" />
          <path d="M12.5 8.5 15 6l3-3 3 3-3 3-2.5 2.5a2.1 2.1 0 0 1-3-3Z" />
        </Base>
      );
    case "scissors":
      return (
        <Base size={size} className={className}>
          <circle cx="6" cy="6" r="3" />
          <circle cx="6" cy="18" r="3" />
          <line x1="20" y1="4" x2="8.1" y2="15.9" />
          <line x1="14.5" y1="10.5" x2="20" y2="20" />
          <line x1="8.1" y1="8.1" x2="12" y2="12" />
        </Base>
      );
    case "upload":
      return (
        <Base size={size} className={className}>
          <path d="M12 15V4" />
          <path d="m7 9 5-5 5 5" />
          <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </Base>
      );
    case "music":
      return (
        <Base size={size} className={className}>
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </Base>
      );
    case "video":
      return (
        <Base size={size} className={className}>
          <rect x="2" y="6" width="14" height="12" rx="2" />
          <path d="m22 8-6 4 6 4z" />
        </Base>
      );
    case "sun":
      return (
        <Base size={size} className={className}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </Base>
      );
    case "moon":
      return (
        <Base size={size} className={className}>
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </Base>
      );
    case "arrowRight":
      return (
        <Base size={size} className={className}>
          <path d="M5 12h14" />
          <path d="m12 5 7 7-7 7" />
        </Base>
      );
    case "grid":
      return (
        <Base size={size} className={className}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </Base>
      );
    case "smartphone":
      return (
        <Base size={size} className={className}>
          <rect x="6" y="2" width="12" height="20" rx="2" />
          <path d="M11 18h2" />
        </Base>
      );
    case "infinity":
      return (
        <Base size={size} className={className}>
          <path d="M18.18 8.18a5 5 0 1 1 0 7.64L12 12l-6.18 3.82a5 5 0 1 1 0-7.64L12 12z" />
        </Base>
      );
  }
}
