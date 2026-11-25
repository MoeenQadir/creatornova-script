"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { slugify, type SlugSeparator } from "@/lib/tools/slug.logic";
import {
  CopyButton,
  DualPane,
  SegmentedControl,
  StatCard,
  type SegOption,
} from "../shared/Workbench";

const SEPARATOR_OPTIONS: SegOption<SlugSeparator>[] = [
  { value: "-", label: "Hyphen", hint: "example-slug, recommended for URLs" },
  { value: "_", label: "Underscore", hint: "example_slug" },
];

const EXAMPLE = "Café & Crème — Summer 2026!";

export function SlugGenerator() {
  const [input, setInput] = useState(EXAMPLE);
  const [separator, setSeparator] = useState<SlugSeparator>("-");

  const output = useMemo(() => slugify(input, separator), [input, separator]);
  const words = useMemo(() => (output === "" ? 0 : output.split(separator).filter(Boolean).length), [output, separator]);

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Slug actions">
        <div className="wbGroup">
          <span className="wbLabel">Separator</span>
          <SegmentedControl
            options={SEPARATOR_OPTIONS}
            value={separator}
            onChange={setSeparator}
            ariaLabel="Word separator"
          />
        </div>

        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setInput(EXAMPLE)}>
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
          <CopyButton text={output} label="Copy slug" className="wbBtn wbBtnPrimary" />
        </div>
      </div>

      <div className="wbChips">
        {input.trim() === "" ? (
          <span className="wbChip">Waiting for a title</span>
        ) : (
          <span className="wbChip wbChipOk">Slug ready</span>
        )}
        {output !== "" && (
          <>
            <span className="wbChip">{output.length} characters</span>
            <span className="wbChip">
              {words} word{words === 1 ? "" : "s"}
            </span>
            <span className="wbChip">lowercase</span>
            <span className="wbChip">accents stripped</span>
          </>
        )}
        {input.trim() !== "" && output === "" && (
          <span className="wbChip wbChipWarn">No usable characters — add letters or digits</span>
        )}
      </div>

      <DualPane
        leftTitle={
          <>
            <Icon name="type" size={14} /> Title
          </>
        }
        leftHint="one line per slug"
        rightTitle={
          <>
            <Icon name="link" size={14} /> Slug
          </>
        }
        rightActions={<CopyButton text={output} label="Copy" />}
        left={
          <textarea
            id="slug-input"
            className="wbArea h-[180px]"
            spellCheck={false}
            aria-label="Title to turn into a slug"
            placeholder="e.g. Café & Crème — Summer 2026!"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        }
        right={
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {output ? (
              <>
                <p className="break-all font-mono text-[1.05rem] font-semibold leading-snug text-ink" aria-live="polite">
                  {output}
                </p>
                <p className="wbHint break-all">https://example.com/blog/{output}</p>
              </>
            ) : (
              <div className="wbEmpty">
                <Icon name="link" size={22} />
                <span>
                  {input.trim() === ""
                    ? "The slug appears here as you type a title."
                    : "That title has nothing a URL can keep. Try letters, digits or accented words."}
                </span>
              </div>
            )}
          </div>
        }
      />

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          emphasis
          label="Slug length"
          value={output.length}
          hint={output.length > 60 ? "longer than the 60-character rule of thumb" : "characters"}
          copyValue={output}
        />
        <StatCard label="Words" value={words} hint={`split on “${separator}”`} />
        <StatCard label="Separator" value={separator === "-" ? "Hyphen" : "Underscore"} hint={separator} />
        <StatCard
          label="Input"
          value={input.trim() === "" ? "—" : `${input.trim().length} chars`}
          hint="before normalisation"
        />
      </div>

      <p className="wbHint">
        Every slug is lowercased, accents are stripped (é → e) and anything that is not a latin letter or digit becomes the
        separator. That is how the tool is defined, so there are no extra toggles to get wrong. Use hyphens for public URLs;
        they read better and search engines treat them as word breaks. Everything runs in this tab; nothing is uploaded.
      </p>
    </div>
  );
}
