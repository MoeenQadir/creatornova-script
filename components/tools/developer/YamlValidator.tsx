"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { formatYaml, pointAtColumn, validateYaml, type YamlReport } from "@/lib/tools/yamlvalidate.logic";
import { CopyButton, DualPane, StatCard } from "../shared/Workbench";

const GOOD = `# docker-compose style example
services:
  web:
    image: nginx:1.27
    ports:
      - "80:80"
    environment:
      - MODE=production
  db:
    image: postgres:16
    volumes:
      - data:/var/lib/postgresql/data
volumes:
  data: {}
`;

const BAD = `services:
  web:
    image: nginx:1.27
    ports: [80, 443
    image: nginx:latest
  db:
\timage: postgres:16
`;

const KIND_LABEL: Record<NonNullable<YamlReport["topLevel"]>, string> = {
  mapping: "Mapping (key: value pairs)",
  sequence: "Sequence (a list)",
  scalar: "Single value",
  null: "Empty document",
};

export function YamlValidator() {
  const [text, setText] = useState(GOOD);
  const [report, setReport] = useState<YamlReport | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [indent, setIndent] = useState("2");
  const [sortKeys, setSortKeys] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [previous, setPrevious] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(() => {
      validateYaml(text)
        .then((r) => {
          if (cancelled) return;
          setReport(r);
          setFailure(null);
        })
        .catch((e: unknown) => {
          if (cancelled) return;
          setReport(null);
          setFailure(e instanceof Error ? e.message : "The YAML could not be checked.");
        });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [text]);

  async function format() {
    setMessage(null);
    try {
      const out = await formatYaml(text, { indent: Number(indent), sortKeys });
      if (out === text) {
        setMessage("Already tidy. Nothing changed.");
        return;
      }
      setPrevious(text);
      setText(out);
      setMessage("Formatted.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "The YAML could not be formatted.");
    }
  }

  function goTo(line: number | null, column: number | null) {
    const el = area.current;
    if (!el || line === null) return;
    const lines = text.split("\n");
    let offset = 0;
    for (let i = 0; i < line - 1 && i < lines.length; i++) offset += lines[i].length + 1;
    offset += Math.max(0, (column ?? 1) - 1);
    el.focus();
    el.setSelectionRange(offset, Math.min(text.length, offset + 1));
  }

  const errors = report ? report.issues.filter((i) => i.severity === "error") : [];
  const warnings = report ? report.issues.filter((i) => i.severity === "warning") : [];

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="YAML validator options">
        <div className="wbGroup">
          <span className="wbLabel">Example</span>
          <button type="button" className="wbBtn" onClick={() => { setText(GOOD); setMessage(null); }}>
            <Icon name="check" size={15} /> Valid
          </button>
          <button type="button" className="wbBtn" onClick={() => { setText(BAD); setMessage(null); }}>
            With errors
          </button>
        </div>
        <div className="wbGroup">
          <label htmlFor="yv-indent" className="wbLabel">
            Indent
          </label>
          <select id="yv-indent" className="input" value={indent} onChange={(e) => setIndent(e.target.value)}>
            <option value="2">2 spaces</option>
            <option value="4">4 spaces</option>
          </select>
          <label className="wbSwitch">
            <input type="checkbox" checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} /> Sort keys
          </label>
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void format()} disabled={text.trim() === "" || (report !== null && !report.valid)}>
            <Icon name="alignLeft" size={15} /> Format
          </button>
          <button type="button" className="wbBtn" onClick={() => { if (previous !== null) { setText(previous); setPrevious(null); setMessage("Formatting undone."); } }} disabled={previous === null}>
            Undo format
          </button>
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => { setText(""); setPrevious(null); setMessage(null); }} disabled={text === ""}>
            Clear
          </button>
          <CopyButton text={text} label="Copy YAML" />
        </div>
      </div>

      <div className="wbChips" aria-live="polite">
        {failure ? (
          <span className="wbChip wbChipBad">Cannot check</span>
        ) : !report ? (
          <span className="wbChip">Checking…</span>
        ) : report.empty ? (
          <span className="wbChip">Nothing to check</span>
        ) : report.valid ? (
          <span className="wbChip wbChipOk">Valid YAML</span>
        ) : (
          <span className="wbChip wbChipBad">
            {errors.length} error{errors.length === 1 ? "" : "s"}
          </span>
        )}
        {report && !report.empty && report.valid && warnings.length > 0 && (
          <span className="wbChip wbChipWarn">
            {warnings.length} warning{warnings.length === 1 ? "" : "s"}
          </span>
        )}
        {message && <span className="wbChip">{message}</span>}
      </div>

      {failure && (
        <p className="text-[0.85rem] font-semibold text-danger" role="alert">
          {failure}
        </p>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name="code" size={14} /> YAML
          </>
        }
        leftActions={<span className="wbHint">{text === "" ? "0 lines" : `${text.split("\n").length} lines`}</span>}
        rightTitle={
          <>
            <Icon name="shield" size={14} /> Result
          </>
        }
        left={<textarea ref={area} id="yv-input" className="wbArea" rows={16} spellCheck={false} aria-label="YAML to check" placeholder="Paste YAML here…" value={text} onChange={(e) => { setText(e.target.value); setMessage(null); }} />}
        right={
          report && !report.empty ? (
            <div className="wbPaneBody flex flex-col gap-3 p-3">
              {report.valid ? (
                <p className="text-[0.9rem] font-semibold text-success">No syntax errors found.</p>
              ) : (
                <p className="text-[0.85rem] text-muted">Fix the first error first. Later ones are often caused by it.</p>
              )}
              {report.issues.length > 0 && (
                <ul className="flex flex-col gap-2" aria-label="Problems found">
                  {report.issues.map((issue, i) => {
                    const where = issue.line !== null && issue.column !== null ? pointAtColumn(text, issue.line, issue.column) : null;
                    return (
                      <li key={`${issue.code}-${i}`} className="rounded-lg border border-line bg-canvas p-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={issue.severity === "error" ? "wbChip wbChipBad" : "wbChip wbChipWarn"}>{issue.severity}</span>
                          {issue.line !== null ? (
                            <button type="button" className="wbBtn" onClick={() => goTo(issue.line, issue.column)} aria-label={`Go to line ${issue.line}`}>
                              Line {issue.line}
                              {issue.column !== null ? `, column ${issue.column}` : ""}
                            </button>
                          ) : (
                            <span className="wbHint">no position</span>
                          )}
                          {report.documents > 1 && <span className="wbHint">document {issue.document}</span>}
                        </div>
                        <p className="mt-1 text-[0.88rem] text-ink">{issue.message}</p>
                        {where && (
                          <pre className="mt-1 overflow-auto font-mono text-[0.75rem] leading-snug text-muted">
                            {where.text}
                            {"\n"}
                            {where.caret}
                          </pre>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {report.valid && (
                <div className="grid grid-cols-2 gap-2">
                  <StatCard label="Documents" value={report.documents} />
                  <StatCard label="Top level" value={report.topLevel ? KIND_LABEL[report.topLevel].split(" (")[0] : "—"} hint={report.topLevelCount !== null ? `${report.topLevelCount} ${report.topLevel === "mapping" ? "keys" : "items"}` : undefined} />
                </div>
              )}
            </div>
          ) : (
            <div className="wbEmpty">
              <Icon name="code" size={22} />
              <span>{report?.empty ? "There is only whitespace or comments, so there is nothing to check." : "Paste YAML to check its syntax."}</span>
            </div>
          )
        }
      />

      <p className="wbHint">
        This checks that the text is well-formed YAML: indentation, brackets, quotes, duplicate keys and references to anchors that do not exist. It does not know what your file is for, so it cannot tell if a Kubernetes, Docker Compose or CI file has the right fields. Formatting keeps comments and anchors, but rewrites spacing and quoting where the format allows. Nothing is uploaded.
      </p>
    </div>
  );
}
