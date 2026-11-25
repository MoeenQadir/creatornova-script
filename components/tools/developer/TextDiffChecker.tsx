"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { downloadBlob } from "../shared/canvas";
import { diffWords, type WordDiffRow } from "@/lib/tools/textdiff.logic";

const CAP = 4000;

const SAMPLE_A = `The quick brown fox
jumps over the lazy dog.
It runs fast.
Shipping is free for orders over $50.
Support: contact@example.com`;

const SAMPLE_B = `The quick brown fox
leaps over the lazy dog.
It runs very fast.
Shipping is free for orders over $75.
Support: contact@example.com
Returns accepted within 30 days.`;

interface LineRow {
  type: "same" | "add" | "del";
  text: string;
  aLine: number | null;
  bLine: number | null;
}

type ViewRow =
  | { kind: "same"; text: string; aLine: number | null; bLine: number | null }
  | { kind: "add"; text: string; aLine: null; bLine: number | null }
  | { kind: "del"; text: string; aLine: number | null; bLine: null }
  | {
      kind: "changed";
      del: string;
      add: string;
      aLine: number | null;
      bLine: number | null;
      words: WordDiffRow[];
    };

type Item = ViewRow | { kind: "gap"; count: number };

interface Options {
  ignoreCase: boolean;
  ignoreWhitespace: boolean;
  ignoreBlank: boolean;
}

function keyOf(line: string, opts: Options): string {
  let k = line;
  if (opts.ignoreWhitespace) k = k.replace(/\s+/g, " ").trim();
  if (opts.ignoreCase) k = k.toLowerCase();
  return k;
}

function prepare(text: string, opts: Options): { text: string; key: string }[] {
  let lines = text.split(/\r?\n/);
  if (opts.ignoreBlank) lines = lines.filter((l) => l.trim() !== "");
  return lines.map((l) => ({ text: l, key: keyOf(l, opts) }));
}

