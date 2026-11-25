/**
 * Browser-only HEIC decoding through heic2any (libheif compiled to
 * WebAssembly, loaded on demand). Not importable in Node: it needs a DOM.
 */
import { heicMime, heicQuality, type HeicOutput } from "./heic.logic";

export async function convertHeic(file: File, output: HeicOutput): Promise<Uint8Array> {
  const mod = await import("heic2any");
  const heic2any = (mod as unknown as { default: (o: { blob: Blob; toType: string; quality?: number }) => Promise<Blob | Blob[]> }).default;
  let result: Blob | Blob[];
  try {
    result = await heic2any({ blob: file, toType: heicMime(output), quality: heicQuality(output) });
  } catch (e) {
    const detail = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "";
    throw new Error(
      detail
        ? `${file.name} could not be decoded (${detail}). The file may be damaged, or not a real HEIC image.`
        : `${file.name} could not be decoded. The file may be damaged, or not a real HEIC image.`,
    );
  }
  const blob = Array.isArray(result) ? result[0] : result;
  if (!blob) throw new Error(`${file.name} did not contain a readable image.`);
  return new Uint8Array(await blob.arrayBuffer());
}
