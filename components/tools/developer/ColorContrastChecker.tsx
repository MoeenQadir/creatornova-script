"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { contrastRatio, parseHexColor, wcagVerdict, type WcagVerdict } from "@/lib/tools/contrast.logic";
import { ColorField, CopyButton, MeterBar, SegmentedControl, StatCard } from "../shared/Workbench";

const PRESETS = [
  { value: "ink", label: "Ink on white", fg: "#14243A", bg: "#FFFFFF" },
  { value: "inverse", label: "White on ink", fg: "#FFFFFF", bg: "#14243A" },
  { value: "link", label: "Link blue", fg: "#2563EB", bg: "#FFFFFF" },
  { value: "muted", label: "Muted grey", fg: "#6B7280", bg: "#FFFFFF" },
  { value: "amber", label: "Amber on ink", fg: "#F59E0B", bg: "#14243A" },
] as const;

type PresetId = (typeof PRESETS)[number]["value"];

const CRITERIA: { key: keyof WcagVerdict; label: string; min: number; note: string }[] = [
  { key: "aaNormal", label: "AA normal text", min: 4.5, note: "Body copy below 18pt (24px)" },
  { key: "aaaNormal", label: "AAA normal text", min: 7, note: "Enhanced body copy" },
  { key: "aaLarge", label: "AA large text", min: 3, note: "18pt+, or 14pt+ bold" },
  { key: "aaaLarge", label: "AAA large text", min: 4.5, note: "Enhanced large text" },
];

/** Expand #rgb to #rrggbb so the native colour input always has a valid value. */
function safeHex(value: string, fallback: string): string {
  const hex = value.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(hex)) return `#${hex.toUpperCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex
      .split("")
      .map((c) => c + c)
      .join("")
      .toUpperCase()}`;
  }
  return fallback;
}

