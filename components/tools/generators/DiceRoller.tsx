"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { DICE_MAX_COUNT, diceProblem, diceRange, diceTotal, formatDiceNotation, parseDiceNotation, pipPositions, totalOdds, type DiceSpec } from "@/lib/tools/dice.logic";
import { cryptoInt, rollDice } from "@/lib/tools/randompick.logic";
import { CopyButton, SegmentedControl, StatCard } from "../shared/Workbench";
import { NumberField, num } from "../shared/Fields";

const SIDES = [4, 6, 8, 10, 12, 20, 100];
const ROLL_MS = 600;

function Die({ value, sides, rolling }: { value: number; sides: number; rolling: boolean }) {
  const base = "relative flex h-[68px] w-[68px] items-center justify-center rounded-2xl border-2 border-ink/80 bg-white shadow-[0_3px_0_rgba(15,23,42,0.25)]";
  if (sides === 6) {
    const pips = pipPositions(value);
    return (
      <div className={`${base} ${rolling ? "opacity-80" : ""}`} aria-label={`Die showing ${value}`} role="img">
        <div className="grid h-[48px] w-[48px] grid-cols-3 grid-rows-3 place-items-center">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={`h-[10px] w-[10px] rounded-full ${pips.includes(i) ? "bg-ink" : "bg-transparent"}`} />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className={`${base} ${rolling ? "opacity-80" : ""}`} aria-label={`d${sides} showing ${value}`} role="img">
      <span className={`font-bold tabular-nums text-ink ${String(value).length > 2 ? "text-[1.05rem]" : "text-[1.4rem]"}`}>{value}</span>
      <span className="absolute bottom-0.5 right-1.5 text-[0.55rem] font-bold uppercase text-muted">d{sides}</span>
    </div>
  );
}

export function DiceRoller() {
  const [spec, setSpec] = useState<DiceSpec>({ count: 2, sides: 6, modifier: 0 });
  const [text, setText] = useState("2d6");
  const [rolls, setRolls] = useState<number[]>([]);
  const [shown, setShown] = useState<number[]>([]);
  const [rolled, setRolled] = useState<DiceSpec | null>(null);
  const [rolling, setRolling] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const timers = useRef<{ tick: number | null; end: number | null }>({ tick: null, end: null });

  useEffect(
    () => () => {
      if (timers.current.tick !== null) window.clearInterval(timers.current.tick);
      if (timers.current.end !== null) window.clearTimeout(timers.current.end);
    },
    [],
  );

  function update(next: DiceSpec) {
    setSpec(next);
    setText(formatDiceNotation(next));
    setProblem(diceProblem(next));
  }

  function onNotation(v: string) {
    setText(v);
    const parsed = parseDiceNotation(v);
    if (parsed) {
      setSpec(parsed);
      setProblem(null);
    } else {
      setProblem(v.trim() === "" ? null : "Use dice notation such as 2d6+3, d20 or 4d8-1.");
    }
  }

  function roll() {
    if (rolling) return;
    const err = diceProblem(spec);
    if (err) {
      setProblem(err);
      return;
    }
    const result = rollDice(spec.count, spec.sides);
    const finish = () => {
      setRolls(result);
      setShown(result);
      setRolled(spec);
      setRolling(false);
      const total = diceTotal(result, spec.modifier);
      const detail = spec.count <= 10 ? ` (${result.join(" + ")}${spec.modifier ? ` ${spec.modifier > 0 ? "+" : "−"} ${Math.abs(spec.modifier)}` : ""})` : "";
      setHistory((h) => [`${formatDiceNotation(spec)} = ${total}${detail}`, ...h].slice(0, 12));
    };
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      finish();
      return;
    }
    setRolling(true);
    // Cosmetic tumbling only: the real result above was already drawn with secure randomness.
    timers.current.tick = window.setInterval(() => setShown(Array.from({ length: spec.count }, () => cryptoInt(spec.sides) + 1)), 70);
    timers.current.end = window.setTimeout(() => {
      if (timers.current.tick !== null) window.clearInterval(timers.current.tick);
      timers.current.tick = null;
      finish();
    }, ROLL_MS);
  }

  const range = diceRange(spec);
  const total = rolled ? diceTotal(rolls, rolled.modifier) : null;
  const odds = rolled && !rolling ? totalOdds(rolled.count, rolled.sides) : [];
  const maxPercent = odds.reduce((m, o) => Math.max(m, o.percent), 0);
  const chance = odds.find((o) => rolled && o.total === diceTotal(rolls, 0));
  const customSides = !SIDES.includes(spec.sides);

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Dice options">
        <div className="wbGroup">
          <span className="wbLabel">Sides</span>
          <SegmentedControl
            ariaLabel="Number of sides"
            value={customSides ? "custom" : String(spec.sides)}
            onChange={(v) => v !== "custom" && update({ ...spec, sides: Number(v) })}
            options={[...SIDES.map((s) => ({ value: String(s), label: `d${s}` })), ...(customSides ? [{ value: "custom", label: `d${spec.sides}` }] : [])]}
          />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={roll} disabled={rolling || !!diceProblem(spec)}>
            <Icon name="dice" size={15} /> {rolling ? "Rolling…" : "Roll the dice"}
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => { setHistory([]); setRolled(null); setRolls([]); setShown([]); }} disabled={rolling || (history.length === 0 && !rolled)}>
            Clear
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <NumberField id="dice-count" label="Number of dice" value={String(spec.count)} onChange={(v) => update({ ...spec, count: Math.trunc(num(v)) })} min={1} step={1} hint={`1 to ${DICE_MAX_COUNT}`} />
        <NumberField id="dice-sides" label="Sides per die" value={String(spec.sides)} onChange={(v) => update({ ...spec, sides: Math.trunc(num(v)) })} min={2} step={1} hint="2 to 1,000" />
        <NumberField id="dice-mod" label="Modifier" value={String(spec.modifier)} onChange={(v) => update({ ...spec, modifier: Math.trunc(num(v)) })} min={-10000} step={1} hint="Added to the total" />
        <div className="flex flex-col gap-1">
          <label htmlFor="dice-notation" className="text-[0.82rem] font-semibold text-ink">
            Dice notation
          </label>
          <input id="dice-notation" className="input tabular-nums" value={text} onChange={(e) => onNotation(e.target.value)} spellCheck={false} placeholder="2d6+3" />
          <p className="text-[0.74rem] leading-snug text-muted">Type 3d8+2 or d20</p>
        </div>
      </div>

      {problem && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {problem}
        </p>
      )}

      <div className="wbPane">
        <div className="wbPaneBody flex min-h-[110px] flex-wrap items-center justify-center gap-3 p-4" aria-live="polite" data-testid="dice-tray">
          {shown.length > 0 ? (
            shown.map((v, i) => <Die key={i} value={v} sides={rolled?.sides ?? spec.sides} rolling={rolling} />)
          ) : (
            <p className="text-[0.9rem] text-muted">Choose your dice and press Roll the dice.</p>
          )}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard emphasis label="Total" value={total === null ? "—" : total.toLocaleString("en-US")} hint={rolled ? `${formatDiceNotation(rolled)}${rolled.count > 1 || rolled.modifier ? ` (dice add up to ${diceTotal(rolls, 0)})` : ""}` : "Roll to see the total"} copyValue={total === null ? undefined : String(total)} />
        <StatCard label="Roll" value={formatDiceNotation(spec)} hint={`${spec.count} ${spec.count === 1 ? "die" : "dice"}, ${spec.sides} sides`} />
        <StatCard label="Possible range" value={`${range.min.toLocaleString("en-US")} to ${range.max.toLocaleString("en-US")}`} hint="Lowest and highest total" />
        <StatCard label="Average" value={range.average.toLocaleString("en-US", { maximumFractionDigits: 2 })} hint="Expected total over many rolls" />
      </div>

      {chance && rolled && (
        <p className="text-[0.85rem] text-muted">
          A dice total of {chance.total} comes up {chance.ways} {chance.ways === 1 ? "way" : "ways"} out of {(rolled.sides ** rolled.count).toLocaleString("en-US")}, so about {chance.percent.toFixed(chance.percent < 1 ? 2 : 1)}% of rolls.
        </p>
      )}

      {history.length > 0 && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">Recent rolls</span>
            <CopyButton text={history.join("\n")} label="Copy" />
          </div>
          <ol className="flex flex-col gap-1 p-3 text-[0.88rem] tabular-nums">
            {history.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ol>
        </div>
      )}

      {odds.length > 0 && (
        <details className="wbPane">
          <summary className="wbPaneHead cursor-pointer">
            <span className="wbPaneTitle">Odds for every total of {formatDiceNotation({ ...rolled!, modifier: 0 })}</span>
          </summary>
          <div className="wbScroll max-h-72 overflow-auto">
            <table className="wbTable">
              <thead>
                <tr>
                  <th scope="col">Total</th>
                  <th scope="col">Ways</th>
                  <th scope="col">Chance</th>
                  <th scope="col" aria-label="Chart" />
                </tr>
              </thead>
              <tbody>
                {odds.map((o) => (
                  <tr key={o.total} className={o.total === diceTotal(rolls, 0) ? "font-semibold" : undefined}>
                    <td className="tabular-nums">{o.total + (rolled?.modifier ?? 0)}</td>
                    <td className="tabular-nums">{o.ways.toLocaleString("en-US")}</td>
                    <td className="tabular-nums">{o.percent.toFixed(o.percent < 1 ? 2 : 1)}%</td>
                    <td className="w-1/3">
                      <div className="h-2 rounded-full bg-action/70" style={{ width: `${(o.percent / maxPercent) * 100}%` }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <p className="wbHint">
        Every die is rolled with your browser&apos;s secure random number generator using rejection sampling, so each face is exactly equally likely and dice never influence each other. The tumbling animation is only for show: the result is drawn before it starts. Six-sided dice are drawn with pips, other dice show the number. Roll up to {DICE_MAX_COUNT} dice with 2 to 1,000 sides and add or subtract a modifier, as in tabletop role-playing games. The odds table covers up to six dice with up to 20 sides. Nothing is uploaded or stored.
      </p>
    </div>
  );
}
