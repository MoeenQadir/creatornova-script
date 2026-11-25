"use client";

import { useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { countGroups, testRegex, validFlags } from "@/lib/tools/regex.logic";
import { CopyButton, StatCard } from "../shared/Workbench";

const FLAGS: { key: string; label: string; help: string }[] = [
  { key: "g", label: "g", help: "global: find every match, not just the first" },
  { key: "i", label: "i", help: "ignore case" },
  { key: "m", label: "m", help: "multiline: ^ and $ match each line" },
  { key: "s", label: "s", help: "dotall, . also matches newlines" },
  { key: "u", label: "u", help: "unicode, full code-point matching" },
  { key: "y", label: "y", help: "sticky, match only at lastIndex" },
];

interface Recipe {
  id: string;
  name: string;
  pattern: string;
  flags: string;
  sample: string;
  note: string;
}

const RECIPES: Recipe[] = [
  {
    id: "email",
    name: "Email address",
    pattern: "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
    flags: "g",
    sample: "Reach us at contact@example.com or sales@example.co.uk — invalid: hello@, @nope.com",
    note: "Practical inbox matcher. Full RFC 5322 validation needs a parser, not a regex.",
  },
  {
    id: "url",
    name: "URL",
    pattern: "https?:\\/\\/[^\\s\"'<>]+",
    flags: "gi",
    sample: "Docs: https://example.com/docs/start and http://example.com/a?b=1#c",
    note: "Matches http/https links up to the next whitespace or quote.",
  },
  {
    id: "ipv4",
    name: "IPv4 address",
    pattern: "\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b",
    flags: "g",
    sample: "Gateway 192.168.0.1, DNS 8.8.8.8, bad 999.1.1.1 and 10.0.0",
    note: "Each octet is capped at 255, so 999.1.1.1 is rejected.",
  },
  {
    id: "date",
    name: "ISO date",
    pattern: "\\b\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])\\b",
    flags: "g",
    sample: "Created 2026-11-17, updated 2026-13-01, draft 2026-02-31.",
    note: "Rejects month 13 and day 32; it does not know month lengths.",
  },
  {
    id: "hex",
    name: "Hex colour",
    pattern: "#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b",
    flags: "g",
    sample: "Brand: #2563eb, accent #0f9d8a, tint #fff, invalid #12345",
    note: "3 or 6 digit hex values, with or without mixed case.",
  },
  {
    id: "tag",
    name: "HTML tag",
    pattern: "</?([a-zA-Z][\\w-]*)(?:\\s[^<>]*)?>",
    flags: "g",
    sample: '<p class="lead">Hello</p> <img src="a.png" alt="" /> <!-- comment -->',
    note: "Captures the tag name in group 1. Comments and doctypes are skipped.",
  },
  {
    id: "dupes",
    name: "Repeated word",
    pattern: "\\b(\\w+)\\s+\\1\\b",
    flags: "gi",
    sample: "This is is a test of of the repeated word detector.",
    note: "Back-reference \\1 catches “is is” and “of of”.",
  },
  {
    id: "semver",
    name: "Semantic version",
    pattern: "\\bv?(\\d+)\\.(\\d+)\\.(\\d+)(?:-([0-9A-Za-z.-]+))?(?:\\+([0-9A-Za-z.-]+))?\\b",
    flags: "g",
    sample: "v2.1.0, 1.0.0-beta.3, 10.20.30+build.7, 2.0",
    note: "Major, minor and patch land in groups 1–3; prerelease and build metadata are optional.",
  },
];

interface Token {
  text: string;
  kind: "literal" | "class" | "group" | "quantifier" | "anchor" | "escape" | "alt" | "dot";
  hint: string;
}

function explainPattern(pattern: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  const push = (text: string, kind: Token["kind"], hint: string) => out.push({ text, kind, hint });
  while (i < pattern.length) {
    const c = pattern[i];
    if (c === "\\") {
      const next = pattern[i + 1] ?? "";
      const map: Record<string, string> = {
        d: "any digit 0–9",
        D: "any non-digit",
        w: "word character (letter, digit, _)",
        W: "non-word character",
        s: "whitespace",
        S: "non-whitespace",
        b: "word boundary",
        B: "non-boundary",
        n: "newline",
        t: "tab",
      };
      push(c + next, "escape", map[next] ?? `literal “${next}”`);
      i += 2;
      continue;
    }
    if (c === "[") {
      const end = pattern.indexOf("]", i + 1);
      const text = end === -1 ? pattern.slice(i) : pattern.slice(i, end + 1);
      push(text, "class", "character class: matches one of these characters");
      i += text.length;
      continue;
    }
    if (c === "(") {
      if (pattern.startsWith("(?:", i)) push("(?:", "group", "non-capturing group");
      else if (pattern.startsWith("(?<", i)) {
        const close = pattern.indexOf(">", i);
        const name = close === -1 ? "" : pattern.slice(i + 3, close);
        push(pattern.slice(i, close + 1), "group", `named capturing group “${name}”`);
        i = close + 1;
        continue;
      } else if (pattern.startsWith("(?=", i)) push("(?=", "group", "lookahead, must be followed by");
      else if (pattern.startsWith("(?!", i)) push("(?!", "group", "negative lookahead: must not be followed by");
      else if (pattern.startsWith("(?<=", i)) push("(?<=", "group", "lookbehind, must be preceded by");
      else if (pattern.startsWith("(?<!", i)) push("(?<!", "group", "negative lookbehind");
      else push("(", "group", "capturing group");
      i += out[out.length - 1].text.length;
      continue;
    }
    if (c === ")") {
      push(")", "group", "end of group");
      i += 1;
      continue;
    }
    if (c === "*" || c === "+" || c === "?") {
      const lazy = pattern[i + 1] === "?" ? "?" : "";
      const names: Record<string, string> = { "*": "zero or more", "+": "one or more", "?": "optional" };
      push(c + lazy, "quantifier", names[c] + (lazy ? ", lazy (as few as possible)" : ", greedy"));
      i += 1 + lazy.length;
      continue;
    }
    if (c === "{") {
      const end = pattern.indexOf("}", i);
      const text = end === -1 ? "{" : pattern.slice(i, end + 1);
      push(text, "quantifier", "repetition count");
      i += text.length;
      continue;
    }
    if (c === "^" || c === "$") {
      push(c, "anchor", c === "^" ? "start of string (or line with m)" : "end of string (or line with m)");
      i += 1;
      continue;
    }
    if (c === "|") {
      push(c, "alt", "alternation, either side");
      i += 1;
      continue;
    }
    if (c === ".") {
      push(c, "dot", "any character except newline (with s: any character)");
      i += 1;
      continue;
    }
    push(c, "literal", "literal character");
    i += 1;
  }
  return out;
}

function namedGroups(pattern: string): string[] {
  const out: string[] = [];
  const re = /\(\?<([A-Za-z_$][\w$]*)>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(pattern)) !== null) out.push(m[1]);
  return out;
}

