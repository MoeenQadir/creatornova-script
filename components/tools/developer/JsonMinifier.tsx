"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { minifyJson } from "@/lib/tools/json.logic";
import { formatBytes } from "@/lib/tools/imagekit.logic";
import { CopyButton, DualPane, MeterBar, StatCard } from "../shared/Workbench";

const SAMPLE = `{
  "name": "Acme",
  "version": "2.0.0",
  "browserFirst": true,
  "signupRequired": false,
  "categories": [
    "calculators",
    "text",
    "developer",
    "generators"
  ],
  "limits": {
    "maxUploadMb": 50,
    "retentionHours": 0
  }
}`;

interface MinifyOutcome {
  result: { minified: string; originalBytes: number; minifiedBytes: number } | null;
  error: string | null;
}

export function JsonMinifier() {
  const [input, setInput] = useState("");

  const outcome = useMemo<MinifyOutcome>(() => {
    if (input.trim() === "") return { result: null, error: null };
    try {
      return { result: minifyJson(input), error: null };
    } catch (e) {
      return { result: null, error: (e as Error).message };
    }
  }, [input]);

  const result = outcome.result;
  const pct =
    result && result.originalBytes > 0
      ? (1 - result.minifiedBytes / result.originalBytes) * 100
      : 0;
  const savedBytes = result ? Math.max(0, result.originalBytes - result.minifiedBytes) : 0;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="JSON minifier actions">
        <div className="wbGroup">
          <span className="wbLabel">Actions</span>
          <button type="button" className="wbBtn" onClick={() => setInput(SAMPLE)}>
            <Icon name="braces" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <CopyButton text={result?.minified ?? ""} label="Copy minified" copiedLabel="Copied" />
        </div>
      </div>

      <div className="wbChips">
        {result ? (
          <span className="wbChip wbChipOk">✓ Valid JSON</span>
        ) : outcome.error ? (
          <span className="wbChip wbChipBad">✕ Invalid JSON</span>
        ) : (
          <span className="wbChip">Waiting for JSON</span>
        )}
        {result && (
          <>
            <span className="wbChip">
              {formatBytes(result.originalBytes)} → {formatBytes(result.minifiedBytes)}
            </span>
            <span className="wbChip wbChipOk">{pct.toFixed(1)}% smaller</span>
            <span className="wbChip">{savedBytes.toLocaleString()} bytes removed</span>
            <span className="wbChip">{result.minified.length.toLocaleString()} characters</span>
          </>
        )}
        {outcome.error && <span className="wbChip wbChipBad">syntax error</span>}
      </div>

      {outcome.error && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-3" role="alert">
          <strong className="text-[0.88rem] text-danger">This JSON can't be minified</strong>
          <p className="mt-1 break-words font-mono text-[0.8rem] leading-relaxed text-ink">{outcome.error}</p>
          <p className="mt-1 text-[0.78rem] text-muted">
            Minifying needs valid JSON. Fix the parser error, then the compressed output appears instantly.
          </p>
        </div>
      )}

      {result && (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Original" value={formatBytes(result.originalBytes)} hint={`${result.originalBytes.toLocaleString()} bytes`} />
            <StatCard
              emphasis
              label="Minified"
              value={formatBytes(result.minifiedBytes)}
              hint={`${result.minifiedBytes.toLocaleString()} bytes, no whitespace`}
            />
            <StatCard label="Saved" value={`${pct.toFixed(1)}%`} hint={`${savedBytes.toLocaleString()} bytes removed`} />
            <StatCard label="Characters" value={result.minified.length.toLocaleString()} hint="After minification" />
          </div>

          <MeterBar
            value={pct}
            tone={pct > 0 ? "success" : "action"}
            label="Bytes saved by minifying"
            showValue
          />
        </>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="braces" size={14} /> JSON in
          </>
        }
        rightTitle={
          <>
            <Icon name="minimize2" size={14} /> Minified out
          </>
        }
        leftHint={input === "" ? "empty" : formatBytes(new TextEncoder().encode(input).length)}
        rightHint={result ? `${result.minified.length.toLocaleString()} chars` : "—"}
        rightActions={result ? <CopyButton text={result.minified} label="Copy" /> : undefined}
        left={
          <div className="wbPaneBody">
            <textarea
              id="jm-input"
              className="wbArea"
              spellCheck={false}
              aria-label="JSON to minify"
              placeholder={'{ "key": "value", "nested": { "a": 1 } }'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        }
        right={
          <div className="wbPaneBody">
            {result ? (
              <pre className="wbCode break-all" aria-label="Minified JSON" aria-live="polite">
                {result.minified}
              </pre>
            ) : (
              <div className="wbEmpty">
                <Icon name="minimize2" size={22} />
                <span>
                  {input.trim() === ""
                    ? "Paste JSON on the left and the one-line version appears here."
                    : "The minified output appears once the JSON parses."}
                </span>
              </div>
            )}
          </div>
        }
      />

      <p className="wbHint">
        Everything runs in this tab. Nothing is uploaded. Minifying parses and re-serialises the document, so duplicate
        keys collapse to the last value and numbers beyond 2^53 lose precision. Whitespace inside strings is preserved.
      </p>
    </div>
  );
}