/** LCS diff over comparison keys, keeping the original line text for display. */
function diffKeyed(a: { text: string; key: string }[], b: { text: string; key: string }[]): LineRow[] {
  const A = a.slice(0, CAP);
  const B = b.slice(0, CAP);
  const m = A.length;
  const n = B.length;
  const dp: Uint32Array[] = [];
  for (let i = 0; i <= m; i++) dp.push(new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = A[i].key === B[j].key ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rows: LineRow[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (A[i].key === B[j].key) {
      rows.push({ type: "same", text: A[i].text, aLine: i + 1, bLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: "del", text: A[i].text, aLine: i + 1, bLine: null });
      i++;
    } else {
      rows.push({ type: "add", text: B[j].text, aLine: null, bLine: j + 1 });
      j++;
    }
  }
  while (i < m) {
    rows.push({ type: "del", text: A[i].text, aLine: i + 1, bLine: null });
    i++;
  }
  while (j < n) {
    rows.push({ type: "add", text: B[j].text, aLine: null, bLine: j + 1 });
    j++;
  }
  return rows;
}

/** Pairs consecutive removed/added blocks positionally so word diffs stay aligned. */
function toViewRows(rows: LineRow[], wordLevel: boolean): ViewRow[] {
  const out: ViewRow[] = [];
  let i = 0;
  while (i < rows.length) {
    const row = rows[i];
    if (row.type === "same") {
      out.push({ kind: "same", text: row.text, aLine: row.aLine, bLine: row.bLine });
      i++;
      continue;
    }
    const dels: LineRow[] = [];
    const adds: LineRow[] = [];
    while (i < rows.length && rows[i].type !== "same") {
      if (rows[i].type === "del") dels.push(rows[i]);
      else adds.push(rows[i]);
      i++;
    }
    const pairs = Math.min(dels.length, adds.length);
    for (let k = 0; k < pairs; k++) {
      out.push({
        kind: "changed",
        del: dels[k].text,
        add: adds[k].text,
        aLine: dels[k].aLine,
        bLine: adds[k].bLine,
        words: wordLevel ? diffWords(dels[k].text, adds[k].text) : [],
      });
    }
    for (let k = pairs; k < dels.length; k++) {
      out.push({ kind: "del", text: dels[k].text, aLine: dels[k].aLine, bLine: null });
    }
    for (let k = pairs; k < adds.length; k++) {
      out.push({ kind: "add", text: adds[k].text, aLine: null, bLine: adds[k].bLine });
    }
  }
  return out;
}

/** Keeps 3 unchanged lines around every change and collapses the rest. */
function collapse(rows: ViewRow[], context = 3): Item[] {
  const changed = rows.map((r, i) => (r.kind !== "same" ? i : -1)).filter((i) => i >= 0);
  if (changed.length === 0) return rows;
  const keep = new Set<number>();
  for (const idx of changed) {
    for (let k = Math.max(0, idx - context); k <= Math.min(rows.length - 1, idx + context); k++) keep.add(k);
  }
  const out: Item[] = [];
  let gap = 0;
  rows.forEach((row, i) => {
    if (keep.has(i)) {
      if (gap > 0) {
        out.push({ kind: "gap", count: gap });
        gap = 0;
      }
      out.push(row);
    } else gap += 1;
  });
  if (gap > 0) out.push({ kind: "gap", count: gap });
  return out;
}

function unifiedDiff(rows: LineRow[], aName: string, bName: string, context = 3): string {
  const changed = rows.map((r, i) => (r.type !== "same" ? i : -1)).filter((i) => i >= 0);
  const head = `--- ${aName}\n+++ ${bName}\n`;
  if (changed.length === 0) return head;
  const hunks: [number, number][] = [];
  for (const idx of changed) {
    const start = Math.max(0, idx - context);
    const end = Math.min(rows.length - 1, idx + context);
    const last = hunks[hunks.length - 1];
    if (last && start <= last[1] + 1) last[1] = Math.max(last[1], end);
    else hunks.push([start, end]);
  }
  let out = head;
  for (const [start, end] of hunks) {
    const slice = rows.slice(start, end + 1);
    const aStart = slice.find((r) => r.aLine != null)?.aLine ?? 0;
    const bStart = slice.find((r) => r.bLine != null)?.bLine ?? 0;
    const aCount = slice.filter((r) => r.aLine != null).length;
    const bCount = slice.filter((r) => r.bLine != null).length;
    out += `@@ -${aStart},${aCount} +${bStart},${bCount} @@\n`;
    for (const r of slice) {
      out += `${r.type === "add" ? "+" : r.type === "del" ? "-" : " "}${r.text}\n`;
    }
  }
  return out;
}

function classFor(kind: ViewRow["kind"]): string {
  if (kind === "add") return "dfRow dfRowAdd";
  if (kind === "del") return "dfRow dfRowDel";
  if (kind === "changed") return "dfRow dfRowChange";
  return "dfRow dfRowSame";
}

export function TextDiffChecker() {
  const [a, setA] = useState(SAMPLE_A);
  const [b, setB] = useState(SAMPLE_B);
  const [opts, setOpts] = useState<Options>({ ignoreCase: false, ignoreWhitespace: false, ignoreBlank: false });
  const [wordLevel, setWordLevel] = useState(true);
  const [view, setView] = useState<"unified" | "split">("unified");
  const [contextOnly, setContextOnly] = useState(false);

  const model = useMemo(() => {
    const rows = diffKeyed(prepare(a, opts), prepare(b, opts));
    const viewRows = toViewRows(rows, wordLevel);
    const added = viewRows.filter((r) => r.kind === "add").length;
    const removed = viewRows.filter((r) => r.kind === "del").length;
    const changedRows = viewRows.filter((r) => r.kind === "changed").length;
    const same = viewRows.filter((r) => r.kind === "same").length;
    const total = Math.max(1, viewRows.length);
    const similarity = Math.round((same / total) * 100);
    const capped = prepare(a, opts).length > CAP || prepare(b, opts).length > CAP;
    return { rows, viewRows, stats: { added, removed, changed: changedRows, same, similarity }, capped };
  }, [a, b, opts, wordLevel]);

  const items = useMemo(
    () => (contextOnly ? collapse(model.viewRows) : model.viewRows),
    [model.viewRows, contextOnly],
  );

  const unified = useMemo(() => unifiedDiff(model.rows, "original", "changed"), [model.rows]);
  const identical = model.stats.added + model.stats.removed + model.stats.changed === 0;

  /** Left shows removals, right shows additions, both shows the edit inline (unified view). */
  function wordParts(words: WordDiffRow[], side: "left" | "right" | "both") {
    if (words.length === 0) return null;
    return words
      .map((w, j) => {
        if (side === "left" && w.type === "add") return null;
        if (side === "right" && w.type === "del") return null;
        const cls = w.type === "add" ? "diffAddInline" : w.type === "del" ? "diffDelInline" : undefined;
        return (
          <span key={j} className={cls}>
            {w.text}
            {j < words.length - 1 ? " " : ""}
          </span>
        );
      })
      .filter(Boolean);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Diff actions">
        <div className="wbGroup">
          <div className="wbSeg" role="group" aria-label="View mode">
            <button type="button" className="wbSegBtn" aria-pressed={view === "unified"} onClick={() => setView("unified")}>
              Unified
            </button>
            <button type="button" className="wbSegBtn" aria-pressed={view === "split"} onClick={() => setView("split")}>
              Split
            </button>
          </div>
          <label className="wbSwitch">
            <input type="checkbox" checked={wordLevel} onChange={(e) => setWordLevel(e.target.checked)} />
            Word detail
          </label>
          <label className="wbSwitch">
            <input type="checkbox" checked={contextOnly} onChange={(e) => setContextOnly(e.target.checked)} />
            Changes only
          </label>
        </div>

        <div className="wbGroup">
          <label className="wbSwitch">
            <input
              type="checkbox"
              checked={opts.ignoreCase}
              onChange={(e) => setOpts((o) => ({ ...o, ignoreCase: e.target.checked }))}
            />
            Ignore case
          </label>
          <label className="wbSwitch">
            <input
              type="checkbox"
              checked={opts.ignoreWhitespace}
              onChange={(e) => setOpts((o) => ({ ...o, ignoreWhitespace: e.target.checked }))}
            />
            Ignore whitespace
          </label>
          <label className="wbSwitch">
            <input
              type="checkbox"
              checked={opts.ignoreBlank}
              onChange={(e) => setOpts((o) => ({ ...o, ignoreBlank: e.target.checked }))}
            />
            Skip blank lines
          </label>
        </div>

        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn"
            onClick={() => {
              setA(b);
              setB(a);
            }}
            title="Swap the two sides"
          >
            <Icon name="swap" size={15} /> Swap
          </button>
          <button type="button" className="wbBtn" onClick={() => void navigator.clipboard.writeText(unified)} disabled={identical}>
            <Icon name="copy" size={15} /> Copy .diff
          </button>
          <button
            type="button"
            className="wbBtn"
            onClick={() => downloadBlob(new Blob([unified], { type: "text/x-diff" }), "changes.diff")}
            disabled={identical}
          >
            <Icon name="fileText" size={15} /> Download
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className={`wbChip ${identical ? "wbChipOk" : "wbChipWarn"}`}>
          {identical ? "✓ Texts are identical" : `${model.stats.similarity}% similar`}
        </span>
        <span className="wbChip wbChipOk">+{model.stats.added} added</span>
        <span className="wbChip wbChipBad">−{model.stats.removed} removed</span>
        <span className="wbChip">≠{model.stats.changed} changed</span>
        <span className="wbChip">{model.stats.same} unchanged</span>
        {model.capped && <span className="wbChip wbChipWarn">compared first {CAP.toLocaleString()} lines per side</span>}
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">Original</span>
            <span className="wbHint">{a.split(/\r?\n/).length} lines</span>
          </div>
          <textarea
            className="wbArea"
            aria-label="Original text"
            spellCheck={false}
            value={a}
            onChange={(e) => setA(e.target.value)}
          />
        </div>
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">Changed</span>
            <span className="wbHint">{b.split(/\r?\n/).length} lines</span>
          </div>
          <textarea
            className="wbArea"
            aria-label="Changed text"
            spellCheck={false}
            value={b}
            onChange={(e) => setB(e.target.value)}
          />
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="fileText" size={14} /> Comparison
          </span>
          <span className="wbHint">green = added · red = removed · amber = changed</span>
        </div>
        <div className="wbPaneBody">
          {view === "unified" ? (
            <div className="max-h-[520px] overflow-auto bg-white py-1">
              {items.map((item, i) =>
                item.kind === "gap" ? (
                  <div key={i} className="my-1 border-y border-dashed border-line bg-canvas px-3 py-1 text-center text-[0.72rem] font-semibold text-muted">
                    ⋯ {item.count} unchanged line{item.count === 1 ? "" : "s"} hidden
                  </div>
                ) : (
                  <div key={i} className={classFor(item.kind)}>
                    <span className="dfLineNo">{item.aLine ?? item.bLine ?? ""}</span>
                    <span className="dfText">
                      <span className="select-none pr-1 text-muted">
                        {item.kind === "add" ? "+" : item.kind === "del" ? "−" : item.kind === "changed" ? "≠" : " "}
                      </span>
                      {item.kind === "changed"
                        ? wordParts(item.words, "both")
                        : item.text}
                    </span>
                  </div>
                ),
              )}
              {items.length === 0 && (
                <div className="wbEmpty">
                  <span>Nothing to compare yet. Paste text into both boxes.</span>
                </div>
              )}
            </div>
          ) : (
            <div className="dfSplit">
              <div className="dfSplitSide">
                <div className="dfSplitHead">Original</div>
                <div className="max-h-[520px] overflow-auto bg-white py-1">
                  {items.map((item, i) =>
                    item.kind === "gap" ? (
                      <div key={i} className="border-y border-dashed border-line bg-canvas py-0.5 text-center text-[0.68rem] text-muted">
                        ⋯ {item.count}
                      </div>
                    ) : (
                      <div key={i} className={classFor(item.kind === "add" ? "same" : item.kind)}>
                        <span className="dfLineNo">{item.aLine ?? ""}</span>
                        <span className="dfText">
                          {item.kind === "changed" ? wordParts(item.words, "left") : item.kind === "add" ? "" : item.text}
                        </span>
                      </div>
                    ),
                  )}
                </div>
              </div>
              <div className="dfSplitSide">
                <div className="dfSplitHead">Changed</div>
                <div className="max-h-[520px] overflow-auto bg-white py-1">
                  {items.map((item, i) =>
                    item.kind === "gap" ? (
                      <div key={i} className="border-y border-dashed border-line bg-canvas py-0.5 text-center text-[0.68rem] text-muted">
                        ⋯ {item.count}
                      </div>
                    ) : (
                      <div key={i} className={classFor(item.kind === "del" ? "same" : item.kind)}>
                        <span className="dfLineNo">{item.bLine ?? ""}</span>
                        <span className="dfText">
                          {item.kind === "changed" ? wordParts(item.words, "right") : item.kind === "del" ? "" : item.text}
                        </span>
                      </div>
                    ),
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="wbHint">
        Both texts are compared in this tab with an LCS line diff (up to {CAP.toLocaleString()} lines per side). Word
        detail marks the exact tokens that changed, and the exported .diff file is a standard unified patch you can apply
        with <code className="wbKbd">git apply</code>.
      </p>
    </div>
  );
}
