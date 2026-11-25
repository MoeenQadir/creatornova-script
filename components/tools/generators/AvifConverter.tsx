"use client";

import { LocalRunner } from "../shared/LocalRunner";
import { avifOutputFileName, validateAvifUpload } from "@/lib/tools/avif.logic";
import { convertFileToAvif } from "@/lib/tools/avifencode";

const QUALITIES = [
  { value: "60", label: "Smaller file (quality 60)" },
  { value: "80", label: "Balanced (quality 80)" },
  { value: "92", label: "High quality (quality 92)" },
];

/**
 * AVIF Converter — convert a JPG, PNG, WebP, GIF or BMP image to .avif
 * entirely in the browser (libavif compiled to WebAssembly). The file
 * never leaves the device.
 */
export function AvifConverter() {
  return (
    <div className="wb">
      <LocalRunner
        id="avif-converter"
        accept=".jpg,.jpeg,.png,.webp,.gif,.bmp"
        label="Choose an image"
        hint="JPG, PNG, WebP, GIF or BMP, converted on your device"
        outputLabel="Download AVIF (.avif)"
        optionLabel="Quality"
        options={QUALITIES}
        defaultOption="80"
        process={async (file, ctx) => {
          const problem = validateAvifUpload(file.name, file.size);
          if (problem) throw new Error(problem);
          ctx.progress(10, "Decoding the image…");
          await new Promise((r) => setTimeout(r, 30));
          ctx.progress(35, "Encoding to AVIF (this can take a few seconds)…");
          await new Promise((r) => setTimeout(r, 30));
          const bytes = await convertFileToAvif(file, Number(ctx.option) || 80);
          return { bytes, filename: avifOutputFileName(file.name), mime: "image/avif" };
        }}
      />
      <p className="wbHint">
        AVIF files are usually much smaller than the same image as PNG or
        JPEG at similar visible quality, and every modern browser opens
        .avif natively. The conversion is lossy, so keep your original if
        you need a pixel-perfect copy. Animated GIFs become a still image.
      </p>
    </div>
  );
}
