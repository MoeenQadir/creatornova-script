"use client";

import { zipSync, type Zippable } from "fflate";
import { LocalRunner } from "../shared/LocalRunner";
import {
  HEIC_MAX_BYTES,
  HEIC_MAX_FILES,
  HEIC_OUTPUTS,
  heicMime,
  heicOutputName,
  uniqueName,
  validateHeicFiles,
  type HeicOutput,
} from "@/lib/tools/heic.logic";
import { convertHeic } from "@/lib/tools/heiclocal";

/**
 * HEIC to JPG / PNG. Decoding uses libheif compiled to WebAssembly (loaded on
 * first use), so photos from an iPhone never leave the device. One photo gives
 * one image; several photos give one .zip.
 */
export function HeicConverter() {
  return (
    <div className="wb">
      <LocalRunner
        id="heic-converter"
        accept=".heic,.heif,image/heic,image/heif"
        label="Choose HEIC or HEIF photos"
        hint={`Up to ${HEIC_MAX_FILES} photos, ${HEIC_MAX_BYTES / (1024 * 1024)} MB each. Nothing is uploaded.`}
        outputLabel="Download converted image"
        maxSizeBytes={HEIC_MAX_BYTES * HEIC_MAX_FILES}
        optionLabel="Output format"
        options={HEIC_OUTPUTS}
        defaultOption="jpg-90"
        multiple
        maxFiles={HEIC_MAX_FILES}
        processMany={async (files, ctx) => {
          const problem = validateHeicFiles(files.map((f) => ({ name: f.name, size: f.size })));
          if (problem) throw new Error(problem);
          const output = ctx.option as HeicOutput;

          const entries: Zippable = {};
          const used = new Set<string>();
          const report: string[] = [];
          let single: { bytes: Uint8Array; name: string } | null = null;
          let converted = 0;

          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            ctx.progress(4 + (i / files.length) * 92, `Converting ${file.name} (${i + 1} of ${files.length})…`);
            try {
              const bytes = await convertHeic(file, output);
              const name = uniqueName(heicOutputName(file.name, output), used);
              entries[name] = [bytes, { level: 0 }];
              single = { bytes, name };
              converted++;
            } catch (e) {
              report.push(`${e instanceof Error ? e.message : `${file.name} could not be converted.`}`);
            }
          }

          if (converted === 0) throw new Error(report[0] ?? "None of the photos could be converted.");

          const skipped = report.length > 0 ? ` ${report.length} could not be converted: ${report.join(" ")}` : "";
          if (files.length === 1 && single) {
            return { bytes: single.bytes, filename: single.name, mime: heicMime(output), note: "Converted in your browser." };
          }
          ctx.progress(98, "Packing the zip…");
          if (report.length > 0) entries["_not-converted.txt"] = new TextEncoder().encode(report.join("\n"));
          return {
            bytes: zipSync(entries),
            filename: "converted-photos.zip",
            mime: "application/zip",
            note: `${converted} of ${files.length} photos converted.${skipped}`,
          };
        }}
      />
      <p className="wbHint">
        HEIC is the format iPhones and many Android phones use for photos. JPG opens everywhere. Photo metadata such as location is not copied into the converted file, which is usually what you want before sharing.
      </p>
    </div>
  );
}
