"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { TEXT_MAX, atbash, bestShift, bruteForce, caesar, countLetters, rot13 } from "@/lib/tools/caesar.logic";
import { CopyButton, DualPane, SegmentedControl, SliderField, type SegOption } from "../shared/Workbench";

type Method = "caesar" | "rot13" | "atbash";
type Direction = "encode" | "decode";

const METHODS: SegOption<Method>[] = [
  { value: "caesar", label: "Caesar shift", hint: "move every letter a fixed number of places" },
  { value: "rot13", label: "ROT13", hint: "a Caesar shift of 13, the same both ways" },
  { value: "atbash", label: "Atbash", hint: "A becomes Z, B becomes Y" },
];
const DIRECTIONS: SegOption<Direction>[] = [
  { value: "encode", label: "Encode" },
  { value: "decode", label: "Decode" },
];

const EXAMPLE = "Meet me at the old stone bridge at noon and bring the map with you";

function snippet(text: string, max = 90): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function CaesarCipher() {
  const [method, setMethod] = useState<Method>("caesar");
  const [direction, setDirection] = useState<Direction>("encode");
  const [shift, setShift] = useState(3);
  const [input, setInput] = useState("");
  const [showAll, setShowAll] = useState(false);

  const output = useMemo(() => {
    if (input === "") return "";
    if (method === "rot13") return rot13(input);
    if (method === "atbash") return atbash(input);
    return caesar(input, shift, direction === "decode");
  }, [input, method, shift, direction]);

  const letters = countLetters(input);
  const best = useMemo(() => (method === "caesar" ? bestShift(input) : null), [method, input]);
  const candidates = useMemo(() => (showAll && method === "caesar" && letters > 0 ? bruteForce(input) : []), [showAll, method, input, letters]);

  function useAsInput() {
    if (output === "") return;
    setInput(output);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Caesar cipher options">
        <div className="wbGroup">
          <span className="wbLabel">Cipher</span>
          <SegmentedControl<Method> ariaLabel="Cipher" value={method} onChange={setMethod} options={METHODS} />
        </div>
        {method === "caesar" && (
          <div className="wbGroup">
            <span className="wbLabel">Direction</span>
            <SegmentedControl<Direction> ariaLabel="Direction" value={direction} onChange={setDirection} options={DIRECTIONS} />
          </div>
        )}
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={useAsInput} disabled={output === ""}>
            <Icon name="swap" size={15} /> Use output as input
          </button>
          <button type="button" className="wbBtn" onClick={() => setInput(EXAMPLE)}>
            <Icon name="flask" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => setInput("")} disabled={input === ""}>
            Clear
          </button>
        </div>
      </div>

      {method === "caesar" && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="key" size={14} /> Shift
            </span>
            <div className="wbChips">
              <button type="button" className="wbChip" onClick={() => setShift(3)}>
                3 · Julius Caesar
              </button>
              <button type="button" className="wbChip" onClick={() => setShift(13)}>
                13 · same as ROT13
              </button>
            </div>
          </div>
          <div className="wbPaneBody p-3">
            <SliderField id="cz-shift" label="Places to move each letter" value={shift} min={1} max={25} onChange={setShift} hint={direction === "encode" ? "A letter moves forward in the alphabet and wraps from Z to A." : "A letter moves back in the alphabet and wraps from A to Z."} />
          </div>
        </div>
      )}

      <div className="wbChips">
        <span className="wbChip wbChipOk">{method === "caesar" ? `Shift ${shift}` : method === "rot13" ? "ROT13" : "Atbash"}</span>
        <span className="wbChip">{letters.toLocaleString("en-US")} letters</span>
        {best !== null && <span className="wbChip">Looks like English at shift {best}</span>}
      </div>

      <DualPane
        leftTitle={
          <>
            <Icon name="type" size={14} /> {method === "caesar" && direction === "decode" ? "Coded text" : "Your text"}
          </>
        }
        leftHint="A to Z only; digits and symbols stay"
        rightTitle={
          <>
            <Icon name="lock" size={14} /> {method === "caesar" && direction === "decode" ? "Plain text" : "Result"}
          </>
        }
        rightActions={<CopyButton text={output} label="Copy" />}
        left={
          <textarea
            className="wbArea"
            spellCheck={false}
            maxLength={TEXT_MAX}
            aria-label="Text to encode or decode"
            placeholder="Type or paste text…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        }
        right={
          output ? (
            <pre className="wbCode whitespace-pre-wrap break-words text-[1rem] leading-relaxed" aria-live="polite" data-testid="cz-output">
              {output}
            </pre>
          ) : (
            <div className="wbEmpty">
              <Icon name="key" size={22} />
              <span>The result appears here as you type.</span>
            </div>
          )
        }
      />

      {method === "caesar" && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="search" size={14} /> Don&apos;t know the shift?
            </span>
            <label className="wbSwitch">
              <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
              Show all 25 shifts
            </label>
          </div>
          {candidates.length > 0 ? (
            <div className="wbScroll" style={{ maxHeight: 420 }}>
              <table className="wbTable" data-testid="cz-brute">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: 120 }}>Shift</th>
                    <th scope="col">Decoded text</th>
                    <th scope="col" />
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((c) => (
                    <tr key={c.shift}>
                      <td className="tabular-nums" style={{ whiteSpace: "nowrap" }}>
                        {c.shift}
                        {best === c.shift && <span className="wbChip wbChipOk ml-2">likely</span>}
                      </td>
                      <td className="font-mono text-[0.82rem] [overflow-wrap:anywhere]">{snippet(c.text)}</td>
                      <td>
                        <button
                          type="button"
                          className="wbBtn"
                          onClick={() => {
                            setShift(c.shift);
                            setDirection("decode");
                          }}
                        >
                          Use
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="wbEmpty">
              <Icon name="search" size={22} />
              <span>{showAll ? "Type or paste some coded text to see every possible decoding." : "Turn this on to read the text at every shift from 1 to 25 and spot the one that makes sense."}</span>
            </div>
          )}
        </div>
      )}

      <p className="wbHint">
        A Caesar cipher moves every letter a fixed number of places along the alphabet. Julius Caesar is said to have used a shift of 3. ROT13 is a shift of 13, so applying it twice gives back the original text. Atbash mirrors the alphabet. Only the letters A to Z are changed, upper and lower case are kept, and everything else stays as typed. These ciphers are easy to break and give no real security, so use them for puzzles and learning, never for secrets. The likely shift is guessed from English letter frequencies and needs about 25 letters. Everything runs in this tab and nothing is uploaded.
      </p>
    </div>
  );
}
