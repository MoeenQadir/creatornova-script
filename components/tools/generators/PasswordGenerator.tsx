"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  crackTimeLabel,
  estimateEntropyBits,
  generatePassphrase,
  generatePassword,
  passphraseEntropyBits,
  strengthLabel,
} from "@/lib/tools/password.logic";
import { downloadBlob } from "../shared/canvas";
import { CopyButton, MeterBar, SegmentedControl, SliderField } from "../shared/Workbench";

const SET_OPTIONS: { key: "lower" | "upper" | "digits" | "symbols"; label: string }[] = [
  { key: "lower", label: "Lowercase a–z" },
  { key: "upper", label: "Uppercase A–Z" },
  { key: "digits", label: "Numbers 0–9" },
  { key: "symbols", label: "Symbols !@#…" },
];

const SEPARATORS: { value: string; label: string }[] = [
  { value: "-", label: "hyphen (-)" },
  { value: "_", label: "underscore (_)" },
  { value: " ", label: "space" },
  { value: ".", label: "dot (.)" },
];

const LENGTH_PRESETS = [12, 16, 20, 32];
const COUNTS = [1, 5, 10, 25];

type Mode = "characters" | "passphrase";

/** Colours digits and symbols so a password is easy to read back. */
function Colored({ value }: { value: string }) {
  return (
    <>
      {Array.from(value).map((c, i) => (
        <span key={i} className={/[0-9]/.test(c) ? "text-action" : /[A-Za-z]/.test(c) ? undefined : "text-danger"}>
          {c}
        </span>
      ))}
    </>
  );
}

