"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { decodeEntities, encodeEntities } from "@/lib/tools/entities.logic";
import {
  CopyButton,
  DualPane,
  SegmentedControl,
  StatCard,
  type SegOption,
} from "../shared/Workbench";

type Mode = "encode" | "decode";

const MODE_OPTIONS: SegOption<Mode>[] = [
  { value: "encode", label: "Encode", hint: "Characters → entities" },
  { value: "decode", label: "Decode", hint: "Entities → characters" },
];

const ENCODE_EXAMPLE = `<div class="x">Tom & Jerry's café</div>`;
const DECODE_EXAMPLE = `&lt;div class=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s caf&#233;&lt;/div&gt;`;

const ENTITY_RE = /&(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g;

export function HtmlEntityCodec() {
  const [mode, setMode] = useState<Mode>("encode");
  const [allChars, setAllChars] = useState(false);
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    if (input === "") return { output: "", error: null as string | null };
    try {
      return {
        output: mode === "encode" ? encodeEntities(input, allChars ? "all" : "basic") : decodeEntities(input),
        error: null as string | null,
      };
    } catch {
      return {
        output: "",
        error: "A numeric entity in the input is out of range. Check values such as &#999999999;.",
      };
    }
  }, [mode, allChars, input]);

  const entityCount = useMemo(
    () => ((mode === "encode" ? output : input).match(ENTITY_RE) ?? []).length,
    [mode, output, input],
  );
  const numericCount = useMemo(() => (output.match(/&#\d+;/g) ?? []).length, [output]);
  const bytesIn = useMemo(() => new TextEncoder().encode(input).length, [input]);
  const bytesOut = useMemo(() => new TextEncoder().encode(output).length, [output]);

  function swap() {
    if (output === "") return;
    setInput(output);
    setMode((m) => (m === "encode" ? "decode" : "encode"));
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="HTML entity actions">
        <div className="wbGroup">
          <span className="wbLabel">Mode</span>
          <SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} ariaLabel="Conversion direction" />
        </div>

        {mode === "encode" && (
          <div className="wbGroup">
            <label className="wbSwitch">
              <input
                type="checkbox"
                checked={allChars}
                onChange={(e) => setAllChars(e.target.checked)}
                aria-label="Also convert non-ASCII characters to numeric entities"
              />
              Non-ASCII → numeric
            </label>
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
            label={mode === "encode" ? "Copy entities" : "Copy text"}
            className="wbBtn wbBtnPrimary"
          />
        </div>
      </div>

      <div className="wbChips">
        {input === "" ? (
          <span className="wbChip">Waiting for input</span>
        ) : error ? (
          <span className="wbChip wbChipBad">Invalid entity</span>
        ) : (
          <span className="wbChip wbChipOk">{mode === "encode" ? "Entities escaped" : "Entities decoded"}</span>
        )}
        {input !== "" && !error && (
          <span className="wbChip">
            {entityCount} entity reference{entityCount === 1 ? "" : "s"}
          </span>
        )}
        {input !== "" && (
          <span className="wbChip">
            {input.length.toLocaleString()} → {output.length.toLocaleString()} characters
          </span>
        )}
        {input !== "" && (
          <span className="wbChip">
            {bytesIn} B → {bytesOut} B
          </span>
        )}
        {mode === "encode" && allChars && numericCount > 0 && (
          <span className="wbChip wbChipWarn">{numericCount} numeric escape{numericCount === 1 ? "" : "s"}</span>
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
            <Icon name="code" size={14} /> Input
          </>
        }
        leftHint={mode === "encode" ? "raw HTML or text" : "entity references"}
        rightTitle={
          <>
            <Icon name="braces" size={14} /> {mode === "encode" ? "Entities" : "Decoded"}
          </>
        }
        rightActions={<CopyButton text={output} label="Copy" />}
        left={
          <textarea
            id="ent-input"
            className="wbArea"
            spellCheck={false}
            aria-label={mode === "encode" ? "Text or HTML to encode" : "HTML entities to decode"}
            placeholder={
              mode === "encode"
                ? `<div class="x">Tom & Jerry's café</div>`
                : "&lt;div class=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s caf&#233;&lt;/div&gt;"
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
                  ? "Fix the entity reference and the result appears here."
                  : mode === "encode"
                    ? "Escaped text appears here as you type."
                    : "Decoded text appears here as you type."}
              </span>
            </div>
          )
        }
      />

      {input !== "" && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Input" value={`${input.length.toLocaleString()} chars`} hint={`${bytesIn} UTF-8 bytes`} />
          <StatCard
            emphasis
            label="Output"
            value={`${output.length.toLocaleString()} chars`}
            hint={`${bytesOut} UTF-8 bytes`}
            copyValue={output}
          />
          <StatCard
            label="Entity references"
            value={entityCount}
            hint={mode === "encode" ? "written in the output" : "found in the input"}
          />
          <StatCard
            label="Numeric escapes"
            value={numericCount}
            hint={mode === "encode" && allChars ? "numeric escapes written" : "numeric escapes in the output"}
          />
        </div>
      )}

      <p className="wbHint">
        Encoding replaces the five markup-sensitive characters (and optionally every non-ASCII character) with entity
        references, so a browser shows them literally. This is not HTML sanitisation. Never rely on it to make untrusted
        markup safe. Everything runs in this tab; nothing is uploaded.
      </p>
    </div>
  );
}