export function ColorContrastChecker() {
  const [fg, setFg] = useState("#14243A");
  const [bg, setBg] = useState("#FFFFFF");
  const [preset, setPreset] = useState<PresetId>("ink");

  const parsed = useMemo(() => {
    try {
      const f = parseHexColor(fg);
      const b = parseHexColor(bg);
      const ratio = contrastRatio(fg, bg);
      return { ratio, verdict: wcagVerdict(ratio), error: null as string | null, fg: f, bg: b };
    } catch (e) {
      return {
        ratio: null as number | null,
        verdict: null as WcagVerdict | null,
        error: (e as Error).message,
        fg: null,
        bg: null,
      };
    }
  }, [fg, bg]);

  const previewFg = safeHex(fg, "#000000");
  const previewBg = safeHex(bg, "#FFFFFF");
  const passing = parsed.verdict ? CRITERIA.filter((c) => parsed.verdict![c.key]).length : 0;

  function applyPreset(id: PresetId) {
    const p = PRESETS.find((x) => x.value === id);
    if (!p) return;
    setPreset(id);
    setFg(p.fg);
    setBg(p.bg);
  }

  const summary = parsed.ratio !== null && parsed.verdict
    ? [
        `Contrast ratio: ${parsed.ratio.toFixed(2)}:1`,
        `Foreground ${previewFg} on background ${previewBg}`,
        ...CRITERIA.map((c) => `${c.label} (${c.min}:1): ${parsed.verdict![c.key] ? "pass" : "fail"}`),
      ].join("\n")
    : "";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Contrast actions">
        <div className="wbGroup">
          <span className="wbLabel">Presets</span>
          <SegmentedControl
            ariaLabel="Colour pair preset"
            value={preset}
            onChange={applyPreset}
            options={PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          />
        </div>
        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn"
            title="Swap text and background colours"
            onClick={() => {
              setFg(previewBg);
              setBg(previewFg);
            }}
          >
            <Icon name="swap" size={15} /> Swap
          </button>
          <CopyButton text={summary} label="Copy report" />
        </div>
      </div>

      <div className="wbChips">
        {parsed.ratio !== null && parsed.verdict ? (
          <>
            <span className={`wbChip ${parsed.verdict.aaNormal ? "wbChipOk" : "wbChipBad"}`}>
              {parsed.ratio.toFixed(2)}:1
            </span>
            <span className={`wbChip ${parsed.verdict.aaNormal ? "wbChipOk" : "wbChipWarn"}`}>
              AA normal {parsed.verdict.aaNormal ? "passes" : "fails"}
            </span>
            <span className={`wbChip ${parsed.verdict.aaaNormal ? "wbChipOk" : "wbChipWarn"}`}>
              AAA normal {parsed.verdict.aaaNormal ? "passes" : "fails"}
            </span>
            <span className="wbChip">{passing} of 4 checks pass</span>
          </>
        ) : (
          <span className="wbChip">Pick two colours to measure the ratio</span>
        )}
      </div>

      {parsed.error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {parsed.error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="palette" size={14} /> Colours
            </span>
            <span className="wbHint">#RGB or #RRGGBB</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-4 p-3">
            <div className="flex flex-col gap-2">
              <ColorField id="cc-fg" label="Text" value={previewFg} onChange={setFg} />
              <p className="text-[0.74rem] leading-snug text-muted">
                The colour of the words. A lighter text colour on a light background is the most common
                accessibility failure on the web.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <ColorField id="cc-bg" label="Background" value={previewBg} onChange={setBg} />
              <p className="text-[0.74rem] leading-snug text-muted">
                The surface behind the words. Semi-transparent backgrounds cannot be checked exactly —
                flatten them to a solid colour first.
              </p>
            </div>

            <div
              className="rounded-xl border border-line p-4"
              style={{ background: previewBg, color: previewFg }}
            >
              <p className="m-0 text-[1.05rem] font-semibold leading-snug">
                The quick brown fox jumps over the lazy dog
              </p>
              <p className="m-0 mt-2 text-[1.5rem] font-bold leading-tight">Large heading preview</p>
              <p className="m-0 mt-2 text-[0.82rem] leading-relaxed opacity-85">
                Body text at the size you actually ship. Check the smallest size, not just the headline.
              </p>
            </div>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="gauge" size={14} /> WCAG result
            </span>
            <span className="wbHint">1:1 to 21:1</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {parsed.ratio !== null && parsed.verdict ? (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-[2.2rem] font-bold leading-none tabular-nums text-ink">
                    {parsed.ratio.toFixed(2)}
                  </span>
                  <span className="text-[0.9rem] font-semibold text-muted">: 1</span>
                </div>
                <MeterBar
                  value={(parsed.ratio / 21) * 100}
                  tone={parsed.verdict.aaNormal ? "success" : parsed.verdict.aaLarge ? "warning" : "danger"}
                  label="Distance along the 1–21 scale"
                  showValue
                />
                <div className="overflow-x-auto">
                  <table className="wbTable">
                    <thead>
                      <tr>
                        <th>Criterion</th>
                        <th className="text-right">Needs</th>
                        <th className="text-right">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CRITERIA.map((c) => {
                        const pass = parsed.verdict![c.key];
                        return (
                          <tr key={c.key}>
                            <td>
                              <div className="font-semibold">{c.label}</div>
                              <div className="text-[0.72rem] text-muted">{c.note}</div>
                            </td>
                            <td className="num">{c.min}:1</td>
                            <td className={`num font-semibold ${pass ? "text-success" : "text-danger"}`}>
                              {pass ? "Pass" : "Fail"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-[0.74rem] leading-snug text-muted">
                  The ratio is (L1 + 0.05) ÷ (L2 + 0.05), where L is relative luminance. It ignores font
                  weight, letter spacing and anti-aliasing, so a borderline pass can still read poorly.
                </p>
              </>
            ) : (
              <div className="wbEmpty">
                <Icon name="palette" size={22} />
                <span>Fix the hex value on the left to see the WCAG result.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {parsed.ratio !== null && parsed.verdict && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            emphasis
            label="Contrast ratio"
            value={`${parsed.ratio.toFixed(2)}:1`}
            hint="Higher is easier to read"
            copyValue={parsed.ratio.toFixed(2)}
          />
          <StatCard
            label="AA normal text"
            value={parsed.verdict.aaNormal ? "Pass" : "Fail"}
            hint="Needs 4.5:1 for body copy"
          />
          <StatCard
            label="AAA normal text"
            value={parsed.verdict.aaaNormal ? "Pass" : "Fail"}
            hint="Needs 7:1 for enhanced copy"
          />
          <StatCard
            label="Large text"
            value={parsed.verdict.aaLarge ? "Pass" : "Fail"}
            hint="Needs 3:1 at 18pt or 14pt bold"
          />
        </div>
      )}
    </div>
  );
}
