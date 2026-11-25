"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { downloadBlob } from "../shared/canvas";

const SAMPLE = `{
  "name": "Acme",
  "version": "2.0.0",
  "browserFirst": true,
  "signupRequired": false,
  "categories": ["calculators", "text", "developer", "generators"],
  "limits": { "maxUploadMb": 50, "retentionHours": 0 },
  "owner": { "email": "contact@example.com", "country": null }
}`;

const MAX_CHARS = 5_000_000;
const MAX_TREE_NODES = 20_000;

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

/* ------------------------------------------------------------------ helpers */

function sortDeep(v: JsonValue): JsonValue {
  if (Array.isArray(v)) return v.map(sortDeep);
  if (v && typeof v === "object") {
    const out: { [k: string]: JsonValue } = {};
    for (const k of Object.keys(v).sort((a, b) => a.localeCompare(b))) out[k] = sortDeep(v[k]);
    return out;
  }
  return v;
}

interface Stats {
  nodes: number;
  keys: number;
  depth: number;
  objects: number;
  arrays: number;
  strings: number;
  numbers: number;
  booleans: number;
  nulls: number;
}

function collectStats(v: JsonValue): Stats {
  const s: Stats = { nodes: 0, keys: 0, depth: 0, objects: 0, arrays: 0, strings: 0, numbers: 0, booleans: 0, nulls: 0 };
  const walk = (node: JsonValue, depth: number) => {
    s.nodes += 1;
    if (depth > s.depth) s.depth = depth;
    if (Array.isArray(node)) {
      s.arrays += 1;
      node.forEach((child) => walk(child, depth + 1));
    } else if (node && typeof node === "object") {
      s.objects += 1;
      const entries = Object.entries(node);
      s.keys += entries.length;
      entries.forEach(([, child]) => walk(child, depth + 1));
    } else if (typeof node === "string") s.strings += 1;
    else if (typeof node === "number") s.numbers += 1;
    else if (typeof node === "boolean") s.booleans += 1;
    else s.nulls += 1;
  };
  walk(v, 1);
  return s;
}

interface ParseError {
  message: string;
  position: number | null;
  line: number | null;
  column: number | null;
  snippet: string;
  caret: number;
}

function describeError(raw: string, text: string): ParseError {
  const cleaned = raw
    .replace(/^JSON\.parse:\s*/i, "")
    .replace(/\s+in JSON at position \d+.*$/i, "")
    .replace(/\s*\(line \d+ column \d+\)$/i, "");
  const posMatch = raw.match(/position\s+(\d+)/i);
  const lineCol = raw.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  let position = posMatch ? Number(posMatch[1]) : null;
  let line = lineCol ? Number(lineCol[1]) : null;
  let column = lineCol ? Number(lineCol[2]) : null;
  if (line == null && position != null) {
    const before = text.slice(0, position);
    line = before.split("\n").length;
    column = position - before.lastIndexOf("\n");
  }
  if (position == null && line != null && column != null) {
    const lines = text.split("\n");
    position = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0) + (column - 1);
  }
  let snippet = "";
  let caret = 0;
  if (line != null) {
    const lineText = (text.split("\n")[line - 1] ?? "").slice(0, 160);
    snippet = lineText;
    caret = Math.max(0, Math.min(lineText.length, (column ?? 1) - 1));
  }
  return { message: cleaned || raw, position, line, column, snippet, caret };
}

/** Numbers with 16+ digits silently lose precision in JSON.parse — warn about them. */
function findUnsafeNumbers(src: string): string[] {
  const hits: string[] = [];
  const re = /(^|[^\w".-])(-?\d{16,})(?![\w.])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null && hits.length < 5) hits.push(m[2]);
  return hits;
}

type Tok = { t: string; c: string };

function tokenizeJson(src: string): Tok[] {
  const out: Tok[] = [];
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false)\b|\b(null)\b|([{}[\],])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    if (m.index > last) out.push({ t: src.slice(last, m.index), c: "" });
    if (m[1] !== undefined) {
      if (m[2] !== undefined) {
        out.push({ t: m[1], c: "jKey" });
        out.push({ t: m[2], c: "jPunct" });
      } else out.push({ t: m[1], c: "jStr" });
    } else if (m[3] !== undefined) out.push({ t: m[3], c: "jNum" });
    else if (m[4] !== undefined) out.push({ t: m[4], c: "jBool" });
    else if (m[5] !== undefined) out.push({ t: m[5], c: "jNull" });
    else if (m[6] !== undefined) out.push({ t: m[6], c: "jPunct" });
    last = re.lastIndex;
  }
  if (last < src.length) out.push({ t: src.slice(last), c: "" });
  return out;
}