const TOKEN_CLASS: Record<Token["kind"], string> = {
  literal: "border-line bg-white text-ink",
  class: "border-warning/40 bg-warning/10 text-warning",
  group: "border-action/40 bg-action/10 text-action",
  quantifier: "border-[#7c3aed]/40 bg-[#7c3aed]/10 text-[#7c3aed]",
  anchor: "border-danger/40 bg-danger/10 text-danger",
  escape: "border-success/40 bg-success/10 text-success",
  alt: "border-line-strong bg-canvas text-muted",
  dot: "border-line-strong bg-canvas text-muted",
};

export function RegexTester() {
  const [pattern, setPattern] = useState("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState(
    "Contact contact@example.com for support.\nPress desk: press@example.co.uk\nBroken address: hello@ and @nope.com",
  );
  const [replacement, setReplacement] = useState("[redacted]");
  const [mode, setMode] = useState<"matches" | "replace">("matches");
  const [recipeId, setRecipeId] = useState("email");
  const [showExplain, setShowExplain] = useState(false);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const result = useMemo(() => {
    const started = typeof performance !== "undefined" ? performance.now() : 0;
    const r = testRegex(pattern, flags, text, 500);
    const elapsed = typeof performance !== "undefined" ? performance.now() - started : 0;
    return { ...r, elapsed };
  }, [pattern, flags, text]);

  const groups = useMemo(() => countGroups(pattern), [pattern]);
  const names = useMemo(() => namedGroups(pattern), [pattern]);
  const tokens = useMemo(() => (showExplain ? explainPattern(pattern) : []), [showExplain, pattern]);
  const invalidFlags = !validFlags(flags);

  const replaceOutput = useMemo(() => {
    if (pattern === "" || result.error || invalidFlags) return "";
    try {
      const re = new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`);
      return text.replace(re, replacement);
    } catch {
      return "";
    }
  }, [pattern, flags, text, replacement, result.error, invalidFlags]);

  const segments = useMemo(() => {
    if (!result.matches.length) return null;
    const out: { text: string; match: number | null }[] = [];
    let cursor = 0;
    result.matches.forEach((m, i) => {
      if (m.index > cursor) out.push({ text: text.slice(cursor, m.index), match: null });
      out.push({ text: m.value, match: i });
      cursor = m.index + m.value.length;
    });
    if (cursor < text.length) out.push({ text: text.slice(cursor), match: null });
    return out;
  }, [result.matches, text]);

  const recipe = RECIPES.find((r) => r.id === recipeId) ?? RECIPES[0];

  function toggleFlag(key: string) {
    setFlags((prev) => (prev.includes(key) ? prev.replace(key, "") : prev + key));
  }

  function loadRecipe(id: string) {
    const r = RECIPES.find((x) => x.id === id);
    if (!r) return;
    setRecipeId(id);
    setPattern(r.pattern);
    setFlags(r.flags);
    setText(r.sample);
  }

  function focusMatch(index: number) {
    const m = result.matches[index];
    const el = inputRef.current;
    if (!m || !el) return;
    el.focus();
    el.setSelectionRange(m.index, m.index + m.value.length);
    const before = text.slice(0, m.index);
    const line = before.split("\n").length;
    el.scrollTop = Math.max(0, (line - 3) * 21);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Regex actions">
        <div className="wbGroup">
          <span className="wbLabel">Flags</span>
          {FLAGS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`wbSegBtn rounded-md border ${
                flags.includes(f.key) ? "border-action bg-action text-white" : "border-line-strong bg-white text-muted"
              } h-7 w-7 font-mono`}
              aria-pressed={flags.includes(f.key)}
              title={f.help}
              onClick={() => toggleFlag(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Library</span>
          <select
            className="wbBtn appearance-none pr-2"
            aria-label="Pattern library"
            value={recipeId}
            onChange={(e) => loadRecipe(e.target.value)}
          >
            {RECIPES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button type="button" className="wbBtn" onClick={() => loadRecipe(recipe.id)}>
            <Icon name="bookOpen" size={15} /> Load example
          </button>
        </div>

        <div className="wbGroup">
          <span className="wbLabel">Mode</span>
          <div className="wbSeg" role="group" aria-label="Result mode">
            <button type="button" className="wbSegBtn" aria-pressed={mode === "matches"} onClick={() => setMode("matches")}>
              Matches
            </button>
            <button type="button" className="wbSegBtn" aria-pressed={mode === "replace"} onClick={() => setMode("replace")}>
              Replace
            </button>
          </div>
          <button
            type="button"
            className="wbBtn"
            aria-pressed={showExplain}
            onClick={() => setShowExplain((v) => !v)}
          >
            Explain
          </button>
        </div>

        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setPattern("");
              setText("");
            }}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className={`wbChip ${result.error || invalidFlags ? "wbChipBad" : result.total > 0 ? "wbChipOk" : ""}`}>
          {result.error ? "invalid pattern" : invalidFlags ? "invalid flags" : `${result.total.toLocaleString()} match${result.total === 1 ? "" : "es"}`}
        </span>
        <span className="wbChip">
          {groups} capture group{groups === 1 ? "" : "s"}
        </span>
        <span className="wbChip">{flags === "" ? "no flags" : `flags ${flags}`}</span>
        {result.truncated && <span className="wbChip wbChipWarn">list capped at 500 — all matches still count</span>}
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="code" size={14} /> Pattern
          </span>
          <span className="wbHint">
            {groups} capture group{groups === 1 ? "" : "s"}
            {names.length > 0 ? ` (${names.join(", ")})` : ""}
          </span>
        </div>
        <div className="wbPaneBody flex items-center gap-1 px-3 py-2 font-mono text-[0.9rem]">
          <span className="select-none text-muted">/</span>
          <input
            className="min-w-0 flex-1 border-0 bg-transparent py-1 font-mono text-[0.9rem] text-ink outline-none"
            aria-label="Regular expression pattern"
            spellCheck={false}
            placeholder="your pattern"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
          />
          <span className="select-none text-muted">/</span>
          <span className="select-none font-semibold text-action">{flags}</span>
        </div>
        {recipe.note && pattern === recipe.pattern && (
          <p className="border-t border-line px-3 py-1.5 text-[0.78rem] text-muted">{recipe.note}</p>
        )}
      </div>

      {result.error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          Invalid pattern: {result.error}
        </p>
      )}
      {invalidFlags && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          Flags can only contain g, i, m, s, u and y, each at most once.
        </p>
      )}

      {showExplain && tokens.length > 0 && (
        <div className="wbChips rounded-xl border border-line bg-canvas p-2">
          {tokens.map((t, i) => (
            <span
              key={i}
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[0.76rem] ${TOKEN_CLASS[t.kind]}`}
              title={t.hint}
            >
              {t.text}
              <span className="font-sans text-[0.62rem] uppercase tracking-wide opacity-70">{t.kind}</span>
            </span>
          ))}
        </div>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="fileText" size={14} /> Test text
            </span>
            <span className="wbHint">{text.length.toLocaleString()} characters</span>
          </div>
          <div className="reMirrorWrap">
            <div className="reMirror" ref={mirrorRef} aria-hidden="true">
              {segments
                ? segments.map((s, i) =>
                    s.match == null ? (
                      <span key={i}>{s.text}</span>
                    ) : (
                      <span key={i} className={s.match % 2 === 0 ? "reMatch" : "reMatchAlt"}>
                        {s.text}
                      </span>
                    ),
                  )
                : text}
              {"\n"}
            </div>
            <textarea
              ref={inputRef}
              className="reInput"
              aria-label="Text to test"
              spellCheck={false}
              placeholder="Paste or type the text you want to test…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onScroll={(e) => {
                const el = e.currentTarget;
                if (mirrorRef.current) {
                  mirrorRef.current.scrollTop = el.scrollTop;
                  mirrorRef.current.scrollLeft = el.scrollLeft;
                }
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 border-t border-line bg-canvas px-3 py-1.5">
            <span className={`wbChip ${result.error ? "wbChipBad" : result.total > 0 ? "wbChipOk" : ""}`}>
              {result.error ? "no matches" : `${result.total.toLocaleString()} match${result.total === 1 ? "" : "es"}`}
            </span>
            <span className="wbChip">{result.elapsed.toFixed(1)} ms</span>
            {result.truncated && <span className="wbChip wbChipWarn">list capped at 500 — all matches still count</span>}
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name={mode === "replace" ? "swap" : "table"} size={14} /> {mode === "replace" ? "Replacement" : "Matches"}
            </span>
            {mode === "replace" ? (
              <CopyButton text={replaceOutput} label="Copy result" />
            ) : (
              <CopyButton
                text={result.matches.map((m) => m.value).join("\n")}
                label="Copy matches"
                copiedLabel="Copied"
              />
            )}
          </div>
          <div className="wbPaneBody">
            {mode === "replace" ? (
              <div className="flex h-[320px] flex-col">
                <div className="flex items-center gap-2 border-b border-line px-3 py-2">
                  <span className="wbLabel">With</span>
                  <input
                    className="input h-8 flex-1 py-1 font-mono text-[0.82rem]"
                    aria-label="Replacement text"
                    value={replacement}
                    onChange={(e) => setReplacement(e.target.value)}
                  />
                  <span className="wbHint whitespace-nowrap">$1, $&amp;, $&lt;name&gt;</span>
                </div>
                <textarea
                  className="wbArea h-[240px]"
                  readOnly
                  spellCheck={false}
                  aria-label="Text after replacement"
                  aria-live="polite"
                  value={replaceOutput}
                />
              </div>
            ) : result.matches.length === 0 ? (
              <div className="wbEmpty">
                <Icon name="search" size={22} />
                <span>{pattern === "" ? "Type a pattern to start matching." : "No matches in this text."}</span>
              </div>
            ) : (
              <div className="wbScroll h-[320px]">
                <table className="wbTable">
                  <thead>
                    <tr>
                      <th className="w-10">#</th>
                      <th className="w-16">Index</th>
                      <th>Match</th>
                      <th>Groups</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.matches.map((m, i) => (
                      <tr key={i} className="cursor-pointer" onClick={() => focusMatch(i)} title="Select this match in the text">
                        <td className="num text-muted">{i + 1}</td>
                        <td className="num text-muted">{m.index}</td>
                        <td>
                          <span className="rounded bg-action/10 px-1 py-0.5 font-mono text-[0.8rem] text-ink">
                            {m.value === "" ? "(empty)" : m.value}
                          </span>
                        </td>
                        <td className="font-mono text-[0.78rem] text-muted">
                          {m.groups.length === 0
                            ? "—"
                            : m.groups.map((g, gi) => (
                                <span key={gi} className="reGroupRow mr-2 inline-block">
                                  <span className="text-[0.68rem] uppercase text-action">
                                    {names[gi] ?? gi + 1}
                                  </span>{" "}
                                  {g === null ? "∅" : g === "" ? "(empty)" : g}
                                </span>
                              ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          emphasis
          label="Matches"
          value={result.error ? "—" : result.total.toLocaleString()}
          hint={result.truncated ? "List capped at 500, count is exact" : "Every match in the test text"}
        />
        <StatCard label="Capture groups" value={groups.toLocaleString()} hint={names.length > 0 ? names.join(", ") : "Numbered 1, 2, 3…"} />
        <StatCard label="Elapsed" value={`${result.elapsed.toFixed(1)} ms`} hint="Time to run this pattern once" />
        <StatCard
          label="Flags"
          value={invalidFlags ? "invalid" : flags || "none"}
          hint="g i m s u y"
        />
      </div>

      <p className="wbHint">
        Runs entirely in your browser with JavaScript&apos;s own RegExp engine, so what you test is exactly what the
        browser will run. That also means PCRE-only syntax such as \A, \K or possessive quantifiers will not work. Click
        a match to select it in the text. Patterns are capped at 500 listed matches to keep pathological backtracking
        from freezing the tab. The total count is still exact.
      </p>
    </div>
  );
}