export function PasswordGenerator() {
  const [mode, setMode] = useState<Mode>("characters");
  const [length, setLength] = useState(16);
  const [sets, setSets] = useState({ lower: true, upper: true, digits: true, symbols: true });
  const [excludeSimilar, setExcludeSimilar] = useState(false);
  const [requireEach, setRequireEach] = useState(true);
  const [words, setWords] = useState(5);
  const [separator, setSeparator] = useState("-");
  const [capitalize, setCapitalize] = useState(true);
  const [includeNumber, setIncludeNumber] = useState(true);
  const [count, setCount] = useState(1);
  const [passwords, setPasswords] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(() => {
    setError(null);
    try {
      const one = () =>
        mode === "passphrase"
          ? generatePassphrase({ words, separator, capitalize, includeNumber })
          : generatePassword({ length, ...sets, excludeSimilar, requireEach });
      setPasswords(Array.from({ length: count }, one));
    } catch (e) {
      setPasswords([]);
      setError((e as Error).message);
    }
  }, [mode, words, separator, capitalize, includeNumber, length, sets, excludeSimilar, requireEach, count]);

  // A fresh password on arrival and whenever a setting changes, like the
  // generators built into password managers. Runs after hydration only, so the
  // static page never ships a password.
  useEffect(() => {
    generate();
  }, [generate]);

  const bits =
    mode === "passphrase"
      ? passphraseEntropyBits({ words, separator, capitalize, includeNumber })
      : estimateEntropyBits({ length, ...sets, excludeSimilar });

  const enabledSets = SET_OPTIONS.filter((o) => sets[o.key]).length;
  const strength = strengthLabel(bits);
  const first = passwords[0] ?? "";
  const all = passwords.join("\n");

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Password actions">
        <div className="wbGroup">
          <span className="wbLabel">Type</span>
          <SegmentedControl<Mode>
            ariaLabel="Password type"
            value={mode}
            onChange={setMode}
            options={[
              { value: "characters", label: "Random characters" },
              { value: "passphrase", label: "Memorable passphrase" },
            ]}
          />
        </div>
        <div className="wbGroup">
          <span className="wbLabel">How many</span>
          <SegmentedControl<string>
            ariaLabel="How many passwords"
            value={String(count)}
            onChange={(v) => setCount(Number(v))}
            options={COUNTS.map((n) => ({ value: String(n), label: String(n) }))}
          />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={generate}>
            <Icon name="rotateCw" size={15} /> New {mode === "passphrase" ? "passphrase" : "password"}
            {count > 1 ? "s" : ""}
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">{mode === "characters" ? `${length} characters` : `${words} words`}</span>
        {mode === "characters" && <span className="wbChip">{enabledSets} of 4 character types</span>}
        <span className={`wbChip ${bits < 60 ? "wbChipWarn" : "wbChipOk"}`}>
          {strength} · about {Math.round(bits)} bits
        </span>
        <span className="wbChip">made on your device</span>
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="key" size={14} /> Your {mode === "passphrase" ? "passphrase" : "password"}
            {count > 1 ? "s" : ""}
          </span>
          <div className="flex items-center gap-1.5">
            <CopyButton text={count > 1 ? all : first} label={count > 1 ? "Copy all" : "Copy"} className="wbBtn wbBtnPrimary" />
            {count > 1 && (
              <button
                type="button"
                className="wbBtn"
                onClick={() => downloadBlob(new Blob([all + "\n"], { type: "text/plain;charset=utf-8" }), "passwords.txt")}
              >
                <Icon name="download" size={15} /> .txt
              </button>
            )}
          </div>
        </div>
        <div className="wbPaneBody p-3">
          {count === 1 ? (
            <p
              className="min-h-[3.5rem] break-all rounded-xl border border-line bg-canvas px-4 py-3 font-mono text-[1.35rem] leading-snug text-ink"
              aria-live="polite"
              aria-label="Generated password"
            >
              {first ? <Colored value={first} /> : "…"}
            </p>
          ) : (
            <ol className="divide-y divide-line rounded-xl border border-line">
              {passwords.map((pw, i) => (
                <li key={i} className="flex items-center gap-3 px-3 py-1.5">
                  <span className="w-6 text-right text-[0.72rem] text-muted tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1 break-all font-mono text-[0.92rem]">
                    <Colored value={pw} />
                  </span>
                  <CopyButton text={pw} label="" copiedLabel="✓" className="wbIconBtn shrink-0" ariaLabel={`Copy password ${i + 1}`} />
                </li>
              ))}
            </ol>
          )}
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <MeterBar
              value={Math.min(100, (bits / 100) * 100)}
              tone={bits < 40 ? "danger" : bits < 60 ? "warning" : "success"}
              label={`Strength: ${strength}`}
              showValue={false}
            />
            <p className="text-[0.8rem] text-muted">
              Guessing it would take about <strong className="text-ink">{crackTimeLabel(bits)}</strong> at 10 billion
              tries a second.
            </p>
          </div>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="lock" size={14} /> Settings
          </span>
          <span className="wbHint">a new one appears as you change them</span>
        </div>
        <div className="wbPaneBody grid gap-5 p-3 md:grid-cols-2">
          {mode === "characters" ? (
            <>
              <div className="flex flex-col gap-2">
                <SliderField
                  id="pw-length"
                  label="Length"
                  value={length}
                  min={4}
                  max={128}
                  onChange={setLength}
                  format={(v) => `${v} characters`}
                />
                <div className="chipRow" role="group" aria-label="Common lengths">
                  {LENGTH_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`chip ${length === n ? "chipActive" : ""}`}
                      aria-pressed={length === n}
                      onClick={() => setLength(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p className="wbHint">16 or more is a good default. Use 20+ for email and banking.</p>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[0.82rem] font-semibold text-ink">Characters to use</span>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Character types">
                  {SET_OPTIONS.map((o) => (
                    <label key={o.key} className="wbSwitch">
                      <input
                        type="checkbox"
                        checked={sets[o.key]}
                        disabled={sets[o.key] && enabledSets === 1}
                        onChange={(e) => setSets((prev) => ({ ...prev, [o.key]: e.target.checked }))}
                      />
                      {o.label}
                    </label>
                  ))}
                </div>
                <label className="wbSwitch">
                  <input type="checkbox" checked={requireEach} onChange={(e) => setRequireEach(e.target.checked)} />
                  At least one of each chosen type
                </label>
                <label className="wbSwitch">
                  <input type="checkbox" checked={excludeSimilar} onChange={(e) => setExcludeSimilar(e.target.checked)} />
                  Avoid look-alikes (0 O o 1 l I |)
                </label>
              </div>
            </>
          ) : (
            <>
              <SliderField
                id="pw-words"
                label="Words"
                value={words}
                min={3}
                max={10}
                onChange={setWords}
                format={(v) => `${v} words`}
                hint="Words come from the EFF large word list (7,772 words), so each adds about 12.9 bits. Five words is strong; use six for a password manager's master password."
              />

              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="pw-sep" className="text-[0.82rem] font-semibold text-ink">
                    Word separator
                  </label>
                  <select id="pw-sep" className="select" value={separator} onChange={(e) => setSeparator(e.target.value)}>
                    {SEPARATORS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-2" role="group" aria-label="Passphrase options">
                  <label className="wbSwitch">
                    <input type="checkbox" checked={capitalize} onChange={(e) => setCapitalize(e.target.checked)} />
                    Capitalise each word
                  </label>
                  <label className="wbSwitch">
                    <input type="checkbox" checked={includeNumber} onChange={(e) => setIncludeNumber(e.target.checked)} />
                    Add a digit at the end
                  </label>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <p className="wbHint">
        Passwords are made in this tab from your browser&apos;s secure random generator (crypto.getRandomValues) and
        are never sent, saved or logged. Digits show in blue and symbols in red so you can read them back. The strength
        assumes an attacker knows your settings, which is the honest way to measure it. Passphrase words come from the{" "}
        <a href="https://www.eff.org/dice" target="_blank" rel="noopener noreferrer" className="underline">
          EFF large word list
        </a>{" "}
        (CC BY 3.0). Save the result in a password manager rather than reusing it.
      </p>
    </div>
  );
}