function pathFor(parent: string, key: string | number): string {
  if (typeof key === "number") return `${parent}[${key}]`;
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`;
}

/** Marks every node whose key/value matches the needle, plus all of its ancestors. */
function collectMatches(value: JsonValue, needle: string, root = "$"): Set<string> {
  const keep = new Set<string>();
  const lower = needle.toLowerCase();
  const walk = (node: JsonValue, path: string, key: string | null): boolean => {
    let hit = key != null && key.toLowerCase().includes(lower);
    if (!hit && (node === null || typeof node !== "object")) {
      hit = String(node).toLowerCase().includes(lower);
    }
    let childHit = false;
    if (Array.isArray(node)) {
      node.forEach((child, i) => {
        if (walk(child, pathFor(path, i), null)) childHit = true;
      });
    } else if (node && typeof node === "object") {
      for (const [k, child] of Object.entries(node)) {
        if (walk(child, pathFor(path, k), k)) childHit = true;
      }
    }
    if (hit || childHit) {
      keep.add(path);
      return true;
    }
    return false;
  };
  walk(value, root, null);
  return keep;
}

function preview(v: JsonValue): { text: string; kind: string } {
  if (Array.isArray(v)) return { text: `${v.length} item${v.length === 1 ? "" : "s"}`, kind: "array" };
  if (v && typeof v === "object") {
    const n = Object.keys(v).length;
    return { text: `${n} key${n === 1 ? "" : "s"}`, kind: "object" };
  }
  if (typeof v === "string") return { text: JSON.stringify(v.length > 60 ? `${v.slice(0, 60)}…` : v), kind: "string" };
  return { text: String(v), kind: v === null ? "null" : typeof v };
}

/* ------------------------------------------------------------------- tree UI */

function TreeRow({
  name,
  value,
  path,
  depth,
  matches,
  filtering,
}: {
  name: string | null;
  value: JsonValue;
  path: string;
  depth: number;
  matches: Set<string>;
  filtering: boolean;
}) {
  const container = Array.isArray(value) || (value !== null && typeof value === "object");
  const [open, setOpen] = useState(depth < 2);
  const visible = !filtering || matches.has(path);
  const expanded = filtering ? true : open;
  const info = preview(value);

  if (!visible) return null;

  return (
    <div>
      <div className="jTreeRow" style={{ paddingLeft: depth * 4 }}>
        {container ? (
          <button
            type="button"
            className="jTreeToggle"
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse" : "Expand"}
            onClick={() => setOpen((o) => !o)}
          >
            {expanded ? "▾" : "▸"}
          </button>
        ) : (
          <span className="jTreeToggle" aria-hidden="true" />
        )}
        {name !== null && (
          <button
            type="button"
            className="jTreeKey cursor-pointer hover:underline"
            title={`Copy path ${path}`}
            onClick={() => void navigator.clipboard.writeText(path)}
          >
            {name}
          </button>
        )}
        {name !== null && <span className="jPunct">:</span>}
        {container ? (
          <>
            <span className="jPunct">{Array.isArray(value) ? "[" : "{"}</span>
            {!expanded && <span className="jPunct">{Array.isArray(value) ? "…]" : "…}"}</span>}
            <span className="jTreeMeta">{info.text}</span>
          </>
        ) : (
          <span className={info.kind === "string" ? "jStr" : info.kind === "number" ? "jNum" : info.kind === "boolean" ? "jBool" : "jNull"}>
            {info.text}
          </span>
        )}
      </div>
      {container && expanded && (
        <div className="jTreeKids">
          {Array.isArray(value)
            ? value.map((child, i) => (
                <TreeRow
                  key={i}
                  name={String(i)}
                  value={child}
                  path={pathFor(path, i)}
                  depth={depth + 1}
                  matches={matches}
                  filtering={filtering}
                />
              ))
            : Object.entries(value as { [k: string]: JsonValue }).map(([k, child]) => (
                <TreeRow
                  key={k}
                  name={k}
                  value={child}
                  path={pathFor(path, k)}
                  depth={depth + 1}
                  matches={matches}
                  filtering={filtering}
                />
              ))}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------- main */

export function JsonFormatter() {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState<2 | 4 | "tab">(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [view, setView] = useState<"text" | "tree">("text");
  const [filter, setFilter] = useState("");
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => {
    const text = input.trim();
    if (text === "") return { ok: false as const, empty: true as const, value: null, error: null };
    if (input.length > MAX_CHARS) {
      return {
        ok: false as const,
        empty: false as const,
        value: null,
        error: {
          message: `This input is larger than the ${Math.round(MAX_CHARS / 1_000_000)} MB working limit for the live editor.`,
          position: null,
          line: null,
          column: null,
          snippet: "",
          caret: 0,
        },
      };
    }
    try {
      return { ok: true as const, empty: false as const, value: JSON.parse(text) as JsonValue, error: null };
    } catch (e) {
      return {
        ok: false as const,
        empty: false as const,
        value: null,
        error: describeError(e instanceof Error ? e.message : String(e), text),
      };
    }
  }, [input]);

  const output = useMemo(() => {
    if (!parsed.ok) return "";
    const value = sortKeys ? sortDeep(parsed.value) : parsed.value;
    return JSON.stringify(value, null, indent === "tab" ? "\t" : indent);
  }, [parsed, sortKeys, indent]);

  const minified = useMemo(() => {
    if (!parsed.ok) return "";
    const value = sortKeys ? sortDeep(parsed.value) : parsed.value;
    return JSON.stringify(value);
  }, [parsed, sortKeys]);

  const stats = useMemo(() => (parsed.ok ? collectStats(parsed.value) : null), [parsed]);
  const unsafeNumbers = useMemo(() => findUnsafeNumbers(input), [input]);
  const tokens = useMemo(() => tokenizeJson(output), [output]);
  const matches = useMemo(
    () => (view === "tree" && filter.trim() !== "" && parsed.ok ? collectMatches(parsed.value, filter.trim()) : new Set<string>()),
    [view, filter, parsed],
  );

  const bytesIn = useMemo(() => new TextEncoder().encode(input).length, [input]);
  const bytesOut = useMemo(() => new TextEncoder().encode(output).length, [output]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);

  async function copy(text: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      /* clipboard blocked */
    }
  }

  function formatNow() {
    if (!parsed.ok) return;
    setInput(output);
  }

  function minifyNow() {
    if (!parsed.ok) return;
    setInput(minified);
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    setInput(text);
  }

  function jumpToError() {
    const pos = parsed.error?.position;
    const el = inputRef.current;
    if (pos == null || !el) return;
    el.focus();
    el.setSelectionRange(pos, Math.min(pos + 1, input.length));
    const line = parsed.error?.line ?? 1;
    const lineHeight = 20;
    el.scrollTop = Math.max(0, (line - 4) * lineHeight);
  }

  const statusChip = parsed.empty ? (
    <span className="wbChip">Waiting for JSON</span>
  ) : parsed.ok ? (
    <span className="wbChip wbChipOk">✓ Valid JSON</span>
  ) : (
    <span className="wbChip wbChipBad">✕ Invalid JSON</span>
  );

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="JSON actions">
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={formatNow} disabled={!parsed.ok}>
            <Icon name="braces" size={15} /> Format
          </button>
          <button type="button" className="wbBtn" onClick={minifyNow} disabled={!parsed.ok}>
            Minify
          </button>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Indent</span>
          <div className="wbSeg" role="group" aria-label="Indent width">
            {([2, 4, "tab"] as const).map((n) => (
              <button
                key={String(n)}
                type="button"
                className="wbSegBtn"
                aria-pressed={indent === n}
                onClick={() => setIndent(n)}
              >
                {n === "tab" ? "Tab" : `${n} sp`}
              </button>
            ))}
          </div>
        </div>

        <div className="wbGroup">
          <div className="wbSeg" role="group" aria-label="View mode">
            <button type="button" className="wbSegBtn" aria-pressed={view === "text"} onClick={() => setView("text")}>
              Text
            </button>
            <button type="button" className="wbSegBtn" aria-pressed={view === "tree"} onClick={() => setView("tree")}>
              Tree
            </button>
          </div>
          <label className="wbSwitch">
            <input type="checkbox" checked={sortKeys} onChange={(e) => setSortKeys(e.target.checked)} />
            Sort keys
          </label>
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={15} /> Open
          </button>
          <button type="button" className="wbBtn" onClick={() => setInput(SAMPLE)}>
            Sample
          </button>
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setInput("");
              setFilter("");
            }}
            disabled={input === ""}
          >
            Clear
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json,text/plain"
            className="sr-only"
            tabIndex={-1}
            aria-label="Open a JSON file"
            onChange={(e) => {
              void openFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => void copy(output)} disabled={!output}>
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            className="wbBtn"
            onClick={() => downloadBlob(new Blob([output], { type: "application/json" }), "formatted.json")}
            disabled={!output}
          >
            <Icon name="fileText" size={15} /> .json
          </button>
        </div>
      </div>

      <div className="wbChips">
        {statusChip}
        {stats && (
          <>
            <span className="wbChip">{stats.nodes.toLocaleString()} nodes</span>
            <span className="wbChip">{stats.keys.toLocaleString()} keys</span>
            <span className="wbChip">depth {stats.depth}</span>
            <span className="wbChip">
              {stats.objects} objects · {stats.arrays} arrays
            </span>
          </>
        )}
        {input !== "" && (
          <span className="wbChip">
            {(bytesIn / 1024).toFixed(1)} KB → {(bytesOut / 1024).toFixed(1)} KB
          </span>
        )}
        {unsafeNumbers.length > 0 && (
          <span className="wbChip wbChipWarn" title={unsafeNumbers.join(", ")}>
            ⚠ {unsafeNumbers.length} number{unsafeNumbers.length === 1 ? "" : "s"} exceed 2^53 — precision may change
          </span>
        )}
      </div>

      {parsed.error && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-3" role="alert">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-[0.88rem] text-danger">Invalid JSON</strong>
            <div className="flex items-center gap-2">
              {parsed.error.line != null && (
                <span className="wbChip wbChipBad">
                  line {parsed.error.line}
                  {parsed.error.column != null ? `, column ${parsed.error.column}` : ""}
                </span>
              )}
              {parsed.error.position != null && (
                <button type="button" className="wbBtn" onClick={jumpToError}>
                  Jump to error
                </button>
              )}
            </div>
          </div>
          <p className="mt-1 text-[0.84rem] text-ink">{parsed.error.message}</p>
          {parsed.error.snippet && (
            <pre className="mt-2 overflow-x-auto rounded-lg border border-line bg-white px-3 py-2 font-mono text-[0.78rem] leading-5 text-ink">
              {parsed.error.snippet}
              {"\n"}
              <span className="text-danger">{" ".repeat(parsed.error.caret)}^</span>
            </pre>
          )}
        </div>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="braces" size={14} /> Input
            </span>
            <span className="wbHint">
              <span className="wbKbd">Ctrl</span> + <span className="wbKbd">Enter</span> to format
            </span>
          </div>
          <div className="wbPaneBody">
            <textarea
              ref={inputRef}
              className="wbArea"
              spellCheck={false}
              aria-label="JSON input"
              placeholder={'{"paste":"your JSON here"} — or drop a .json file'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  formatNow();
                } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "m") {
                  e.preventDefault();
                  minifyNow();
                }
              }}
            />
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="code" size={14} /> {view === "tree" ? "Tree" : "Output"}
            </span>
            {view === "tree" ? (
              <input
                className="input h-8 w-40 py-1 text-[0.8rem]"
                placeholder="Filter keys & values"
                aria-label="Filter tree"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            ) : (
              <span className="wbHint">{parsed.ok ? `${output.split("\n").length} lines` : "—"}</span>
            )}
          </div>
          <div className="wbPaneBody">
            {view === "text" ? (
              output ? (
                <pre className="wbCode" aria-label="Formatted JSON" aria-live="polite">
                  {tokens.map((tok, i) =>
                    tok.c ? (
                      <span key={i} className={tok.c}>
                        {tok.t}
                      </span>
                    ) : (
                      <span key={i}>{tok.t}</span>
                    ),
                  )}
                </pre>
              ) : (
                <div className="wbEmpty">
                  <Icon name="braces" size={22} />
                  <span>Formatted JSON appears here as you type.</span>
                </div>
              )
            ) : parsed.ok ? (
              stats && stats.nodes > MAX_TREE_NODES ? (
                <div className="wbEmpty">
                  <span>
                    This document has {stats.nodes.toLocaleString()} nodes — the interactive tree is capped at{" "}
                    {MAX_TREE_NODES.toLocaleString()} to keep the tab responsive.
                  </span>
                  <span>Use the Text view for the full document.</span>
                </div>
              ) : (
                <div className="jTree" role="tree" aria-label="JSON tree">
                  <TreeRow
                    name={null}
                    value={parsed.value}
                    path="$"
                    depth={0}
                    matches={matches}
                    filtering={filter.trim() !== ""}
                  />
                  {filter.trim() !== "" && matches.size === 0 && (
                    <p className="wbHint px-2 py-1">No key or value matches “{filter}”.</p>
                  )}
                </div>
              )
            ) : (
              <div className="wbEmpty">
                <span>The tree appears once the JSON is valid.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="wbHint">
        Everything runs in this tab. Nothing is uploaded. Keys are clickable in the tree view: click one to copy its JSON
        path. Numbers longer than 15 digits lose precision in JavaScript, so the editor warns instead of silently rounding.
      </p>
    </div>
  );
}
