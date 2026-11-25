"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { looksLikeMorse, morseTiming, morseToText, textToMorse, unitMs } from "@/lib/tools/morse.logic";
import { CopyButton, DualPane, SegmentedControl, type SegOption } from "../shared/Workbench";

type Mode = "encode" | "decode";

const MODES: SegOption<Mode>[] = [
  { value: "encode", label: "Text → Morse", hint: "letters become dots and dashes" },
  { value: "decode", label: "Morse → Text", hint: "dots and dashes become letters" },
];

export function MorseTranslator() {
  const [mode, setMode] = useState<Mode>("encode");
  const [input, setInput] = useState("");
  const [wpm, setWpm] = useState(15);
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);

  const result = useMemo(() => {
    if (input.trim() === "") return { output: "", note: null as string | null };
    if (mode === "encode") {
      const { morse, skipped } = textToMorse(input);
      return { output: morse, note: skipped.length ? `No Morse code for: ${skipped.join(" ")} (left out).` : null };
    }
    const { text, unknown } = morseToText(input);
    return { output: text, note: unknown.length ? `Unrecognised code shown as ?: ${unknown.join(" ")}` : null };
  }, [input, mode]);

  const morseOut = mode === "encode" ? result.output : input;
  const canPlay = morseOut.trim() !== "" && looksLikeMorse(morseOut);

  useEffect(() => () => stopRef.current?.(), []);

  function stop() {
    stopRef.current?.();
    stopRef.current = null;
    setPlaying(false);
  }

  async function play() {
    if (playing) return stop();
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const osc = ctx.createOscillator();
    osc.frequency.value = 650;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    const unit = unitMs(wpm) / 1000;
    let t = ctx.currentTime + 0.1;
    for (const part of morseTiming(morseOut)) {
      const len = part.units * unit;
      if (part.on) {
        gain.gain.setValueAtTime(0.25, t);
        gain.gain.setValueAtTime(0, t + len);
      }
      t += len;
    }
    const endTimer = window.setTimeout(stop, (t - ctx.currentTime + 0.2) * 1000);
    stopRef.current = () => {
      window.clearTimeout(endTimer);
      try {
        osc.stop();
      } catch {
        /* already stopped */
      }
      void ctx.close();
    };
    setPlaying(true);
  }

  function swap() {
    if (result.output === "") return;
    setInput(result.output);
    setMode((m) => (m === "encode" ? "decode" : "encode"));
    stop();
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Morse translator actions">
        <div className="wbGroup">
          <span className="wbLabel">Direction</span>
          <SegmentedControl options={MODES} value={mode} onChange={(m) => { setMode(m); stop(); }} ariaLabel="Translation direction" />
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={swap} disabled={result.output === ""}>
            <Icon name="swap" size={15} /> Use output as input
          </button>
          <button type="button" className="wbBtn" onClick={() => setInput(mode === "encode" ? "SOS save our ship" : "... --- ... / ... .- ...- . / --- ..- .-. / ... .... .. .--.")}>
            <Icon name="flask" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>
        <div className="wbGroup">
          <label htmlFor="morse-wpm" className="wbLabel">
            Speed {wpm} wpm
          </label>
          <input id="morse-wpm" type="range" min={5} max={30} value={wpm} onChange={(e) => setWpm(Number(e.target.value))} className="accent-[var(--color-action)]" />
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void play()} disabled={!canPlay}>
            <Icon name="zap" size={15} /> {playing ? "Stop" : "Play sound"}
          </button>
        </div>
      </div>

      {result.note && <p className="text-[0.82rem] font-semibold text-muted" role="status">{result.note}</p>}

      <DualPane
        leftTitle={<><Icon name="type" size={14} /> {mode === "encode" ? "Text" : "Morse code"}</>}
        leftHint={mode === "encode" ? "letters, digits, basic punctuation" : "dots and dashes; space between letters, / between words"}
        rightTitle={<><Icon name="zap" size={14} /> {mode === "encode" ? "Morse code" : "Text"}</>}
        rightActions={<CopyButton text={result.output} label="Copy" />}
        left={
          <textarea
            className="wbArea"
            spellCheck={false}
            aria-label={mode === "encode" ? "Text to translate into Morse code" : "Morse code to translate into text"}
            placeholder={mode === "encode" ? "Type something…" : ".... . .-.. .-.. --- / .-- --- .-. .-.. -.."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        }
        right={
          result.output ? (
            <pre className="wbCode whitespace-pre-wrap break-words text-[1.05rem] leading-relaxed" aria-live="polite">{result.output}</pre>
          ) : (
            <div className="wbEmpty">
              <Icon name="zap" size={22} />
              <span>The translation appears here as you type.</span>
            </div>
          )
        }
      />

      <p className="wbHint">
        International Morse: letters, digits and common punctuation. Letters are separated by a space and words by “ / ”. Playback uses standard timing (a dash is three dots, word gaps are seven) at the speed you choose. Runs entirely in your browser.
      </p>
    </div>
  );
}
