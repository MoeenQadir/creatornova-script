"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { decodeBase64, encodeBase64, isProbablyBase64 } from "@/lib/tools/base64.logic";
import {
  CopyButton,
  DualPane,
  SegmentedControl,
  StatCard,
  type SegOption,
} from "../shared/Workbench";

type Mode = "encode" | "decode";

const MODE_OPTIONS: SegOption<Mode>[] = [
  { value: "encode", label: "Encode", hint: "Text → Base64" },
  { value: "decode", label: "Decode", hint: "Base64 → text" },
];

const ENCODE_EXAMPLE = "Café ☕ — Hello, world!";
const DECODE_EXAMPLE = "SGVsbG8sIHdvcmxkIQ==";

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadText(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Base64Converter() {
  const [mode, setMode] = useState<Mode>("encode");
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    if (input.trim() === "") return { output: "", error: null as string | null };
    try {
      return {
        output: mode === "encode" ? encodeBase64(input) : decodeBase64(input),
        error: null as string | null,
      };
    } catch {
      return {
        output: "",
        error:
          "That is not valid Base64. Check for stray characters and make sure the length is a multiple of 4 (padding with = is allowed).",
      };
    }
  }, [input, mode]);

  const bytesIn = useMemo(() => new TextEncoder().encode(input).length, [input]);
  const bytesOut = useMemo(() => new TextEncoder().encode(output).length, [output]);
  const hasInput = input.trim() !== "";
  const sizeDelta = bytesIn > 0 ? Math.round(((bytesOut - bytesIn) / bytesIn) * 100) : 0;
  const looksBase64 = mode === "decode" && hasInput && isProbablyBase64(input);

  function swap() {
    if (output === "") return;
    setInput(output);
    setMode((m) => (m === "encode" ? "decode" : "encode"));
  }

  function loadExample() {
    setInput(mode === "encode" ? ENCODE_EXAMPLE : DECODE_EXAMPLE);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Base64 actions">
        <div className="wbGroup">
          <span className="wbLabel">Mode</span>
          <SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} ariaLabel="Conversion direction" />
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={swap} disabled={output === ""}>
            <Icon name="swap" size={15} /> Use output as input
          </button>
          <button type="button" className="wbBtn" onClick={loadExample}>
            <Icon name="flask" size={15} /> Example
          </button>
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => setInput("")}
            disabled={input === ""}
          >
            Clear
          </button>
        </div>

        <div className="wbGroup">
          <CopyButton
            text={output}
            label={mode === "encode" ? "Copy Base64" : "Copy text"}
            className="wbBtn wbBtnPrimary"
          />
          <button
            type="button"
            className="wbBtn"
            onClick={() => downloadText(output, mode === "encode" ? "base64.txt" : "decoded.txt")}
            disabled={output === ""}
          >
            <Icon name="fileText" size={15} /> .txt
          </button>
        </div>
      </div>

      <div className="wbChips">
        {!hasInput ? (
          <span className="wbChip">Waiting for input</span>
        ) : error ? (
          <span className="wbChip wbChipBad">Invalid Base64</span>
        ) : (
          <span className="wbChip wbChipOk">
            {mode === "encode" ? "Encoded as UTF-8" : "Decoded as UTF-8"}
          </span>
        )}
        {hasInput && (
          <span className="wbChip">
            {formatBytes(bytesIn)} in → {formatBytes(bytesOut)} out
          </span>
        )}
        {hasInput && (
          <span className="wbChip">
            {input.length.toLocaleString()} → {output.length.toLocaleString()} characters
          </span>
        )}
        {hasInput && output !== "" && (
          <span className="wbChip">
            {sizeDelta > 0 ? "+" : ""}
            {sizeDelta}% size
          </span>
        )}
        {looksBase64 && <span className="wbChip wbChipOk">Looks like standard Base64</span>}
        {mode === "decode" && hasInput && !looksBase64 && (
          <span className="wbChip wbChipWarn">Unusual characters or missing padding</span>
        )}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name={mode === "encode" ? "type" : "braces"} size={14} />{" "}
            {mode === "encode" ? "Text" : "Base64"}
          </>
        }
        leftHint={mode === "encode" ? "UTF-8 source" : "standard alphabet"}
        rightTitle={
          <>
            <Icon name={mode === "encode" ? "braces" : "type"} size={14} />{" "}
            {mode === "encode" ? "Base64" : "Decoded text"}
          </>
        }
        rightActions={<CopyButton text={output} label="Copy" />}
        left={
          <textarea
            id="b64-input"
            className="wbArea"
            spellCheck={false}
            aria-label={mode === "encode" ? "Text to encode" : "Base64 to decode"}
            placeholder={
              mode === "encode"
                ? "Type or paste text: accents and emoji are fine"
                : "Paste Base64, e.g. SGVsbG8sIHdvcmxkIQ=="
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        }
        right={
          output ? (
            <pre className="wbCode whitespace-pre-wrap break-all" aria-live="polite">
              {output}
            </pre>
          ) : (
            <div className="wbEmpty">
              <Icon name="braces" size={22} />
              <span>
                {error
                  ? "Fix the input and the result appears here."
                  : mode === "encode"
                    ? "Base64 appears here as you type."
                    : "Decoded text appears here once the Base64 is valid."}
              </span>
            </div>
          )
        }
      />

      {hasInput && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Input size" value={formatBytes(bytesIn)} hint={`${input.length.toLocaleString()} characters`} />
          <StatCard
            emphasis
            label="Output size"
            value={formatBytes(bytesOut)}
            hint={`${output.length.toLocaleString()} characters`}
            copyValue={output}
          />
          <StatCard
            label="Size change"
            value={`${sizeDelta > 0 ? "+" : ""}${sizeDelta}%`}
            hint="Base64 adds roughly a third to encoded data"
          />
          <StatCard
            label="Direction"
            value={mode === "encode" ? "Encode" : "Decode"}
            hint="UTF-8 bytes, round-trip safe"
          />
        </div>
      )}

      <p className="wbHint">
        Text is converted through UTF-8 bytes, so accents, emoji and non-Latin scripts survive the round trip. Base64 is an
        encoding, not encryption: anyone can reverse it. Everything runs in this tab; nothing is uploaded.
      </p>
    </div>
  );
}
