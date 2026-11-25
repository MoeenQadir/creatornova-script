"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  CSS_UNITS,
  DEFAULT_CONTEXT,
  UNIT_LABELS,
  contextProblems,
  convertAll,
  formatCss,
  pxTable,
  type CssContext,
  type CssUnit,
} from "@/lib/tools/cssunits.logic";
import { NumberField } from "../shared/Fields";
import { CopyButton, StatCard } from "../shared/Workbench";

const num = (s: string) => (s.trim() === "" ? NaN : Number(s));

export function CssUnitConverter() {
  const [value, setValue] = useState("24");
  const [unit, setUnit] = useState<CssUnit>("px");
  const [root, setRoot] = useState(String(DEFAULT_CONTEXT.rootPx));
  const [parent, setParent] = useState(String(DEFAULT_CONTEXT.parentPx));
  const [vw, setVw] = useState(String(DEFAULT_CONTEXT.viewportWidth));
  const [vh, setVh] = useState(String(DEFAULT_CONTEXT.viewportHeight));

  const ctx: CssContext = useMemo(() => ({ rootPx: num(root), parentPx: num(parent), viewportWidth: num(vw), viewportHeight: num(vh) }), [root, parent, vw, vh]);
  const problems = useMemo(() => contextProblems(ctx), [ctx]);
  const amount = num(value);
  const results = useMemo(() => (problems.length === 0 && Number.isFinite(amount) ? convertAll(amount, unit, ctx) : null), [problems, amount, unit, ctx]);
  const table = useMemo(() => (problems.length === 0 ? pxTable(ctx) : []), [problems, ctx]);

  function reset() {
    setValue("24");
    setUnit("px");
    setRoot(String(DEFAULT_CONTEXT.rootPx));
    setParent(String(DEFAULT_CONTEXT.parentPx));
    setVw(String(DEFAULT_CONTEXT.viewportWidth));
    setVh(String(DEFAULT_CONTEXT.viewportHeight));
  }

  const rem = results ? `${formatCss(results.rem)}rem` : "";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="CSS unit converter actions">
        <div className="wbGroup">
          <span className="wbLabel">Quick</span>
          <div className="wbChips">
            {[12, 14, 16, 18, 20, 24, 32, 48].map((px) => (
              <button
                key={px}
                type="button"
                className="wbChip"
                onClick={() => {
                  setValue(String(px));
                  setUnit("px");
                }}
              >
                {px}px
              </button>
            ))}
          </div>
        </div>
        <div className="wbGroup">
          <CopyButton text={rem} label="Copy rem value" />
          <button type="button" className="wbBtn wbBtnDanger" onClick={reset}>
            Reset
          </button>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="ruler" size={14} /> Convert from
            </span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <NumberField id="cu-value" label="Value" value={value} onChange={setValue} min={-1000000} />
              <div className="flex flex-col gap-1">
                <label htmlFor="cu-unit" className="text-[0.82rem] font-semibold text-ink">
                  Unit
                </label>
                <select id="cu-unit" className="input" value={unit} onChange={(e) => setUnit(e.target.value as CssUnit)}>
                  {CSS_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {UNIT_LABELS[u]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="border-t border-line pt-3">
              <p className="mb-2 text-[0.78rem] font-bold uppercase tracking-wide text-muted">Context</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <NumberField id="cu-root" label="Root font size" value={root} onChange={setRoot} suffix="px" hint="What 1rem equals. Browsers default to 16." />
                <NumberField id="cu-parent" label="Parent font size" value={parent} onChange={setParent} suffix="px" hint="What 1em and 100% equal." />
                <NumberField id="cu-vw" label="Viewport width" value={vw} onChange={setVw} suffix="px" hint="Used for vw." />
                <NumberField id="cu-vh" label="Viewport height" value={vh} onChange={setVh} suffix="px" hint="Used for vh." />
              </div>
            </div>
            {problems.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-[0.85rem] text-danger" role="alert">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="swap" size={14} /> Results
            </span>
          </div>
          <div className="wbPaneBody p-3">
            {results ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {CSS_UNITS.map((u) => (
                  <StatCard key={u} label={u} value={formatCss(results[u])} copyValue={`${formatCss(results[u])}${u}`} emphasis={u === "rem"} />
                ))}
              </div>
            ) : (
              <div className="wbEmpty">
                <Icon name="ruler" size={22} />
                <span>{problems.length > 0 ? "Fix the context values to see results." : "Enter a number to convert."}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {table.length > 0 && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="table" size={14} /> Common sizes
            </span>
            <span className="wbHint">for a {formatCss(ctx.rootPx)}px root and {formatCss(ctx.parentPx)}px parent</span>
          </div>
          <div className="wbScroll overflow-x-auto">
            <table className="wbTable">
              <thead>
                <tr>
                  <th scope="col">px</th>
                  <th scope="col">rem</th>
                  <th scope="col">em</th>
                  <th scope="col">pt</th>
                </tr>
              </thead>
              <tbody>
                {table.map((r) => (
                  <tr key={r.px}>
                    <td>{r.px}</td>
                    <td>{formatCss(r.rem)}</td>
                    <td>{formatCss(r.em)}</td>
                    <td>{formatCss(r.pt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="wbHint">
        Absolute units follow the CSS reference sizes: 1 inch is 96 px, 72 pt or 6 pc, and 2.54 cm. rem, em, % and vw / vh depend on the context above, so change it to match your site. Nothing is uploaded.
      </p>
    </div>
  );
}
