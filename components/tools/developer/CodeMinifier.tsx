"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { cssMinify, jsMinify } from "@/lib/tools/minify.logic";
import { formatBytes } from "@/lib/tools/imagekit.logic";
import { CopyButton, DualPane, MeterBar, SegmentedControl, StatCard } from "../shared/Workbench";

export type MinifierKind = "css" | "js";

const SAMPLES: Record<MinifierKind, string> = {
  css: `/* Product card */
.card {
  padding: 1.25rem 2rem;
  border: 1px solid #d0d5dd;
  border-radius: 12px;
}

.card:hover {
  border-color: #2563eb;
  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.15);
}
`,
  js: `// Round a price for display
function formatPrice(value, currency) {
  const rounded = Math.round(value * 100) / 100;

  if (!currency) {
    return rounded.toString();
  }

  return currency + " " + rounded.toFixed(2);
}

const total = formatPrice(19.999, "USD");
console.log(total);
`,
};

interface MinifyResult {
  text: string;
  before: number;
  after: number;
}

export function CodeMinifier({ kind }: { kind: MinifierKind }) {
  const [lang, setLang] = useState<MinifierKind>(kind);
  const [input, setInput] = useState("");

  const outcome = useMemo<{ result: MinifyResult | null; error: string | null }>(() => {
    if (input.trim() === "") return { result: null, error: null };
    try {
      if (lang === "css") {
        const r = cssMinify(input);
        return { result: { text: r.css, before: r.before, after: r.after }, error: null };
      }
      const r = jsMinify(input);
      return { result: { text: r.js, before: r.before, after: r.after }, error: null };
    } catch (e) {
      return { result: null, error: (e as Error).message };
    }
  }, [lang, input]);

  const result = outcome.result;
  const savedPct = result && result.before > 0 ? (1 - result.after / result.before) * 100 : 0;
  const label = lang === "css" ? "CSS" : "JavaScript";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Code minifier actions">
        <div className="wbGroup">
          <span className="wbLabel">Language</span>
          <SegmentedControl<MinifierKind>
            ariaLabel="Language"
            value={lang}
            onChange={setLang}
            options={[
              { value: "css", label: "CSS" },
              { value: "js", label: "JavaScript" },
            ]}
          />
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Actions</span>
          <button type="button" className="wbBtn" onClick={() => setInput(SAMPLES[lang])}>
            <Icon name="scissors" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <CopyButton text={result?.text ?? ""} label="Copy result" copiedLabel="Copied" />
        </div>
      </div>

      <div className="wbChips">
        {result ? (
          <span className="wbChip wbChipOk">✓ Minified {label}</span>
        ) : outcome.error ? (
          <span className="wbChip wbChipBad">✕ Couldn't minify</span>
        ) : (
          <span className="wbChip">Waiting for {label}</span>
        )}
        {result && (
          <>
            <span className="wbChip">
              {result.before.toLocaleString()} → {result.after.toLocaleString()} chars
            </span>
            <span className="wbChip wbChipOk">{savedPct.toFixed(1)}% smaller</span>
            <span className="wbChip">
              {formatBytes(new TextEncoder().encode(input).length)} →{" "}
              {formatBytes(new TextEncoder().encode(result.text).length)}
            </span>
          </>
        )}
        <span className="wbChip wbChipWarn">safe mode: strings never touched</span>
      </div>

      {outcome.error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {outcome.error}
        </p>
      )}

      {result && (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Characters before" value={result.before.toLocaleString()} hint={formatBytes(new TextEncoder().encode(input).length)} />
            <StatCard
              emphasis
              label="Characters after"
              value={result.after.toLocaleString()}
              hint={formatBytes(new TextEncoder().encode(result.text).length)}
            />
            <StatCard label="Saved" value={`${savedPct.toFixed(1)}%`} hint={`${Math.max(0, result.before - result.after).toLocaleString()} characters removed`} />
            <StatCard label="Lines after" value={result.text === "" ? "0" : result.text.split("\n").length.toLocaleString()} hint="Newlines kept where they affect behaviour" />
          </div>

          <MeterBar
            value={savedPct}
            tone={savedPct > 0 ? "success" : "action"}
            label="Characters saved"
            showValue
          />
        </>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="code" size={14} /> {label} in
          </>
        }
        rightTitle={
          <>
            <Icon name="minimize2" size={14} /> Minified out
          </>
        }
        leftHint={input === "" ? "empty" : formatBytes(new TextEncoder().encode(input).length)}
        rightHint={result ? formatBytes(new TextEncoder().encode(result.text).length) : "—"}
        rightActions={result ? <CopyButton text={result.text} label="Copy" /> : undefined}
        left={
          <div className="wbPaneBody">
            <textarea
              id={`cm-input-${lang}`}
              className="wbArea"
              spellCheck={false}
              aria-label={`${label} to minify`}
              placeholder={lang === "css" ? "Paste a stylesheet…" : "Paste JavaScript…"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        }
        right={
          <div className="wbPaneBody">
            {result ? (
              <pre className="wbCode break-all" aria-label={`Minified ${label}`} aria-live="polite">
                {result.text}
              </pre>
            ) : (
              <div className="wbEmpty">
                <Icon name="minimize2" size={22} />
                <span>
                  {input.trim() === ""
                    ? `Paste ${label} on the left to get a whitespace-light copy here.`
                    : "The minified output appears once the text is processed."}
                </span>
              </div>
            )}
          </div>
        }
      />

      <p className="wbHint">
        Safe mode: comments and redundant whitespace are removed, while the contents of strings, template literals and
        newlines that affect automatic semicolon insertion are preserved. This is not a parser-based minifier, so it never
        renames variables or rewrites syntax. Everything runs in this tab. Nothing is uploaded.
      </p>
    </div>
  );
}
