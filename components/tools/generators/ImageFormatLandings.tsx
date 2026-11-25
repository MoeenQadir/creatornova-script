"use client";

import { ImageKit } from "./ImageKit";

/**
 * Format-specific entry points to the shared image converter. Each one opens
 * the same canvas workspace with the target format preselected and the file
 * picker narrowed to the source type, so "PNG to JPG" and friends are one
 * click away without a second converter to maintain.
 */
export function JpgToPng() {
  return <ImageKit mode="format" initialFormat="png" accept="image/jpeg,.jpg,.jpeg,.jfif" hint="JPG or JPEG" />;
}

export function PngToJpg() {
  return <ImageKit mode="format" initialFormat="jpeg" accept="image/png,.png" hint="PNG, transparency becomes white" />;
}

export function WebpToJpg() {
  return <ImageKit mode="format" initialFormat="jpeg" accept="image/webp,.webp" hint="WebP image" />;
}

export function WebpToPng() {
  return <ImageKit mode="format" initialFormat="png" accept="image/webp,.webp" hint="WebP image" />;
}
