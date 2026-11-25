"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/Icons";

/**
 * Shared upload control for every tool that reads local files (images,
 * SVG, PDF, ZIP, spreadsheets, archives). A single dropzone replaces the
 * bare <input type="file">: click to browse, drag & drop, keyboard
 * reachable, and chosen file names are echoed back. Nothing is ever
 * uploaded — files stay on-device.
 *
 * Single-file mode: pass `onFile`.
 * Multi-file mode: pass `multiple` and `onFiles` (each selection REPLACES
 * the working set only when `replace` is true; otherwise files are appended).
 */
export function FileUpload({
  id,
  accept,
  label,
  hint,
  onFile,
  multiple = false,
  onFiles,
  replace = true,
  dropLabel = "Click to choose a file",
  /** Per-file size cap. Default 100 MB — processing is in-browser, so a
   *  larger file only hurts the visitor's own tab; the cap stops accidental
   *  multi-GB drops from freezing it. Pass a smaller value for tools with
   *  tighter limits. */
  maxSizeBytes = 100 * 1024 * 1024,
}: {
  id: string;
  accept: string;
  label: string;
  hint?: string;
  onFile?: (file: File) => void;
  multiple?: boolean;
  onFiles?: (files: File[]) => void;
  replace?: boolean;
  dropLabel?: string;
  maxSizeBytes?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [sizeError, setSizeError] = useState<string | null>(null);

  function deliver(files: File[]) {
    const oversized = files.filter((f) => f.size > maxSizeBytes);
    if (oversized.length > 0) {
      const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
      setSizeError(
        `${oversized[0].name} is larger than the ${maxMb} MB limit for this tool — choose a smaller file.`,
      );
      return;
    }
    setSizeError(null);
    const usable = files.filter((f) => f.size > 0 || f.type !== "");
    if (usable.length === 0) return;
    if (multiple) {
      onFiles?.(usable);
      if (replace) setFileName(usable.length === 1 ? usable[0].name : `${usable.length} files`);
      else setFileName((prev) => (prev ? `${prev} +${usable.length}` : `${usable.length} files`));
    } else {
      setFileName(usable[0].name);
      onFile?.(usable[0]);
    }
  }

  function handle(file: File | undefined) {
    if (file) deliver([file]);
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div
        className={`uploadZone${dragging ? " uploadZoneDrag" : ""}`}
        role="button"
        tabIndex={0}
        aria-label={fileName ? `${label}: ${fileName}` : label}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          deliver(Array.from(e.dataTransfer.files ?? []));
        }}
        onPaste={(e) => {
          const files = Array.from(e.clipboardData?.files ?? []);
          if (files.length > 0) {
            e.preventDefault();
            deliver(files);
          }
        }}
      >
        <span className="uploadIcon" aria-hidden="true">
          <Icon name="upload" size={22} />
        </span>
        <span className="uploadText">
          <strong>{fileName ?? dropLabel}</strong>
          <small>
            {multiple ? "or drag & drop / paste files here" : "or drag & drop / paste it here"}
            {hint ? ` — ${hint}` : ""}
          </small>
        </span>
      </div>
      {/* Kept outside the role="button" zone: a focusable control nested inside
          another control is an accessibility error. The visible <label> above
          names it, and the zone forwards clicks and Enter/Space to it. */}
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          deliver(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {sizeError && (
        <p className="errorText" role="alert">
          {sizeError}
        </p>
      )}
    </div>
  );
}
