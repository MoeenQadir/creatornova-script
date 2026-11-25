"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  analyzePassword,
  crackTimeScenarios,
  detectPatterns,
  generatePassphrase,
  generatePassword,
  passphraseBits,
  passwordChecklist,
  PASSPHRASE_WORDS,
} from "@/lib/tools/strength.logic";

/**
 * Password Strength Checker — entropy, five realistic crack-time models,
 * pattern detection, a practical requirement checklist and an offline
 * generator (random or diceware passphrase). Nothing is transmitted.
 */

const LABEL_STYLE: Record<string, { bar: string; chip: string; width: number }> = {
  "Very weak": { bar: "bg-danger", chip: "wbChipBad", width: 12 },
  Weak: { bar: "bg-[#ea580c]", chip: "wbChipWarn", width: 32 },
  Fair: { bar: "bg-warning", chip: "wbChipWarn", width: 56 },
  Strong: { bar: "bg-accent", chip: "wbChipOk", width: 80 },
  "Very strong": { bar: "bg-success", chip: "wbChipOk", width: 100 },
};

export function PasswordStrengthChecker() {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState<"password" | "passphrase">("password");
  const [length, setLength] = useState(20);
  const [useLower, setUseLower] = useState(true);
  const [useUpper, setUseUpper] = useState(true);
  const [useDigits, setUseDigits] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [avoidAmbiguous, setAvoidAmbiguous] = useState(true);
  const [words, setWords] = useState(5);
  const [separator, setSeparator] = useState("-");
  const [capitalize, setCapitalize] = useState(true);
  const [addNumber, setAddNumber] = useState(true);
  const [generated, setGenerated] = useState<string | null>(null);

  const analysis = useMemo(() => (pw === "" ? null : analyzePassword(pw)), [pw]);
  const patterns = useMemo(() => (pw === "" ? [] : detectPatterns(pw)), [pw]);
  const checklist = useMemo(() => (pw === "" ? [] : passwordChecklist(pw)), [pw]);
  const scenarios = useMemo(() => (analysis ? crackTimeScenarios(analysis.entropyBits) : []), [analysis]);
  const style = analysis ? LABEL_STYLE[analysis.label] : null;

  const composition = useMemo(() => {
    if (!pw) return null;
    return {
      lower: (pw.match(/[a-z]/g) ?? []).length,
      upper: (pw.match(/[A-Z]/g) ?? []).length,
      digits: (pw.match(/[0-9]/g) ?? []).length,
      symbols: (pw.match(/[^a-zA-Z0-9]/g) ?? []).length,
      unique: new Set(pw).size,
    };
  }, [pw]);

  function generate() {
    const value =
      mode === "password"
        ? generatePassword({ length, lower: useLower, upper: useUpper, digits: useDigits, symbols: useSymbols, avoidAmbiguous })
        : generatePassphrase({ words, separator, capitalize, addNumber });
    setGenerated(value);
    setPw(value);
    setShow(true);
  }

  async function copyValue(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  }

  const met = checklist.filter((c) => c.met).length;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Password actions">
        <div className="wbGroup">
          <button type="button" className="wbBtn" aria-pressed={show} onClick={() => setShow((v) => !v)}>
            <Icon name="eye" size={15} /> {show ? "Hide" : "Show"}
          </button>
          <button type="button" className="wbBtn" onClick={() => void copyValue(pw)} disabled={pw === ""}>
            <Icon name="copy" size={15} /> {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => {
              setPw("");
              setGenerated(null);
              setShow(false);
            }}
            disabled={pw === ""}
          >
            Clear
          </button>
        </div>
        <div className="wbGroup ml-auto">
          <span className="wbHint">Checked locally · never sent</span>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="lock" size={14} /> Password to check
          </span>
          {analysis && <span className={`wbChip ${style?.chip ?? ""}`}>{analysis.label}</span>}
        </div>
        <div className="wbPaneBody p-3">
          <input
            className="input w-full font-mono text-[0.95rem]"
            aria-label="Password to check"
            type={show ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            placeholder="Type or paste a password — it stays in this tab"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-canvas" aria-hidden="true">
            <div className={`h-full rounded-full transition-all ${style?.bar ?? ""}`} style={{ width: `${style?.width ?? 0}%` }} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {analysis ? (
              <>
                <span className="wbChip">{analysis.length} characters</span>
                <span className="wbChip">{analysis.poolSize}-character pool</span>
                <span className="wbChip">{analysis.entropyBits.toFixed(1)} bits</span>
                <span className="wbChip">{composition?.unique ?? 0} unique</span>
                <span className={`wbChip ${met === checklist.length ? "wbChipOk" : ""}`}>
                  {met}/{checklist.length} requirements
                </span>
              </>
            ) : (
              <span className="wbHint">Nothing is logged, stored or sent — this is pure arithmetic on your device.</span>
            )}
          </div>
        </div>
      </div>

      {analysis && composition && (
        <>
          <div className="wbGrid">
            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="clock" size={14} /> How long it survives
                </span>
                <span className="wbHint">average case, half the keyspace</span>
              </div>
              <div className="wbPaneBody">
                <table className="wbTable">
                  <thead>
                    <tr>
                      <th>Attacker</th>
                      <th>Rate</th>
                      <th className="text-right">Time to crack</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scenarios.map((s) => (
                      <tr key={s.id} title={s.assumption}>
                        <td className="font-semibold">{s.label}</td>
                        <td className="font-mono text-[0.74rem] text-muted">{s.rateLabel}</td>
                        <td className={`num font-semibold ${/instantly|seconds|minutes/.test(s.time) ? "text-danger" : /hours|days/.test(s.time) ? "text-warning" : "text-success"}`}>
                          {s.time}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="check" size={14} /> Requirements
                </span>
                <span className="wbHint">{met} of {checklist.length} met</span>
              </div>
              <div className="wbPaneBody p-2">
                <ul className="space-y-0.5">
                  {checklist.map((c) => (
                    <li key={c.id} className="flex items-start gap-2 rounded px-1.5 py-1 text-[0.82rem]" title={c.hint}>
                      <span className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[0.65rem] font-bold ${c.met ? "bg-success/15 text-success" : "bg-danger/10 text-danger"}`}>
                        {c.met ? "✓" : "✕"}
                      </span>
                      <span className={c.met ? "text-ink" : "text-muted"}>{c.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="wbGrid">
            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="chart" size={14} /> Composition
                </span>
              </div>
              <div className="wbPaneBody grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
                {[
                  { label: "Lowercase", value: composition.lower, pool: 26 },
                  { label: "Uppercase", value: composition.upper, pool: 26 },
                  { label: "Digits", value: composition.digits, pool: 10 },
                  { label: "Symbols", value: composition.symbols, pool: 33 },
                ].map((c) => (
                  <div key={c.label} className="rounded-lg border border-line bg-canvas p-2 text-center">
                    <div className="text-[1.15rem] font-bold tabular-nums text-ink">{c.value}</div>
                    <div className="text-[0.68rem] font-semibold uppercase tracking-wide text-muted">{c.label}</div>
                    <div className="text-[0.62rem] text-muted">{c.value > 0 ? `+${c.pool} pool` : "unused"}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="shield" size={14} /> Weak patterns found
                </span>
                <span className={`wbChip ${patterns.length === 0 ? "wbChipOk" : "wbChipBad"}`}>
                  {patterns.length === 0 ? "none" : `${patterns.length} found`}
                </span>
              </div>
              <div className="wbPaneBody p-3">
                {patterns.length === 0 ? (
                  <p className="wbHint">No dictionary word, sequence, repeat or substitution pattern detected. Keep it unique to this site.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {patterns.map((p) => (
                      <li key={p.id} className="rounded-lg border border-danger/25 bg-danger/5 px-2 py-1.5">
                        <div className="text-[0.82rem] font-semibold text-danger">{p.label}</div>
                        <div className="text-[0.76rem] text-ink">{p.detail}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="dice" size={14} /> Generator
          </span>
          <div className="wbSeg" role="group" aria-label="Generator mode">
            <button type="button" className="wbSegBtn" aria-pressed={mode === "password"} onClick={() => setMode("password")}>
              Random password
            </button>
            <button type="button" className="wbSegBtn" aria-pressed={mode === "passphrase"} onClick={() => setMode("passphrase")}>
              Passphrase
            </button>
          </div>
        </div>
        <div className="wbPaneBody p-3">
          {mode === "password" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="wbHint flex flex-col gap-1 sm:col-span-2">
                Length {length} characters
                <input
                  type="range"
                  min={8}
                  max={64}
                  value={length}
                  onChange={(e) => setLength(Number(e.target.value))}
                  className="accent-[var(--color-action)]"
                />
              </label>
              <div className="flex flex-wrap gap-3 sm:col-span-2">
                <label className="wbSwitch">
                  <input type="checkbox" checked={useLower} onChange={(e) => setUseLower(e.target.checked)} />
                  a–z
                </label>
                <label className="wbSwitch">
                  <input type="checkbox" checked={useUpper} onChange={(e) => setUseUpper(e.target.checked)} />
                  A–Z
                </label>
                <label className="wbSwitch">
                  <input type="checkbox" checked={useDigits} onChange={(e) => setUseDigits(e.target.checked)} />
                  0–9
                </label>
                <label className="wbSwitch">
                  <input type="checkbox" checked={useSymbols} onChange={(e) => setUseSymbols(e.target.checked)} />
                  !@#$
                </label>
                <label className="wbSwitch">
                  <input type="checkbox" checked={avoidAmbiguous} onChange={(e) => setAvoidAmbiguous(e.target.checked)} />
                  Avoid look-alikes (l/1/O/0)
                </label>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="wbHint flex flex-col gap-1">
                Words {words}
                <input
                  type="range"
                  min={3}
                  max={10}
                  value={words}
                  onChange={(e) => setWords(Number(e.target.value))}
                  className="accent-[var(--color-action)]"
                />
              </label>
              <label className="wbHint flex flex-col gap-1">
                Separator
                <select className="input h-8 py-1" value={separator} onChange={(e) => setSeparator(e.target.value)}>
                  <option value="-">hyphen ( - )</option>
                  <option value=".">dot ( . )</option>
                  <option value=" ">space</option>
                  <option value="_">underscore ( _ )</option>
                </select>
              </label>
              <label className="wbSwitch">
                <input type="checkbox" checked={capitalize} onChange={(e) => setCapitalize(e.target.checked)} />
                Capitalise each word
              </label>
              <label className="wbSwitch">
                <input type="checkbox" checked={addNumber} onChange={(e) => setAddNumber(e.target.checked)} />
                Append a two-digit number
              </label>
              <p className="wbHint sm:col-span-2">
                {words} words from a {PASSPHRASE_WORDS.length}-word list ≈ {passphraseBits(words, addNumber).toFixed(0)} bits of
                entropy: far stronger than a short random string and much easier to type from memory.
              </p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className="wbBtn wbBtnPrimary" onClick={generate}>
              <Icon name="zap" size={15} /> Generate
            </button>
            {generated && (
              <>
                <button type="button" className="wbBtn" onClick={() => void copyValue(generated)}>
                  <Icon name="copy" size={15} /> {copied ? "Copied" : "Copy result"}
                </button>
                <code className="min-w-0 flex-1 truncate rounded-lg border border-line bg-canvas px-2.5 py-1.5 font-mono text-[0.85rem] text-ink">
                  {show ? generated : "•".repeat(Math.min(32, generated.length))}
                </code>
              </>
            )}
          </div>
          <p className="wbHint mt-2">
            Generated with <code className="wbKbd">crypto.getRandomValues</code> — not Math.random. Store it in a password
            manager; the generator cannot remember it for you.
          </p>
        </div>
      </div>

      <p className="wbHint">
        Entropy assumes the password is randomly generated and unique. A human-chosen password that merely looks complex is
        usually weaker than its entropy score, which is why the pattern list matters more than the number. Reusing any
        password across sites defeats all of this.
      </p>
    </div>
  );
}
