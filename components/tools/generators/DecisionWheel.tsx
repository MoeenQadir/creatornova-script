"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { parseWheelEntries, planSpin, sliceAngle, wheelProblem, winnerAtRotation, WHEEL_MAX_ENTRIES } from "@/lib/tools/wheel.logic";
import { CopyButton } from "../shared/Workbench";

const SAMPLE = "Pizza\nSushi\nTacos\nBurgers\nSalad\nCurry";
const SIZE = 460;
const SPIN_MS = 4800;
const COLORS = ["#2563eb", "#db2777", "#16a34a", "#d97706", "#7c3aed", "#0891b2", "#dc2626", "#65a30d", "#c026d3", "#0d9488"];

function drawWheel(canvas: HTMLCanvasElement, entries: string[], rotation: number) {
  const dpr = typeof window === "undefined" ? 1 : Math.min(3, window.devicePixelRatio || 1);
  if (canvas.width !== SIZE * dpr) {
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, SIZE, SIZE);
  const c = SIZE / 2;
  const r = c - 6;
  const n = entries.length;
  const a = (Math.PI * 2) / Math.max(1, n);
  const base = (-Math.PI / 2) + (rotation * Math.PI) / 180;

  if (n === 0) {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = "#e5e7eb";
    ctx.fill();
  }
  const fontSize = n <= 8 ? 20 : n <= 16 ? 16 : n <= 28 ? 13 : 11;
  for (let i = 0; i < n; i++) {
    const start = base + i * a;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, r, start, start + a);
    ctx.closePath();
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(start + a / 2);
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const maxWidth = r * 0.66;
    let label = entries[i];
    if (ctx.measureText(label).width > maxWidth) {
      while (label.length > 1 && ctx.measureText(label + "…").width > maxWidth) label = label.slice(0, -1);
      label += "…";
    }
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 3;
    ctx.fillText(label, r - 16, 0);
    ctx.restore();
  }
  // hub
  ctx.beginPath();
  ctx.arc(c, c, 26, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(15,23,42,0.18)";
  ctx.stroke();
}

export function DecisionWheel() {
  const [text, setText] = useState(SAMPLE);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [removeAfter, setRemoveAfter] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const raf = useRef<number | null>(null);
  const entriesRef = useRef<string[]>([]);

  const entries = parseWheelEntries(text);
  entriesRef.current = entries;
  const problem = wheelProblem(entries);

  const redraw = useCallback((rot: number) => {
    if (canvas.current) drawWheel(canvas.current, entriesRef.current, rot);
  }, []);

  useEffect(() => {
    redraw(rotation);
  }, [entries.join("\n"), rotation, redraw]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    },
    [],
  );

  function finish(finalRotation: number, index: number) {
    const rest = finalRotation % 360;
    const name = entriesRef.current[index];
    setSpinning(false);
    setWinner(name);
    setHistory((h) => [name, ...h].slice(0, 12));
    if (removeAfter) {
      setText(entriesRef.current.filter((_, i) => i !== index).join("\n"));
      setRotation(0);
    } else {
      setRotation(rest);
    }
  }

  function spin() {
    if (problem || spinning) return;
    const plan = planSpin(entries.length, rotation);
    setWinner(null);
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      redraw(plan.rotation);
      finish(plan.rotation, plan.winner);
      return;
    }
    setSpinning(true);
    const from = rotation;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / SPIN_MS);
      const eased = 1 - Math.pow(1 - t, 4);
      redraw(from + (plan.rotation - from) * eased);
      if (t < 1) {
        raf.current = requestAnimationFrame(step);
      } else {
        raf.current = null;
        finish(plan.rotation, plan.winner);
      }
    };
    raf.current = requestAnimationFrame(step);
  }

  const landedOn = entries.length >= 2 ? winnerAtRotation(rotation, entries.length) : null;

  return (
    <div className="wb">
      <div className="wbGrid">
        <div className="wbPane min-w-0">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="pie" size={14} /> Wheel
            </span>
            <span className="wbHint">
              {entries.length} {entries.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          <div className="wbPaneBody flex flex-col items-center gap-3 p-3">
            <div className="relative w-full" style={{ maxWidth: SIZE }}>
              <canvas
                ref={canvas}
                className="block h-auto w-full rounded-full"
                style={{ aspectRatio: "1 / 1" }}
                aria-label={entries.length >= 2 ? `Wheel with ${entries.length} entries` : "Wheel waiting for entries"}
                data-rotation={rotation}
                data-landed={landedOn ?? ""}
                data-testid="wheel-canvas"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1"
                style={{ width: 0, height: 0, borderLeft: "14px solid transparent", borderRight: "14px solid transparent", borderTop: "28px solid #0f172a", filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.3))" }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" className="wbBtn wbBtnPrimary" onClick={spin} disabled={!!problem || spinning}>
                <Icon name="dice" size={15} /> {spinning ? "Spinning…" : "Spin the wheel"}
              </button>
              <label className="flex items-center gap-2 text-[0.88rem] font-semibold">
                <input type="checkbox" checked={removeAfter} onChange={(e) => setRemoveAfter(e.target.checked)} disabled={spinning} />
                Remove the winner after each spin
              </label>
            </div>
            <div className="w-full text-center" aria-live="polite">
              {winner !== null ? (
                <div className="rounded-xl border border-action/40 bg-action/5 px-4 py-3">
                  <div className="text-[0.7rem] font-bold uppercase tracking-wide text-muted">The wheel chose</div>
                  <div className="text-[1.4rem] font-bold text-action [overflow-wrap:anywhere]" data-testid="wheel-winner">
                    {winner}
                  </div>
                </div>
              ) : (
                <p className="text-[0.85rem] text-muted">{problem ?? "Press the button to spin."}</p>
              )}
            </div>
          </div>
        </div>

        <div className="wbPane min-w-0">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="alignLeft" size={14} /> Entries
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="wbBtn" onClick={() => setText(SAMPLE)} disabled={spinning}>
                Example
              </button>
              <button type="button" className="wbBtn wbBtnDanger" onClick={() => { setText(""); setWinner(null); setRotation(0); }} disabled={spinning || text === ""}>
                Clear
              </button>
            </div>
          </div>
          <div className="wbPaneBody">
            <textarea
              id="wheel-entries"
              className="wbArea"
              spellCheck={false}
              aria-label="Wheel entries, one per line"
              placeholder={"One entry per line\nPizza\nSushi"}
              value={text}
              disabled={spinning}
              onChange={(e) => {
                setText(e.target.value);
                setWinner(null);
              }}
            />
          </div>
          {history.length > 0 && (
            <div className="border-t border-line p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-[0.78rem] font-bold uppercase tracking-wide text-muted">Recent results</span>
                <CopyButton text={history.join("\n")} label="Copy" />
              </div>
              <ol className="flex flex-wrap gap-1.5">
                {history.map((h, i) => (
                  <li key={i} className="wbChip">
                    {h}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>

      <p className="wbHint">
        Up to {WHEEL_MAX_ENTRIES} entries, one per line. The winner is chosen first with your browser&apos;s secure random number generator, so every entry has exactly the same chance{entries.length >= 2 ? ` (1 in ${entries.length}, slices of ${sliceAngle(entries.length).toFixed(1)}°)` : ""}, and the spin is then drawn to stop on it. Duplicate lines count as extra chances. Nothing is uploaded, and the entries are cleared when you leave the page.
      </p>
    </div>
  );
}
