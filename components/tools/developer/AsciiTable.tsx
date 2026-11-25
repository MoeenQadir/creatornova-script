"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { ASCII_TABLE, LATIN1_TABLE, bin, codesToText, dec, formatCode, hex, oct, searchAscii, textToCodes, type AsciiEntry, type CodeBase } from "@/lib/tools/ascii.logic";
import { CopyButton, SegmentedControl, useCopy } from "../shared/Workbench";

function CharCell({ entry }: { entry: AsciiEntry }) {
  const { copied, copy } = useCopy();
  if (entry.char === "" || entry.char === " ") return <span className="text-muted">{entry.label}</span>;
  return (
    <button type="button" className="rounded-md border border-line bg-white px-2 py-0.5 font-mono text-[0.95rem] hover:border-action/60" onClick={() => void copy(entry.char)} aria-label={`Copy the character ${entry.char}`} title="Click to copy">
      {copied ? "✓" : entry.char}
    </button>
  );
}

const BASES: { value: CodeBase; label: string }[] = [
  { value: "dec", label: "Decimal" },
  { value: "hex", label: "Hex" },
  { value: "bin", label: "Binary" },
];

export function AsciiTable() {
  const [query, setQuery] = useState("");
  const [extended, setExtended] = useState(false);
  const [text, setText] = useState("Hello, World!");
  const [codes, setCodes] = useState("72 101 108 108 111");
  const [base, setBase] = useState<CodeBase>("dec");
  const [codeBase, setCodeBase] = useState<CodeBase>("dec");

  const entries = useMemo(() => searchAscii(extended ? [...ASCII_TABLE, ...LATIN1_TABLE] : ASCII_TABLE, query), [query, extended]);
  const rows = useMemo(() => textToCodes(text), [text]);
  const converted = useMemo(() => rows.map((r) => formatCode(r.code, base)).join(" "), [rows, base]);
  const back = useMemo(() => codesToText(codes, codeBase), [codes, codeBase]);

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="ASCII table options">
        <div className="wbGroup">
          <label className="wbSwitch">
            <input type="checkbox" checked={extended} onChange={(e) => setExtended(e.target.checked)} /> Include 128 to 255 (ISO 8859-1)
          </label>
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setQuery("")} disabled={query === ""}>
            Clear search
          </button>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="search" size={14} /> ASCII table
          </span>
          <span className="wbHint">
            {entries.length} of {extended ? 256 : 128} shown
          </span>
        </div>
        <div className="border-b border-line p-3">
          <label htmlFor="ascii-search" className="sr-only">
            Search by character, code or name
          </label>
          <input id="ascii-search" className="input w-full" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a character (A), a code (65 or 0x41) or a name (tab, escape)…" spellCheck={false} autoComplete="off" />
        </div>
        {entries.length === 0 ? (
          <div className="wbEmpty">
            <Icon name="search" size={22} />
            <span>No match. Try a single character, a number such as 65, or a word such as tab.</span>
          </div>
        ) : (
          <div className="wbScroll max-h-[28rem] overflow-auto">
            <table className="wbTable">
              <thead>
                <tr>
                  <th scope="col">Dec</th>
                  <th scope="col">Hex</th>
                  <th scope="col">Oct</th>
                  <th scope="col">Binary</th>
                  <th scope="col">Char</th>
                  <th scope="col">Description</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.code}>
                    <td className="tabular-nums">{dec(e.code)}</td>
                    <td className="font-mono">{hex(e.code)}</td>
                    <td className="font-mono">{oct(e.code)}</td>
                    <td className="font-mono">{bin(e.code)}</td>
                    <td>
                      <CharCell entry={e} />
                    </td>
                    <td>{e.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="type" size={14} /> Text to codes
            </span>
            <SegmentedControl ariaLabel="Number base for output" value={base} onChange={(v) => setBase(v as CodeBase)} options={BASES} />
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <label htmlFor="ascii-text" className="sr-only">
              Text to convert
            </label>
            <textarea id="ascii-text" className="input min-h-[5rem]" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
            <div className="rounded-lg border border-line bg-canvas p-3 font-mono text-[0.88rem] leading-relaxed break-words" aria-label="Character codes" aria-live="polite">
              {converted || <span className="text-muted">Codes appear here.</span>}
            </div>
            {rows.some((r) => r.nonAscii) && <p className="text-[0.78rem] text-muted">Characters above 127 are not ASCII. Their numbers are Unicode code points.</p>}
            <div>
              <CopyButton text={converted} label="Copy codes" />
            </div>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="swap" size={14} /> Codes to text
            </span>
            <SegmentedControl ariaLabel="Number base for input" value={codeBase} onChange={(v) => setCodeBase(v as CodeBase)} options={BASES} />
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <label htmlFor="ascii-codes" className="sr-only">
              Codes to convert
            </label>
            <textarea id="ascii-codes" className="input min-h-[5rem] font-mono" value={codes} onChange={(e) => setCodes(e.target.value)} spellCheck={false} placeholder="72 101 108 108 111" />
            <div className="rounded-lg border border-line bg-canvas p-3 text-[1rem] break-words" aria-label="Decoded text" aria-live="polite">
              {back.text || <span className="text-muted">Text appears here.</span>}
            </div>
            {back.invalid.length > 0 && (
              <p className="text-[0.85rem] text-danger" role="alert">
                Skipped values that are not valid {codeBase === "dec" ? "decimal" : codeBase === "hex" ? "hex" : "binary"} codes: {back.invalid.join(", ")}
              </p>
            )}
            <div>
              <CopyButton text={back.text} label="Copy text" />
            </div>
          </div>
        </div>
      </div>

      <p className="wbHint">
        ASCII defines 128 characters: 33 control codes and 95 printable characters. There is no single "extended ASCII". Codes 128 to 255 are shown here as ISO 8859-1 (Latin-1), which matches Unicode, but Windows-1252 and other code pages use that range differently. Nothing is uploaded.
      </p>
    </div>
  );
}
