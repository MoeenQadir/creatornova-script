"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { FileUpload } from "../shared/FileUpload";
import { downloadBlob } from "../shared/canvas";
import { formatXml, posToLine, validateXml } from "@/lib/tools/xml.logic";
import { CopyButton, DualPane, SegmentedControl, StatCard } from "../shared/Workbench";

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<catalog>
  <book id="101"><title>XML Basics</title><author>Ada Lovelace</author></book>
  <book id="102"><title>Markup at Scale</title><author>Grace Hopper</author></book>
</catalog>`;

type Indent = "2" | "4" | "tab";

interface XmlOutcome {
  output: string;
  error: string | null;
  tags: number;
}

export function XmlFormatter() {
  const [text, setText] = useState("");
  const [indent, setIndent] = useState<Indent>("2");

  const outcome = useMemo<XmlOutcome>(() => {
    if (text.trim() === "") return { output: "", error: null, tags: 0 };
    try {
      const tokens = validateXml(text);
      const unit = indent === "tab" ? "\t" : indent === "4" ? "    " : "  ";
      return {
        output: formatXml(text, unit),
        error: null,
        tags: tokens.filter((t) => t.kind === "open" || t.kind === "self").length,
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Invalid XML.";
      const at = /position (\d+)/.exec(msg);
      const loc = at ? posToLine(text, Number(at[1])) : null;
      return {
        output: "",
        error: loc ? `${msg} (line ${loc.line}, column ${loc.column})` : msg,
        tags: 0,
      };
    }
  }, [text, indent]);

  const bytesIn = useMemo(() => new TextEncoder().encode(text).length, [text]);
  const bytesOut = useMemo(() => new TextEncoder().encode(outcome.output).length, [outcome.output]);
  const linesOut = outcome.output === "" ? 0 : outcome.output.split("\n").length;

  async function loadFile(file: File) {
    setText(await file.text());
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="XML formatter actions">
        <div className="wbGroup">
          <span className="wbLabel">Indent</span>
          <SegmentedControl<Indent>
            ariaLabel="Indent width"
            value={indent}
            onChange={setIndent}
            options={[
              { value: "2", label: "2 spaces" },
              { value: "4", label: "4 spaces" },
              { value: "tab", label: "Tab" },
            ]}
          />
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Actions</span>
          <button type="button" className="wbBtn" onClick={() => setText(SAMPLE)}>
            <Icon name="fileText" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setText("")} disabled={text === ""}>
            Clear
          </button>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <CopyButton text={outcome.output} label="Copy" copiedLabel="Copied" />
          <button
            type="button"
            className="wbBtn"
            onClick={() => downloadBlob(new Blob([outcome.output], { type: "application/xml" }), "formatted.xml")}
            disabled={!outcome.output}
          >
            <Icon name="fileText" size={15} /> .xml
          </button>
        </div>
      </div>

      <div className="wbChips">
        {outcome.error ? (
          <span className="wbChip wbChipBad">✕ Not well-formed</span>
        ) : outcome.output ? (
          <span className="wbChip wbChipOk">✓ Well-formed</span>
        ) : (
          <span className="wbChip">Waiting for XML</span>
        )}
        {text !== "" && <span className="wbChip">{bytesIn.toLocaleString()} bytes in</span>}
        {outcome.output && (
          <>
            <span className="wbChip">{outcome.tags.toLocaleString()} tags</span>
            <span className="wbChip">{bytesOut.toLocaleString()} bytes out</span>
            <span className="wbChip">{linesOut.toLocaleString()} lines</span>
          </>
        )}
        {outcome.error && <span className="wbChip wbChipBad">matching tags required</span>}
      </div>

      {outcome.error && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-3" role="alert">
          <strong className="text-[0.88rem] text-danger">This XML isn't well-formed</strong>
          <p className="mt-1 break-words font-mono text-[0.8rem] leading-relaxed text-ink">{outcome.error}</p>
          <p className="mt-1 text-[0.78rem] text-muted">
            Every opening tag needs a matching close, attribute values need quotes, and comments must be closed.
          </p>
        </div>
      )}

      {outcome.output && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard emphasis label="Tags" value={outcome.tags.toLocaleString()} hint="Opening and self-closing elements" />
          <StatCard label="Input size" value={`${bytesIn.toLocaleString()} B`} hint="Pasted or opened file" />
          <StatCard label="Output size" value={`${bytesOut.toLocaleString()} B`} hint="After indentation" />
          <StatCard label="Lines" value={linesOut.toLocaleString()} hint="One element per line" />
        </div>
      )}

      <FileUpload
        id="xf-file"
        accept=".xml,.txt"
        label="Open an XML file"
        hint="or paste the markup below"
        onFile={(file) => {
          void loadFile(file);
        }}
      />

      <DualPane
        leftTitle={
          <>
            <Icon name="fileText" size={14} /> XML in
          </>
        }
        rightTitle={
          <>
            <Icon name="code" size={14} /> Formatted XML
          </>
        }
        leftHint={text === "" ? "paste or open a file" : `${bytesIn.toLocaleString()} bytes`}
        rightHint={outcome.output ? `${linesOut.toLocaleString()} lines` : "—"}
        rightActions={outcome.output ? <CopyButton text={outcome.output} label="Copy" /> : undefined}
        left={
          <div className="wbPaneBody">
            <textarea
              id="xf-text"
              className="wbArea"
              spellCheck={false}
              aria-label="XML to format"
              placeholder={'<?xml version="1.0"?>\n<catalog>\n  <book id="101"><title>XML Basics</title></book>\n</catalog>'}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        }
        right={
          <div className="wbPaneBody">
            {outcome.output ? (
              <pre className="wbCode" aria-label="Formatted XML" aria-live="polite">
                {outcome.output}
              </pre>
            ) : (
              <div className="wbEmpty">
                <Icon name="fileText" size={22} />
                <span>
                  {text.trim() === ""
                    ? "Paste XML or open a file on the left. The indented, validated version appears here."
                    : "Fix the error above and the formatted XML will appear here."}
                </span>
              </div>
            )}
          </div>
        }
      />

      <p className="wbHint">
        A dependency-free engine validates well-formedness (matching tags, quoted attributes, closed comments) and then
        pretty-prints. The file is read locally with the browser's File API. Nothing is uploaded.
      </p>
    </div>
  );
}
