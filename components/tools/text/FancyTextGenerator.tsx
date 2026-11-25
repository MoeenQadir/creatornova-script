"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { FANCY_STYLES, MAX_FANCY_CHARS } from "@/lib/tools/fancytext.logic";
import { CopyButton } from "../shared/Workbench";

type Filter = "all" | "letters" | "decoration";
const LETTER_STYLES = FANCY_STYLES.filter((s) => s.kind !== "decoration");
const DECORATIONS = FANCY_STYLES.filter((s) => s.kind === "decoration");

export function FancyTextGenerator() {
  const [text, setText] = useState("Hello World 2026");
  const [filter, setFilter] = useState<Filter>("all");
  const [inner, setInner] = useState("bold");

  const results = useMemo(() => {
    const t = text.slice(0, MAX_FANCY_CHARS);
    if (t.trim() === "") return [];
    const base = LETTER_STYLES.find((s) => s.id === inner);
    const styled = base ? base.apply(t) : t;
    const list = filter === "letters" ? LETTER_STYLES : filter === "decoration" ? DECORATIONS : FANCY_STYLES;
    return list.map((s) => ({ style: s, out: s.kind === "decoration" ? s.apply(styled) : s.apply(t) }));
  }, [text, filter, inner]);

  const chars = Array.from(text).length;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Fancy text actions">
        <div className="wbGroup">
          <span className="wbLabel">Actions</span>
          <button type="button" className="wbBtn" onClick={() => setText("Hello World 2026")}>
            <Icon name="fileText" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setText("")} disabled={text === ""}>
            Clear
          </button>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="type" size={14} /> Your text
          </span>
          <span className="wbHint">
            {chars.toLocaleString()} / {MAX_FANCY_CHARS.toLocaleString()} characters
          </span>
        </div>
        <div className="wbPaneBody p-3">
          <label htmlFor="fancy-input" className="sr-only">
            Text to style
          </label>
          <textarea
            id="fancy-input"
            className="wbArea"
            style={{ height: "6.5rem" }}
            spellCheck={false}
            maxLength={MAX_FANCY_CHARS}
            placeholder="Type or paste the text you want to style…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      </div>

      {text.trim() === "" ? (
        <div className="wbEmpty">
          <Icon name="type" size={22} />
          <span>Type something above to see it in {FANCY_STYLES.length} Unicode styles.</span>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <div className="chipRow" role="group" aria-label="Show styles">
              {(
                [
                  ["all", `All ${FANCY_STYLES.length}`],
                  ["letters", `Letter styles (${LETTER_STYLES.length})`],
                  ["decoration", `Decorations (${DECORATIONS.length})`],
                ] as [Filter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`chip ${filter === id ? "chipActive" : ""}`}
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {filter !== "letters" && (
              <label className="flex items-center gap-2 text-[0.82rem] font-semibold text-ink">
                Letters inside decorations
                <select className="input h-9 w-auto py-1" value={inner} onChange={(e) => setInner(e.target.value)}>
                  <option value="plain">Plain</option>
                  {LETTER_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2" role="list" aria-label="Styled versions of your text">
            {results.map(({ style, out }) => (
              <div key={style.id} role="listitem" className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
                <div className="min-w-0">
                  <div className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">
                    {style.name} <span className="font-normal normal-case tracking-normal">· {style.hint}</span>
                  </div>
                  <div className="break-words text-[1.05rem] leading-snug text-ink">{out}</div>
                </div>
                <CopyButton text={out} label="" copiedLabel="✓" className="wbIconBtn shrink-0" ariaLabel={`Copy ${style.name} text`} />
              </div>
            ))}
          </div>
        </>
      )}

      <p className="wbHint">
        These are ordinary Unicode characters, not fonts, so they paste into bios, usernames and posts. Support varies by app and device: some show empty boxes. Screen readers may read styled letters one by one or skip them, so do not use them for important information or links.
      </p>
    </div>
  );
}
