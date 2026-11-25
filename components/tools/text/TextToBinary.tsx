"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { bytesStringToText, textToBytesString, type ByteBase } from "@/lib/tools/textbinary.logic";
import { CopyButton, DualPane, SegmentedControl, StatCard, type SegOption } from "../shared/Workbench";

type Mode = "encode" | "decode";

const MODES: SegOption<Mode>[] = [
  { value: "encode", label: "Text → bytes" },
  { value: "decode", label: "Bytes → text" },
];

const BASES: SegOption<ByteBase>[] = [
  { value: "binary", label: "Binary", hint: "01001000" },
  { value: "hex", label: "Hex", hint: "48" },
  { value: "octal", label: "Octal", hint: "110" },
  { value: "decimal", label: "Decimal", hint: "72" },
];

const SEPARATORS: Array<{ value: string; label: string }> = [
  { value: " ", label: "Space" },
  { value: ",", label: "Comma" },
  { value: "\n", label: "New line" },
  { value: "", label: "None" },
];

export function TextToBinary() {
  const [mode, setMode] = useState<Mode>("encode");
  const [base, setBase] = useState<ByteBase>("binary");
  const [sep, setSep] = useState(" ");
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    if (input === "") return { output: "", error: null as string | null };
    try {
      return {
        output: mode === "encode" ? textToBytesString(input, base, sep) : bytesStringToText(input, base),
        error: null as string | null,
      };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input, mode, base, sep]);

  const bytes = useMemo(() => new TextEncoder().encode(mode === "encode" ? input : output).length, [input, output, mode]);

  function swap() {
    if (output === "") return;
    setInput(output);
    setMode((m) => (m === "encode" ? "decode" : "encode"));
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Text and binary converter actions">
        <div className="wbGroup">
          <span className="wbLabel">Direction</span>
          <SegmentedControl options={MODES} value={mode} onChange={setMode} ariaLabel="Direction" />
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Format</span>
          <SegmentedControl options={BASES} value={base} onChange={setBase} ariaLabel="Number format" />
        </div>
        {mode === "encode" && (
          <div className="wbGroup">
            <label htmlFor="tb-sep" className="wbLabel">Separator</label>
            <select id="tb-sep" className="wbBtn appearance-none pr-2" value={sep} onChange={(e) => setSep(e.target.value)}>
              {SEPARATORS.map((s) => (
                <option key={s.label} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
        )}
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={swap} disabled={output === ""}>
            <Icon name="swap" size={15} /> Use output as input
          </button>
          <button type="button" className="wbBtn" onClick={() => setInput(mode === "encode" ? "Hello, world!" : textToBytesString("Hello, world!", base, " "))}>
            <Icon name="flask" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>
      </div>

      {error && <p className="text-[0.82rem] font-semibold text-danger" role="alert">{error}</p>}

      <DualPane
        leftTitle={<><Icon name="type" size={14} /> {mode === "encode" ? "Text" : `${base} bytes`}</>}
        leftHint={mode === "encode" ? "any text, emoji included" : "separated by spaces, commas or lines"}
        rightTitle={<><Icon name="code" size={14} /> {mode === "encode" ? `${base} bytes` : "Text"}</>}
        rightActions={<CopyButton text={output} label="Copy" />}
        left={
          <textarea
            className="wbArea"
            spellCheck={false}
            aria-label={mode === "encode" ? "Text to convert" : "Bytes to convert to text"}
            placeholder={mode === "encode" ? "Hello" : "01001000 01100101 01101100 01101100 01101111"}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        }
        right={
          output ? (
            <pre className="wbCode whitespace-pre-wrap break-all" aria-live="polite">{output}</pre>
          ) : (
            <div className="wbEmpty">
              <Icon name="code" size={22} />
              <span>{error ? "Fix the input and the result appears here." : "The result appears here as you type."}</span>
            </div>
          )
        }
      />

      {input !== "" && !error && (
        <div className="grid gap-2 sm:grid-cols-3">
          <StatCard label="Characters" value={(mode === "encode" ? input : output).length.toLocaleString()} />
          <StatCard label="UTF-8 bytes" value={bytes.toLocaleString()} hint="accented letters and emoji use more than one byte" />
          <StatCard label="Bits" value={(bytes * 8).toLocaleString()} />
        </div>
      )}

      <p className="wbHint">
        Text is converted through its UTF-8 bytes, so “é” becomes two bytes and an emoji four. Decoding accepts 0x / 0b prefixes and unseparated runs of 8-bit or 2-digit groups. Nothing leaves your device.
      </p>
    </div>
  );
}
