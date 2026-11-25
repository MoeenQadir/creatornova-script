"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "@/components/tools/shared/FileUpload";
import { MeterBar, StatCard } from "@/components/tools/shared/Workbench";
import { downloadBlob } from "@/components/tools/shared/canvas";
import { formatBytes } from "@/lib/tools/imagekit.logic";

/**
 * LocalRunner — the in-browser counterpart of JobRunner. Same flow
 * (choose a file → processing → download) but the file never leaves the
 * device: `process` runs here, in the visitor's tab, usually through a
 * WebAssembly module. Used by tools that previously needed a server.
 */

export type LocalProcessContext = {
  password: string;
  option: string;
  /** Report progress 0-100 with an optional status line. */
  progress: (percent: number, message?: string) => void;
};

export type LocalProcessResult = {
  bytes: Uint8Array;
  filename: string;
  mime: string;
  /** Extra line shown under the result (e.g. "12 pages, 3 minutes"). */
  note?: string;
};

type Phase = "idle" | "processing" | "done" | "failed";

export function LocalRunner({
  id,
  accept,
  label,
  hint,
  outputLabel = "Download result",
  maxSizeBytes = 100 * 1024 * 1024,
  passwordLabel,
  passwordHint,
  passwordOptional = false,
  runLabel = "Start",
  optionLabel,
  options,
  defaultOption,
  process: processFile,
  multiple = false,
  maxFiles = 10,
  processMany,
}: {
  id: string;
  accept: string;
  label: string;
  hint?: string;
  outputLabel?: string;
  maxSizeBytes?: number;
  passwordLabel?: string;
  passwordHint?: string;
  passwordOptional?: boolean;
  /** Button text for starting a run when the file is waiting for a password, or for a retry. */
  runLabel?: string;
  /** Optional <select> (for example the OCR language). */
  optionLabel?: string;
  options?: { value: string; label: string }[];
  defaultOption?: string;
  /** Single-file processor (used unless `multiple`). */
  process?: (file: File, ctx: LocalProcessContext) => Promise<LocalProcessResult>;
  /** Multi-file mode: pick up to `maxFiles` files, get ONE result (for example a .zip). */
  multiple?: boolean;
  maxFiles?: number;
  processMany?: (files: File[], ctx: LocalProcessContext) => Promise<LocalProcessResult>;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LocalProcessResult | null>(null);
  const [inputName, setInputName] = useState("");
  const [inputSize, setInputSize] = useState(0);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  /** Files picked before the required password was typed: kept so nobody has to pick them again. */
  const [pending, setPending] = useState<File[] | null>(null);
  const lastFiles = useRef<File[] | null>(null);
  const [option, setOption] = useState(defaultOption ?? options?.[0]?.value ?? "");
  const [percent, setPercent] = useState(0);
  const [message, setMessage] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const runId = useRef(0);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  const busy = phase === "processing";
  const canRetry = phase === "failed" && passwordLabel !== undefined && lastFiles.current !== null;

  async function start(files: File[]) {
    if (files.length > maxFiles) {
      setError(`Choose at most ${maxFiles} files at a time — you picked ${files.length}.`);
      setPhase("failed");
      return;
    }
    const file = files[0];
    if (passwordLabel && !password && !passwordOptional) {
      // Hold the file and wait for the password instead of failing.
      setPending(files);
      setError(null);
      setResult(null);
      setInputName(files.length > 1 ? `${files.length} files` : file.name);
      setInputSize(files.reduce((sum, f) => sum + f.size, 0));
      setPhase("idle");
      return;
    }
    setPending(null);
    lastFiles.current = files;
    const mine = ++runId.current;
    setError(null);
    setResult(null);
    setInputName(files.length > 1 ? `${files.length} files` : file.name);
    setInputSize(files.reduce((sum, f) => sum + f.size, 0));
    setPercent(2);
    setMessage("Starting…");
    setElapsed(0);
    setPhase("processing");
    const began = Date.now();
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => setElapsed(Math.floor((Date.now() - began) / 1000)), 500);
    try {
      const ctx: LocalProcessContext = {
        password,
        option,
        progress: (p, m) => {
          if (runId.current !== mine) return;
          setPercent(Math.max(0, Math.min(100, p)));
          if (m) setMessage(m);
        },
      };
      const out = multiple && processMany ? await processMany(files, ctx) : await processFile!(file, ctx);
      if (runId.current !== mine) return;
      setResult(out);
      setPercent(100);
      setPhase("done");
    } catch (err) {
      if (runId.current !== mine) return;
      setError(err instanceof Error ? err.message : "The file could not be processed.");
      setPhase("failed");
    } finally {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    }
  }

  function reset() {
    runId.current++;
    setPending(null);
    lastFiles.current = null;
    setPhase("idle");
    setError(null);
    setResult(null);
    setPercent(0);
    setMessage("");
    setInputName("");
    setInputSize(0);
  }

  function download() {
    if (!result) return;
    downloadBlob(new Blob([result.bytes as BlobPart], { type: result.mime }), result.filename);
  }

  const chipClass = phase === "done" ? "wbChipOk" : phase === "failed" ? "wbChipBad" : "";
  const chipText =
    phase === "processing" ? "Processing" : phase === "done" ? "Finished" : phase === "failed" ? "Failed" : "Ready";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Processing actions">
        <div className="wbGroup">
          <span className="wbLabel">Status</span>
          <span className={`wbChip ${chipClass}`}>{chipText}</span>
          {busy && <span className="wbChip">{elapsed}s elapsed</span>}
          <span className="wbChip wbChipOk">runs in your browser</span>
        </div>
        <div className="wbGroup">
          {pending && (
            <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void start(pending)} disabled={!password}>
              <Icon name="bolt" size={15} /> {runLabel}
            </button>
          )}
          {phase === "done" && result && (
            <button type="button" className="wbBtn wbBtnPrimary" onClick={download}>
              <Icon name="file" size={15} /> {outputLabel}
            </button>
          )}
          {(phase === "done" || phase === "failed") && (
            <button type="button" className="wbBtn" onClick={reset}>
              <Icon name="swap" size={15} /> {multiple ? "Convert more files" : "Process another file"}
            </button>
          )}
        </div>
      </div>

      {busy && <MeterBar value={percent} tone="action" label={message || "Processing…"} showValue />}

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="upload" size={14} /> Your file
            </span>
            <span className="wbHint">up to {formatBytes(maxSizeBytes)}</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {passwordLabel && (
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-password`} className="text-[0.82rem] font-semibold text-ink">
                  {passwordLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    id={`${id}-password`}
                    className="input min-w-0 flex-1"
                    type={showPassword ? "text" : "password"}
                    autoComplete="off"
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || !password) return;
                      if (pending) void start(pending);
                      else if (canRetry && lastFiles.current) void start(lastFiles.current);
                    }}
                    placeholder="Enter a password"
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="wbBtn shrink-0"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-pressed={showPassword}
                    aria-controls={`${id}-password`}
                  >
                    <Icon name="eye" size={15} /> {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {passwordHint && <p className="text-[0.74rem] leading-snug text-muted">{passwordHint}</p>}
              </div>
            )}
            {options && options.length > 0 && (
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-option`} className="text-[0.82rem] font-semibold text-ink">
                  {optionLabel}
                </label>
                <select
                  id={`${id}-option`}
                  className="input"
                  value={option}
                  onChange={(e) => setOption(e.target.value)}
                  disabled={busy}
                >
                  {options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <FileUpload
              id={id}
              accept={accept}
              label={label}
              hint={hint}
              maxSizeBytes={maxSizeBytes}
              multiple={multiple}
              onFile={(file) => void start([file])}
              onFiles={(files) => void start(files)}
            />
            <div className="rounded-lg border border-line bg-canvas p-2.5">
              <div className="flex items-start gap-2">
                <Icon name="shield" size={15} />
                <p className="m-0 text-[0.76rem] leading-snug text-muted">
                  Private by design: this tool runs entirely in your browser. Your file is never uploaded and
                  never leaves your device.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="activity" size={14} /> Result
            </span>
            <span className="wbHint">live status</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {phase === "idle" && pending && (
              <div className="flex flex-col gap-2 rounded-lg border border-action/40 bg-action/5 p-2.5" role="status">
                <div className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">File loaded</div>
                <p className="m-0 text-[0.84rem] leading-snug text-ink">
                  <strong>{inputName}</strong> ({formatBytes(inputSize)}) is ready. Type the password on the left, then press {runLabel}.
                </p>
                <button type="button" className="wbBtn wbBtnPrimary self-start" onClick={() => void start(pending)} disabled={!password}>
                  <Icon name="bolt" size={15} /> {runLabel}
                </button>
              </div>
            )}
            {phase === "idle" && !pending && !error && (
              <div className="wbEmpty">
                <Icon name="upload" size={22} />
                <span>{multiple ? "Choose your files on the left to start." : "Choose a file on the left to start."} The finished file downloads from this panel.</span>
              </div>
            )}
            {phase === "processing" && (
              <div className="rounded-lg border border-action/40 bg-action/5 p-2.5 text-[0.82rem] text-ink" role="status">
                {message || "Processing…"} ({inputName})
              </div>
            )}
            {phase === "done" && result && (
              <div className="flex flex-col gap-2">
                <div className="rounded-lg border border-success/40 bg-success/5 p-2.5">
                  <div className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">Ready</div>
                  <div className="text-[0.88rem] font-semibold text-ink">
                    Your file is ready to download.
                  </div>
                  {result.note && <p className="m-0 mt-1 text-[0.78rem] text-muted">{result.note}</p>}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <StatCard label="Original" value={formatBytes(inputSize)} hint={inputName} />
                  <StatCard label="Result" value={formatBytes(result.bytes.byteLength)} hint={result.filename} />
                </div>
              </div>
            )}
            {phase === "failed" && (
              <div className="rounded-lg border border-danger/40 bg-danger/5 p-2.5">
                <div className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">Not processed</div>
                <p className="m-0 mt-1 text-[0.8rem] leading-snug text-ink">
                  {error ?? "The file could not be processed. Try again with a different file."}
                </p>
                {canRetry && lastFiles.current && (
                  <button
                    type="button"
                    className="wbBtn mt-2"
                    onClick={() => lastFiles.current && void start(lastFiles.current)}
                    disabled={!password && !passwordOptional}
                  >
                    <Icon name="swap" size={15} /> Try again with the same file
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
