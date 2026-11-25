"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { CASE_STYLES, convertCase, isCaseMode, type CaseMode } from "@/lib/tools/case.logic";
import { CopyButton } from "../shared/Workbench";
import { downloadBlob } from "../shared/canvas";

const EXAMPLE =
  "the lord of the rings: a guide to middle-earth. i read it twice!\nuserFirstName\nmax retry count";

const STYLE_KEY = "tn-case-style";

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

function preview(text: string, max = 90): string {
  const line = text.replace(/\n+/g, " ⏎ ");
  return line.length > max ? `${line.slice(0, max)}…` : line;
}

export function CaseConverter() {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<CaseMode>("sentence");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STYLE_KEY);
      if (isCaseMode(saved)) setMode(saved);
    } catch {
      // Storage blocked: start on Sentence case.
    }
  }, []);

  function pick(next: CaseMode) {
    setMode(next);
    try {
      localStorage.setItem(STYLE_KEY, next);
    } catch {
      // Not remembered, still works.
    }
  }

  const output = useMemo(() => convertCase(input, mode), [input, mode]);
  const all = useMemo(
    () => (input.trim() === "" ? [] : CASE_STYLES.map((s) => ({ ...s, text: convertCase(input, s.key) }))),
    [input],
  );
  const words = useMemo(() => countWords(input), [input]);
  const lines = input === "" ? 0 : input.split("\n").length;
  const style = CASE_STYLES.find((m) => m.key === mode) ?? CASE_STYLES[0];

  const groups: { id: "writing" | "code"; title: string }[] = [
    { id: "writing", title: "For writing" },
    { id: "code", title: "For code and URLs" },
  ];

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Case conversion actions">
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setInput(EXAMPLE)}>
            <Icon name="type" size={15} /> Load example
          </button>
        </div>
        <div className="wbGroup">
          <CopyButton text={output} label="Copy result" />
          <button
            type="button"
            className="wbBtn"
            disabled={output === ""}
            onClick={() => downloadBlob(new Blob([output], { type: "text/plain;charset=utf-8" }), `${style.key}-case.txt`)}
          >
            <Icon name="download" size={15} /> Download .txt
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="caseSensitive" size={14} /> Pick a style
          </span>
          <span className="wbHint">{style.hint}</span>
        </div>
        <div className="grid gap-3 p-3 sm:grid-cols-2">
          {groups.map((g) => (
            <div key={g.id} className="min-w-0">
              <p className="wbLabel mb-1.5" id={`case-group-${g.id}`}>
                {g.title}
              </p>
              <div className="chipRow" role="group" aria-labelledby={`case-group-${g.id}`}>
                {CASE_STYLES.filter((s) => s.group === g.id).map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    className={`chip ${mode === s.key ? "chipActive" : ""}`}
                    aria-pressed={mode === s.key}
                    title={s.hint}
                    onClick={() => pick(s.key)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">{input.length.toLocaleString()} characters</span>
        <span className="wbChip">{words.toLocaleString()} words</span>
        <span className="wbChip">{lines.toLocaleString()} lines</span>
        {input !== "" && <span className="wbChip wbChipOk">Converted on your device</span>}
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="type" size={14} /> Your text
            </span>
            <span className="wbHint">{input.length.toLocaleString()} chars</span>
          </div>
          <div className="wbPaneBody">
            <label htmlFor="case-input" className="sr-only">
              Your text
            </label>
            <textarea
              id="case-input"
              className="wbArea"
              placeholder="Type or paste text here. The result updates as you type."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="caseSensitive" size={14} /> {style.label}
            </span>
            <CopyButton text={output} label="Copy" className="wbBtn" />
          </div>
          <div className="wbPaneBody">
            {output !== "" ? (
              <textarea id="case-output" className="wbArea" readOnly value={output} aria-label={`Text in ${style.label}`} />
            ) : (
              <div className="wbEmpty min-h-[320px] justify-center">
                <Icon name="caseSensitive" size={22} />
                <span>Your converted text appears here as you type.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {all.length > 0 && (
        <section className="wbPane" aria-labelledby="case-all-title">
          <div className="wbPaneHead">
            <h2 className="wbPaneTitle" id="case-all-title">
              <Icon name="alignLeft" size={14} /> Every style at once
            </h2>
            <span className="wbHint">Copy any line, or open it in the big box</span>
          </div>
          <ul className="divide-y divide-line">
            {all.map((s) => (
              <li key={s.key} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[0.72rem] font-semibold text-muted">{s.label}</p>
                  <p className="truncate font-mono text-[0.85rem] text-ink" title={s.text}>
                    {preview(s.text)}
                  </p>
                </div>
                <button
                  type="button"
                  className="wbBtn"
                  aria-pressed={mode === s.key}
                  aria-label={`Show ${s.label} in the result box`}
                  onClick={() => pick(s.key)}
                >
                  {mode === s.key ? "Shown" : "Open"}
                </button>
                <CopyButton text={s.text} label="" icon className="wbBtn" ariaLabel={`Copy ${s.label}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="wbHint">
        Everything runs in this tab and nothing is uploaded. Title Case follows headline style, so short words such as
        &ldquo;of&rdquo;, &ldquo;and&rdquo; and &ldquo;the&rdquo; stay small, and acronyms like NASA keep their capitals.
        The code styles split camelCase names too, so <code>userFirstName</code> becomes <code>user_first_name</code>,
        and they convert each line on its own.
      </p>
    </div>
  );
}
