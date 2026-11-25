"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icons";
import type { IconName } from "@/lib/tools/iconNames";
import { FileUpload } from "./FileUpload";
import { downloadBlob } from "./canvas";
import { CopyButton, DualPane, SegmentedControl, StatCard } from "./Workbench";

/**
 * Shared two-pane "paste text, get converted text" workspace. A tool supplies
 * one or more modes (each with an async `run`), optional select options, and
 * sample input. The component handles debouncing, errors, stale results,
 * file open, copy and download, so each converter stays a thin wrapper.
 */

export interface TransformMode {
  id: string;
  label: string;
  inLabel: string;
  outLabel: string;
  inIcon?: IconName;
  outIcon?: IconName;
  sample: string;
  placeholder?: string;
  /** Download file name for the output. */
  outFile: string;
  outMime: string;
  /** Extensions accepted by "open a file". */
  accept?: string;
  run: (input: string, options: Record<string, string>) => string | Promise<string>;
}

export interface TransformOption {
  key: string;
  label: string;
  initial: string;
  choices: Array<{ value: string; label: string }>;
  /** Only show the option for these mode ids. */
  modes?: string[];
}

export function TextTransform({
  name,
  idPrefix,
  modes,
  options = [],
  footnote,
  emptyHint,
}: {
  name: string;
  idPrefix: string;
  modes: TransformMode[];
  options?: TransformOption[];
  footnote?: ReactNode;
  emptyHint?: string;
}) {
  const [modeId, setModeId] = useState(modes[0].id);
  // Start with the first mode's example so the result is visible on arrival.
  const [text, setText] = useState(modes[0].sample);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(options.map((o) => [o.key, o.initial])));
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useRef(0);

  const mode = modes.find((m) => m.id === modeId) ?? modes[0];
  const shownOptions = options.filter((o) => !o.modes || o.modes.includes(mode.id));

  useEffect(() => {
    if (text.trim() === "") {
      run.current++;
      setOutput("");
      setError(null);
      setBusy(false);
      return;
    }
    const mine = ++run.current;
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const out = await mode.run(text, values);
        if (run.current !== mine) return;
        setOutput(out);
        setError(null);
      } catch (e) {
        if (run.current !== mine) return;
        setOutput("");
        setError(e instanceof Error ? e.message : "Conversion failed.");
      } finally {
        if (run.current === mine) setBusy(false);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [text, mode, values]);

  const bytesIn = useMemo(() => new TextEncoder().encode(text).length, [text]);
  const bytesOut = useMemo(() => new TextEncoder().encode(output).length, [output]);
  const linesOut = output === "" ? 0 : output.split("\n").length;

  function switchMode(id: string) {
    const next = modes.find((m) => m.id === id);
    // An untouched example belongs to the old direction, so show the new direction's example instead.
    if (next && (text === "" || text === mode.sample)) setText(next.sample);
    setModeId(id);
    setError(null);
    setOutput("");
  }

  async function loadFile(file: File) {
    setText(await file.text());
  }

  const ratio = bytesIn > 0 && output ? Math.round((bytesOut / bytesIn) * 100) : null;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label={`${name} actions`}>
        {modes.length > 1 && (
          <div className="wbGroup">
            <span className="wbLabel">Direction</span>
            <SegmentedControl ariaLabel="Conversion direction" value={modeId} onChange={switchMode} options={modes.map((m) => ({ value: m.id, label: m.label }))} />
          </div>
        )}
        {shownOptions.map((o) => (
          <div className="wbGroup" key={o.key}>
            <label htmlFor={`${idPrefix}-${o.key}`} className="wbLabel">
              {o.label}
            </label>
            <select id={`${idPrefix}-${o.key}`} className="input" value={values[o.key]} onChange={(e) => setValues((v) => ({ ...v, [o.key]: e.target.value }))}>
              {o.choices.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        ))}
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setText(mode.sample)}>
            <Icon name="fileText" size={15} /> Example
          </button>
          <CopyButton text={output} label="Copy output" />
          <button type="button" className="wbBtn" onClick={() => downloadBlob(new Blob([output], { type: mode.outMime }), mode.outFile)} disabled={!output}>
            <Icon name="fileText" size={15} /> Download
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setText("")} disabled={text === ""}>
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        {error ? (
          <span className="wbChip wbChipBad">✕ Could not convert</span>
        ) : output ? (
          <span className="wbChip wbChipOk">✓ Converted</span>
        ) : busy ? (
          <span className="wbChip">Converting…</span>
        ) : (
          <span className="wbChip">Waiting for input</span>
        )}
        {text !== "" && <span className="wbChip">{bytesIn.toLocaleString()} bytes in</span>}
        {output && <span className="wbChip">{bytesOut.toLocaleString()} bytes out</span>}
        {output && <span className="wbChip">{linesOut.toLocaleString()} lines</span>}
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-3" role="alert">
          <strong className="text-[0.88rem] text-danger">This input cannot be converted</strong>
          <p className="mt-1 break-words font-mono text-[0.8rem] leading-relaxed text-ink">{error}</p>
        </div>
      )}

      {output && (
        <div className="grid gap-2 sm:grid-cols-3">
          <StatCard emphasis label="Output size" value={`${bytesOut.toLocaleString()} B`} hint={`${bytesIn.toLocaleString()} B in`} />
          <StatCard label="Output lines" value={linesOut.toLocaleString()} />
          <StatCard label="Output vs input" value={ratio === null ? "—" : `${ratio}%`} hint="size of the result compared with the input" />
        </div>
      )}

      <FileUpload id={`${idPrefix}-file`} accept={mode.accept ?? ".txt"} label="Open a file" hint="or paste below" onFile={(f) => void loadFile(f)} />

      <DualPane
        leftTitle={
          <>
            <Icon name={mode.inIcon ?? "fileText"} size={14} /> {mode.inLabel}
          </>
        }
        rightTitle={
          <>
            <Icon name={mode.outIcon ?? "code"} size={14} /> {mode.outLabel}
          </>
        }
        leftHint={text === "" ? "paste or open a file" : `${bytesIn.toLocaleString()} bytes`}
        rightHint={output ? `${linesOut.toLocaleString()} lines` : "—"}
        rightActions={output ? <CopyButton text={output} label="Copy" /> : undefined}
        left={
          <div className="wbPaneBody">
            <textarea id={`${idPrefix}-text`} className="wbArea" spellCheck={false} aria-label={mode.inLabel} placeholder={mode.placeholder} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        }
        right={
          <div className="wbPaneBody">
            {output ? (
              <pre className="wbCode" aria-label={mode.outLabel} aria-live="polite">
                {output}
              </pre>
            ) : (
              <div className="wbEmpty">
                <Icon name="code" size={22} />
                <span>{error ? "Fix the problem above and the result appears here." : (emptyHint ?? "Paste your input on the left and the result appears here.")}</span>
              </div>
            )}
          </div>
        }
      />

      {footnote && <p className="wbHint">{footnote}</p>}
    </div>
  );
}
