"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { downloadBlob } from "../shared/canvas";
import { mergeTexts, type MergeSeparator } from "@/lib/tools/zipfiles.logic";
import { CopyButton, DualPane, SegmentedControl, StatCard } from "../shared/Workbench";

/** Characters shown in the preview textarea; the download is never truncated. */
const PREVIEW_CHARS = 100000;

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function formatBytes(bytes: number): string {
  return bytes < 1024 ? `${bytes.toLocaleString()} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

/**
 * Text File Merger — joins any number of text files in the chosen order
 * with a newline, a blank line or a custom separator. Files are read with
 * the File API locally; nothing is uploaded.
 */
export function TextFileMerger() {
  const [items, setItems] = useState<{ file: File; name: string; text: string }[]>([]);
  const [separator, setSeparator] = useState<MergeSeparator>("newline");
  const [custom, setCustom] = useState("; ");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const inputChars = items.reduce((sum, it) => sum + it.text.length, 0);
  const inputBytes = items.reduce((sum, it) => sum + byteLength(it.text), 0);
  const resultLines = preview === null || preview === "" ? 0 : preview.split("\n").length;
  const separatorLabel =
    separator === "newline"
      ? "New line"
      : separator === "blank"
        ? "Blank line"
        : `Custom: ${custom === "" ? "(empty)" : custom}`;

  /** Any change to the inputs makes an existing preview stale. */
  function invalidate() {
    setPreview(null);
    setError(null);
  }

  async function addFiles(list: File[]) {
    setError(null);
    setPreview(null);
    for (const f of list) {
      const text = await f.text();
      setItems((prev) => [...prev, { file: f, name: f.name, text }]);
    }
  }

  function move(i: number, dir: -1 | 1) {
    setItems((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    invalidate();
  }

  function removeAt(i: number) {
    setItems((prev) => prev.filter((_, x) => x !== i));
    invalidate();
  }

  function clearAll() {
    setItems([]);
    invalidate();
  }

  const merged = () => {
    try {
      const text = mergeTexts(items.map((it) => it.text), separator, custom);
      setError(null);
      return text;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Merge failed.");
      return "";
    }
  };

  function run() {
    const text = merged();
    if (text !== "") {
      setPreview(text);
      return;
    }
    setError((prev) => prev ?? "Nothing to merge. Every selected file is empty.");
  }

  function download() {
    downloadBlob(new Blob([preview ?? ""], { type: "text/plain;charset=utf-8" }), "merged.txt");
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Text file merger actions">
        <div className="wbGroup">
          <span className="wbLabel">Separator</span>
          <SegmentedControl<MergeSeparator>
            ariaLabel="Separator between files"
            value={separator}
            onChange={(next) => {
              setSeparator(next);
              invalidate();
            }}
            options={[
              { value: "newline", label: "New line" },
              { value: "blank", label: "Blank line" },
              { value: "custom", label: "Custom" },
            ]}
          />
        </div>

        {separator === "custom" && (
          <div className="wbGroup">
            <div className="flex flex-col gap-1">
              <label htmlFor="tfm-custom" className="text-[0.82rem] font-semibold text-ink">
                Custom separator
              </label>
              <input
                id="tfm-custom"
                className="input h-8 w-40 py-1 font-mono text-[0.78rem]"
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value);
                  invalidate();
                }}
                placeholder="; "
                spellCheck={false}
              />
            </div>
          </div>
        )}

        <div className="wbGroup">
          <span className="wbLabel">Actions</span>
          <button
            type="button"
            className="wbBtn wbBtnPrimary"
            onClick={run}
            disabled={items.length === 0}
          >
            <Icon name="alignLeft" size={15} /> Merge {items.length} file{items.length === 1 ? "" : "s"}
          </button>
          <button type="button" className="wbBtn" onClick={download} disabled={preview === null}>
            <Icon name="fileText" size={15} /> Download merged.txt
          </button>
          <CopyButton text={preview ?? ""} label="Copy all" />
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={clearAll}
            disabled={items.length === 0}
          >
            <Icon name="close" size={15} /> Clear files
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">
          {items.length} file{items.length === 1 ? "" : "s"} queued
        </span>
        <span className="wbChip">{separatorLabel}</span>
        {items.length > 0 && (
          <span className="wbChip">
            {inputChars.toLocaleString()} input characters · {formatBytes(inputBytes)}
          </span>
        )}
        {error ? (
          <span className="wbChip wbChipBad">Not merged</span>
        ) : preview === null ? (
          <span className="wbChip wbChipWarn">Not merged yet</span>
        ) : (
          <>
            <span className="wbChip wbChipOk">Merged locally</span>
            <span className="wbChip">{preview.length.toLocaleString()} characters out</span>
            {preview.length > PREVIEW_CHARS && (
              <span className="wbChip wbChipWarn">Preview truncated</span>
            )}
          </>
        )}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      {items.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-3">
          <StatCard
            label="Files"
            value={items.length.toLocaleString()}
            hint="joined in list order, top to bottom"
          />
          <StatCard
            label="Input characters"
            value={inputChars.toLocaleString()}
            hint={`${formatBytes(inputBytes)} of text read from disk`}
          />
          <StatCard
            emphasis
            label="Merged characters"
            value={preview === null ? "—" : preview.length.toLocaleString()}
            hint={
              preview === null
                ? "press Merge to build the result"
                : `${resultLines.toLocaleString()} lines · ${formatBytes(byteLength(preview))}`
            }
          />
        </div>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="fileText" size={14} /> Files in merge order
          </>
        }
        rightTitle={
          <>
            <Icon name="alignLeft" size={14} /> Merged text
          </>
        }
        leftHint={
          items.length === 0 ? "none added" : `${items.length} files · ${formatBytes(inputBytes)}`
        }
        rightHint={
          preview === null ? "not merged yet" : `${preview.length.toLocaleString()} characters`
        }
        left={
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <FileUpload
              id="tfm-files"
              accept=".txt,.md,.csv,.log,.json,text/*"
              label="Add text files"
              hint="each pick or drop appends; reorder below"
              multiple
              replace={false}
              onFiles={addFiles}
            />

            {items.length === 0 ? (
              <div className="wbEmpty">
                <Icon name="fileText" size={22} />
                <span>Add text files. Each pick appends to the end of the list.</span>
              </div>
            ) : (
              <ol className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line bg-canvas">
                {items.map((it, i) => (
                  <li
                    key={`${it.name}-${i}`}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <span
                      className="min-w-0 truncate text-sm font-medium text-primary"
                      title={`${it.name} — ${it.text.length.toLocaleString()} characters`}
                    >
                      <span className="tabular-nums text-muted">{i + 1}.</span> {it.name}
                      <span className="text-muted"> · {it.text.length.toLocaleString()} chars</span>
                    </span>
                    <span className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        className="wbIconBtn"
                        aria-label={`Move ${it.name} up`}
                        title="Move up"
                        onClick={() => move(i, -1)}
                        disabled={i === 0}
                      >
                        <Icon name="chevronDown" size={14} className="rotate-180" />
                      </button>
                      <button
                        type="button"
                        className="wbIconBtn"
                        aria-label={`Move ${it.name} down`}
                        title="Move down"
                        onClick={() => move(i, 1)}
                        disabled={i === items.length - 1}
                      >
                        <Icon name="chevronDown" size={14} />
                      </button>
                      <button
                        type="button"
                        className="wbIconBtn"
                        aria-label={`Remove ${it.name}`}
                        title={`Remove ${it.name}`}
                        onClick={() => removeAt(i)}
                      >
                        <Icon name="close" size={14} />
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
            )}

            <p className="text-[0.74rem] leading-snug text-muted">
              Order runs top to bottom. Every file has its leading and trailing whitespace trimmed
              before the separator is inserted.
            </p>
          </div>
        }
        right={
          <div className="wbPaneBody flex flex-col">
            {preview === null ? (
              <div className="wbEmpty min-h-[320px] justify-center">
                <Icon name="alignLeft" size={22} />
                <span>
                  Press Merge to join the files in this order; the result appears here and can be
                  downloaded as merged.txt.
                </span>
              </div>
            ) : (
              <>
                <label htmlFor="tfm-out" className="sr-only">
                  Merged text
                </label>
                <textarea
                  id="tfm-out"
                  className="wbArea"
                  readOnly
                  value={preview.slice(0, PREVIEW_CHARS)}
                  aria-live="polite"
                />
                {preview.length > PREVIEW_CHARS && (
                  <p className="border-t border-line px-3 py-2 text-[0.74rem] leading-snug text-muted">
                    Preview shows the first {PREVIEW_CHARS.toLocaleString()} of{" "}
                    {preview.length.toLocaleString()} characters. The download and copy include
                    everything.
                  </p>
                )}
              </>
            )}
          </div>
        }
      />

      <p className="wbHint">
        Files are read in this tab with the File API. Nothing is uploaded. The separator is placed
        between files only, so it never appears after the last one. Because each file is trimmed at
        both ends, intentional blank lines at the start or end of a file are dropped. Changing the
        file list or separator clears the preview, so press Merge again after editing.
      </p>
    </div>
  );
}
