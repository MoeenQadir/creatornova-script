"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { coinAngle, coinStats, type Side } from "@/lib/tools/coin.logic";
import { flipCoins } from "@/lib/tools/randompick.logic";
import { CopyButton, MeterBar, StatCard } from "../shared/Workbench";

const FLIP_MS = 1300;
const BULK = [10, 100, 1000];

const face = (bg: string): React.CSSProperties => ({
  position: "absolute",
  inset: 0,
  borderRadius: "9999px",
  backfaceVisibility: "hidden",
  WebkitBackfaceVisibility: "hidden",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  background: bg,
  border: "6px solid #b45309",
  boxShadow: "inset 0 0 0 4px rgba(255,255,255,0.35), inset 0 -10px 18px rgba(120,53,15,0.35)",
  color: "#78350f",
});

export function CoinFlipper() {
  const [flips, setFlips] = useState<Side[]>([]);
  const [last, setLast] = useState<Side | null>(null);
  const [angle, setAngle] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  function flip(count: number) {
    if (busy) return;
    const results = flipCoins(count);
    const shown = results[results.length - 1];
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setBusy(true);
    setNote(null);
    setAngle((a) => coinAngle(a, shown, reduce ? 0 : 5));
    const commit = () => {
      setFlips((f) => [...f, ...results]);
      setLast(shown);
      setBusy(false);
      if (count > 1) {
        const h = results.filter((r) => r === "Heads").length;
        setNote(`${count.toLocaleString("en-US")} flips: ${h.toLocaleString("en-US")} heads and ${(count - h).toLocaleString("en-US")} tails.`);
      }
    };
    if (reduce) commit();
    else timer.current = window.setTimeout(commit, FLIP_MS);
  }

  const stats = coinStats(flips);
  const recent = flips.slice(-30);

  return (
    <div className="wb">
      <div className="wbPane">
        <div className="wbPaneBody flex flex-col items-center gap-4 p-4">
          <div style={{ perspective: 900 }} aria-hidden="true">
            <div
              data-testid="coin"
              data-angle={angle}
              style={{
                position: "relative",
                width: 168,
                height: 168,
                transformStyle: "preserve-3d",
                transform: `rotateY(${angle}deg)`,
                transition: busy ? `transform ${FLIP_MS}ms cubic-bezier(0.2, 0.7, 0.2, 1)` : "none",
              }}
            >
              <div style={face("radial-gradient(circle at 35% 30%, #fde68a, #f59e0b 70%)")}>
                <span style={{ fontSize: 64, fontWeight: 800, lineHeight: 1 }}>H</span>
                <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.12em" }}>HEADS</span>
              </div>
              <div style={{ ...face("radial-gradient(circle at 35% 30%, #fcd9a8, #d97706 70%)"), transform: "rotateY(180deg)" }}>
                <span style={{ fontSize: 64, fontWeight: 800, lineHeight: 1 }}>T</span>
                <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.12em" }}>TAILS</span>
              </div>
            </div>
          </div>

          <div className="text-center" aria-live="polite">
            {busy ? (
              <div className="text-[1.3rem] font-bold text-muted">Flipping…</div>
            ) : last ? (
              <div className="text-[1.6rem] font-bold text-action" data-testid="coin-result">
                {last}
              </div>
            ) : (
              <div className="text-[0.9rem] text-muted">Press Flip to toss the coin.</div>
            )}
            {note && <div className="mt-1 text-[0.85rem] text-muted">{note}</div>}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" className="wbBtn wbBtnPrimary" onClick={() => flip(1)} disabled={busy}>
              <Icon name="coin" size={15} /> Flip the coin
            </button>
            {BULK.map((n) => (
              <button key={n} type="button" className="wbBtn" onClick={() => flip(n)} disabled={busy}>
                Flip {n.toLocaleString("en-US")} times
              </button>
            ))}
            <button type="button" className="wbBtn wbBtnDanger" onClick={() => { setFlips([]); setLast(null); setNote(null); }} disabled={busy || flips.length === 0}>
              Reset tally
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard emphasis label="Total flips" value={stats.total.toLocaleString("en-US")} hint="Since you opened the page or reset" />
        <StatCard label="Heads" value={`${stats.heads.toLocaleString("en-US")}`} hint={stats.total ? `${stats.headsPercent.toFixed(1)}%` : "—"} />
        <StatCard label="Tails" value={`${stats.tails.toLocaleString("en-US")}`} hint={stats.total ? `${stats.tailsPercent.toFixed(1)}%` : "—"} />
        <StatCard
          label="Longest streak"
          value={stats.longest ? `${stats.longest.length} ${stats.longest.side.toLowerCase()}` : "—"}
          hint={stats.current ? `Now: ${stats.current.length} ${stats.current.side.toLowerCase()} in a row` : "Streaks appear after a few flips"}
        />
      </div>

      {stats.total > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <MeterBar label="Heads" value={stats.headsPercent} showValue tone="action" />
          <MeterBar label="Tails" value={stats.tailsPercent} showValue tone="warning" />
        </div>
      )}

      {recent.length > 0 && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">Last {recent.length} flips</span>
            <CopyButton text={recent.map((r) => r[0]).join(" ")} label="Copy" />
          </div>
          <div className="wbPaneBody flex flex-wrap gap-1.5 p-3" data-testid="coin-history">
            {recent.map((r, i) => (
              <span key={i} className={`wbChip ${r === "Heads" ? "wbChipOk" : "wbChipWarn"}`} title={r}>
                {r[0]}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="wbHint">
        Each flip uses your browser&apos;s secure random number generator with rejection sampling, so heads and tails are exactly equally likely and a flip never depends on the one before it. Streaks of five or six in a row are normal in a long run and do not mean the coin is broken. In a small sample the split can sit far from 50/50, and it drifts toward 50/50 only as a share, not by evening out the counts. Nothing is uploaded or stored, and the tally resets when you leave the page.
      </p>
    </div>
  );
}
