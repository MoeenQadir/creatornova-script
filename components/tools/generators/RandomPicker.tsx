"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import {
  DICE_SIDES,
  flipCoins,
  makeTeams,
  parseList,
  pickFromList,
  rollDice,
  shuffle,
} from "@/lib/tools/randompick.logic";
import { CopyButton, SegmentedControl, StatCard, type SegOption } from "../shared/Workbench";

type Mode = "pick" | "coin" | "dice" | "teams";

const MODES: SegOption<Mode>[] = [
  { value: "pick", label: "Name picker", hint: "pick winners from a list" },
  { value: "coin", label: "Coin flip" },
  { value: "dice", label: "Dice roller" },
  { value: "teams", label: "Team maker", hint: "split a list into groups" },
];

const SAMPLE = "Amina\nBilal\nChloe\nDmitri\nEmeka\nFatima";

type Outcome =
  | { kind: "pick"; items: string[] }
  | { kind: "order"; items: string[] }
  | { kind: "coin"; items: string[] }
  | { kind: "dice"; items: number[]; sides: number }
  | { kind: "teams"; teams: string[][] };

export function RandomPicker() {
  const [mode, setMode] = useState<Mode>("pick");
  const [list, setList] = useState(SAMPLE);
  const [count, setCount] = useState(1);
  const [unique, setUnique] = useState(true);
  const [coins, setCoins] = useState(1);
  const [dice, setDice] = useState(2);
  const [sides, setSides] = useState(6);
  const [teamCount, setTeamCount] = useState(2);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  function run(kind?: "order") {
    setError(null);
    try {
      let next: Outcome;
      let line: string;
      if (mode === "pick") {
        const items = parseList(list);
        if (kind === "order") {
          const order = shuffle(items);
          next = { kind: "order", items: order };
          line = `Shuffled: ${order.join(", ")}`;
        } else {
          const picked = pickFromList(items, count, unique);
          next = { kind: "pick", items: picked };
          line = `Picked: ${picked.join(", ")}`;
        }
      } else if (mode === "coin") {
        const flips = flipCoins(coins);
        next = { kind: "coin", items: flips };
        line = `Coin: ${flips.join(", ")}`;
      } else if (mode === "dice") {
        const rolls = rollDice(dice, sides);
        next = { kind: "dice", items: rolls, sides };
        line = `${dice}d${sides}: ${rolls.join(" + ")} = ${rolls.reduce((a, b) => a + b, 0)}`;
      } else {
        const teams = makeTeams(parseList(list), teamCount);
        next = { kind: "teams", teams };
        line = `Teams: ${teams.map((t, i) => `${i + 1}) ${t.join(", ")}`).join(" | ")}`;
      }
      setOutcome(next);
      setHistory((h) => [line, ...h].slice(0, 8));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const needsList = mode === "pick" || mode === "teams";
  const entries = parseList(list).length;

  const resultText = !outcome
    ? ""
    : outcome.kind === "teams"
      ? outcome.teams.map((t, i) => `Team ${i + 1}: ${t.join(", ")}`).join("\n")
      : outcome.kind === "dice"
        ? `${outcome.items.join(" + ")} = ${outcome.items.reduce((a, b) => a + b, 0)}`
        : outcome.items.join(", ");

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Random picker mode">
        <div className="wbGroup">
          <span className="wbLabel">Mode</span>
          <SegmentedControl options={MODES} value={mode} onChange={(m) => { setMode(m); setOutcome(null); setError(null); }} ariaLabel="Mode" />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => run()}>
            <Icon name="dice" size={15} /> {mode === "coin" ? "Flip" : mode === "dice" ? "Roll" : mode === "teams" ? "Make teams" : "Pick"}
          </button>
          {mode === "pick" && (
            <button type="button" className="wbBtn" onClick={() => run("order")}>
              <Icon name="sort" size={15} /> Shuffle order
            </button>
          )}
          <CopyButton text={resultText} label="Copy result" />
        </div>
      </div>

      {error && <p className="text-[0.82rem] font-semibold text-danger" role="alert">{error}</p>}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="alignLeft" size={14} /> {needsList ? "Entries" : "Options"}
            </span>
            {needsList && <span className="wbHint">{entries} entr{entries === 1 ? "y" : "ies"} · one per line, or comma separated</span>}
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {needsList && (
              <textarea className="wbArea min-h-[10rem]" aria-label="Entries, one per line" value={list} onChange={(e) => setList(e.target.value)} placeholder="One name per line…" spellCheck={false} />
            )}
            {mode === "pick" && (
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-[0.85rem] font-semibold">
                  Winners
                  <input className="input w-20" type="number" min={1} max={1000} value={count} onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))} />
                </label>
                <label className="flex items-center gap-1.5 text-[0.85rem] font-semibold">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--color-action)]" checked={unique} onChange={(e) => setUnique(e.target.checked)} />
                  No repeats
                </label>
              </div>
            )}
            {mode === "teams" && (
              <label className="flex items-center gap-2 text-[0.85rem] font-semibold">
                Number of teams
                <input className="input w-20" type="number" min={2} max={50} value={teamCount} onChange={(e) => setTeamCount(Math.max(2, Number(e.target.value) || 2))} />
              </label>
            )}
            {mode === "coin" && (
              <label className="flex items-center gap-2 text-[0.85rem] font-semibold">
                Coins to flip
                <input className="input w-24" type="number" min={1} max={1000} value={coins} onChange={(e) => setCoins(Math.max(1, Number(e.target.value) || 1))} />
              </label>
            )}
            {mode === "dice" && (
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-[0.85rem] font-semibold">
                  Dice
                  <input className="input w-20" type="number" min={1} max={100} value={dice} onChange={(e) => setDice(Math.max(1, Number(e.target.value) || 1))} />
                </label>
                <label className="flex items-center gap-2 text-[0.85rem] font-semibold">
                  Sides
                  <select className="wbBtn appearance-none pr-2" value={sides} onChange={(e) => setSides(Number(e.target.value))}>
                    {DICE_SIDES.map((s) => (
                      <option key={s} value={s}>d{s}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="star" size={14} /> Result
            </span>
          </div>
          <div className="wbPaneBody flex min-h-[10rem] flex-col items-center justify-center gap-3 p-4 text-center" aria-live="polite">
            {!outcome && (
              <div className="wbEmpty">
                <Icon name="dice" size={22} />
                <span>Press the button to get a result.</span>
              </div>
            )}
            {outcome?.kind === "pick" && (
              <div className="flex flex-wrap justify-center gap-2">
                {outcome.items.map((it, i) => (
                  <span key={`${it}-${i}`} className="rounded-xl border border-action/40 bg-action/5 px-4 py-2 text-[1.3rem] font-bold text-action">{it}</span>
                ))}
              </div>
            )}
            {outcome?.kind === "order" && (
              <ol className="list-decimal space-y-1 pl-6 text-left text-[1rem]">
                {outcome.items.map((it, i) => (
                  <li key={`${it}-${i}`}>{it}</li>
                ))}
              </ol>
            )}
            {outcome?.kind === "coin" && (
              <>
                <div className="flex flex-wrap justify-center gap-2">
                  {outcome.items.slice(0, 60).map((it, i) => (
                    <span key={i} className={`flex h-14 w-14 items-center justify-center rounded-full border-2 text-[0.75rem] font-bold ${it === "Heads" ? "border-amber-400 bg-amber-50 text-amber-700" : "border-slate-400 bg-slate-50 text-slate-600"}`}>{it}</span>
                  ))}
                </div>
                {outcome.items.length > 1 && (
                  <p className="wbHint">
                    {outcome.items.filter((x) => x === "Heads").length} heads · {outcome.items.filter((x) => x === "Tails").length} tails
                  </p>
                )}
              </>
            )}
            {outcome?.kind === "dice" && (
              <>
                <div className="flex flex-wrap justify-center gap-2">
                  {outcome.items.slice(0, 60).map((it, i) => (
                    <span key={i} className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-line bg-white text-[1.4rem] font-bold tabular-nums">{it}</span>
                  ))}
                </div>
                <p className="text-[1.05rem] font-semibold">Total: {outcome.items.reduce((a, b) => a + b, 0)}</p>
              </>
            )}
            {outcome?.kind === "teams" && (
              <div className="grid w-full gap-2 text-left sm:grid-cols-2">
                {outcome.teams.map((team, i) => (
                  <div key={i} className="rounded-xl border border-line bg-white p-3">
                    <div className="mb-1 text-[0.7rem] font-bold uppercase tracking-wide text-muted">Team {i + 1} · {team.length}</div>
                    <ul className="space-y-0.5 text-[0.9rem]">
                      {team.map((m, j) => (
                        <li key={`${m}-${j}`}>{m}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {history.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-1">
          <StatCard label="Recent results" value={<ul className="space-y-0.5 text-[0.82rem] font-normal">{history.map((h, i) => (<li key={i} className="truncate">{h}</li>))}</ul>} />
        </div>
      )}

      <p className="wbHint">
        Randomness comes from your browser’s cryptographic generator with rejection sampling, so every entry and every die face is exactly equally likely. Nothing is stored or sent anywhere: closing the tab forgets the list.
      </p>
    </div>
  );
}
