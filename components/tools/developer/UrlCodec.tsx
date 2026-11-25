"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  decodeComponent,
  encodeComponent,
  encodeFullUrl,
  parseUrl,
  type UrlParts,
} from "@/lib/tools/url.logic";
import {
  CopyButton,
  DualPane,
  SegmentedControl,
  StatCard,
  type SegOption,
} from "../shared/Workbench";

type Mode = "encode" | "decode";
type Scope = "component" | "full";

const MODE_OPTIONS: SegOption<Mode>[] = [
  { value: "encode", label: "Encode", hint: "Characters → %XX" },
  { value: "decode", label: "Decode", hint: "%XX → characters" },
];

const SCOPE_OPTIONS: SegOption<Scope>[] = [
  { value: "component", label: "Component", hint: "Escape every reserved character" },
  { value: "full", label: "Full URL", hint: "Keep ://?& and other URL syntax" },
];

const ENCODE_EXAMPLE = "https://example.com/search?q=café & more";
const DECODE_EXAMPLE = "https://example.com/search?q=caf%C3%A9%20%26%20more";

function tryParseUrl(raw: string): UrlParts | null {
  if (raw.trim() === "") return null;
  try {
    return parseUrl(raw);
  } catch {
    return null;
  }
}

function safeDecode(raw: string): string {
  try {
    return decodeComponent(raw);
  } catch {
    return "";
  }
}

export function UrlCodec() {
  const [mode, setMode] = useState<Mode>("encode");
  const [scope, setScope] = useState<Scope>("component");
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    if (input.trim() === "") return { output: "", error: null as string | null };
    try {
      if (mode === "encode") {
        return {
          output: scope === "component" ? encodeComponent(input) : encodeFullUrl(input),
          error: null as string | null,
        };
      }
      return { output: decodeComponent(input), error: null as string | null };
    } catch (e) {
      return {
        output: "",
        error:
          mode === "encode"
            ? "Could not encode this text. Check for broken emoji or unpaired surrogate characters."
            : (e as Error).message,
      };
    }
  }, [mode, scope, input]);

  const parsed = useMemo<UrlParts | null>(() => {
    if (input.trim() === "" || error) return null;
    return tryParseUrl(output) ?? tryParseUrl(input) ?? tryParseUrl(safeDecode(input));
  }, [input, output, error]);

  const escapeCount = useMemo(() => (output.match(/%[0-9A-Fa-f]{2}/g) ?? []).length, [output]);
  const bytesIn = useMemo(() => new TextEncoder().encode(input).length, [input]);
  const bytesOut = useMemo(() => new TextEncoder().encode(output).length, [output]);
  const hasInput = input.trim() !== "";

  function swap() {
    if (output === "") return;
    setInput(output);
    setMode((m) => (m === "encode" ? "decode" : "encode"));
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="URL codec actions">
        <div className="wbGroup">
          <span className="wbLabel">Mode</span>
          <SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} ariaLabel="Encoding direction" />
        </div>

        {mode === "encode" && (
          <div className="wbGroup">
            <span className="wbLabel">Scope</span>
            <SegmentedControl options={SCOPE_OPTIONS} value={scope} onChange={setScope} ariaLabel="Encoding scope" />
          </div>
        )}

        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={swap} disabled={output === ""}>
            <Icon name="swap" size={15} /> Use output as input
          </button>
          <button
            type="button"
            className="wbBtn"
            onClick={() => setInput(mode === "encode" ? ENCODE_EXAMPLE : DECODE_EXAMPLE)}
          >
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
            label={mode === "encode" ? "Copy encoded URL" : "Copy decoded text"}
            className="wbBtn wbBtnPrimary"
          />
        </div>
      </div>

      <div className="wbChips">
        {!hasInput ? (
          <span className="wbChip">Waiting for input</span>
        ) : error ? (
          <span className="wbChip wbChipBad">
            {mode === "encode" ? "Cannot encode this text" : "Malformed percent encoding"}
          </span>
        ) : (
          <span className="wbChip wbChipOk">
            {mode === "encode" ? (scope === "component" ? "Encoded · component" : "Encoded · full URL") : "Decoded"}
          </span>
        )}
        {output !== "" && (
          <span className="wbChip">
            {escapeCount} escape{escapeCount === 1 ? "" : "s"} (%XX)
          </span>
        )}
        {hasInput && (
          <span className="wbChip">
            {input.length.toLocaleString()} → {output.length.toLocaleString()} characters
          </span>
        )}
        {hasInput && (
          <span className="wbChip">
            {bytesIn} B → {bytesOut} B
          </span>
        )}
        {parsed && (
          <span className="wbChip">
            {parsed.params.length} query param{parsed.params.length === 1 ? "" : "s"}
          </span>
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
            <Icon name="link" size={14} /> Input
          </>
        }
        leftHint={mode === "encode" ? "raw text or URL" : "%XX encoded text"}
        rightTitle={
          <>
            <Icon name="globe" size={14} /> {mode === "encode" ? "Encoded" : "Decoded"}
          </>
        }
        rightActions={<CopyButton text={output} label="Copy" />}
        left={
          <textarea
            id="url-input"
            className="wbArea"
            spellCheck={false}
            aria-label={mode === "encode" ? "Text or URL to encode" : "Percent-encoded text to decode"}
            placeholder={
              mode === "encode"
                ? "https://example.com/search?q=café & more"
                : "https://example.com/search?q=caf%C3%A9%20%26%20more"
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
              <Icon name="globe" size={22} />
              <span>
                {error
                  ? "Fix the percent sequences and the result appears here."
                  : mode === "encode"
                    ? "The encoded URL appears here as you type."
                    : "Decoded text appears here once the input is valid."}
              </span>
            </div>
          )
        }
      />

      {parsed && (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Protocol" value={parsed.protocol || "—"} hint="scheme" />
            <StatCard
              label={`Host${parsed.port ? `:${parsed.port}` : ""}`}
              value={<span className="block truncate" title={parsed.host}>{parsed.host || "—"}</span>}
              hint={parsed.port ? `port ${parsed.port}` : "no explicit port"}
            />
            <StatCard
              label="Path"
              value={<span className="block truncate" title={parsed.pathname}>{parsed.pathname || "/"}</span>}
              hint={parsed.hash ? `#${parsed.hash}` : "no fragment"}
            />
            <StatCard
              emphasis
              label="Query params"
              value={parsed.params.length}
              hint={parsed.params.length === 0 ? "no query string" : "listed below"}
            />
          </div>

          {parsed.params.length > 0 && (
            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="table" size={14} /> Query parameters
                </span>
                <span className="wbHint">decoded values</span>
              </div>
              <div className="wbScroll">
                <table className="wbTable">
                  <thead>
                    <tr>
                      <th>Key</th>
                      <th>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.params.map((p, i) => (
                      <tr key={`${p.key}-${i}`}>
                        <td className="font-mono text-[0.78rem] break-all">{p.key}</td>
                        <td className="font-mono text-[0.78rem] break-all">{p.value === "" ? "—" : p.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      <p className="wbHint">
        Component mode escapes every reserved character, which is what you want for a query value or path segment. Full URL
        mode keeps the URL structure intact. Decoding treats <span className="mono">+</span> as a space, following the
        form-encoding convention. Everything runs in this tab; nothing is uploaded.
      </p>
    </div>
  );
}
