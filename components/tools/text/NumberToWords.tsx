"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { numberToWords } from "@/lib/tools/numwords.logic";
import { CopyButton } from "../shared/Workbench";

const QUICK = ["7", "42", "1000", "1234567.89", "-42"];

export function NumberToWords() {
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    if (input.trim() === "") return { output: "", error: null as string | null };
    try {
      return { output: numberToWords(input), error: null as string | null };
    } catch (e) {
      return { output: "", error: (e as Error).message };
    }
  }, [input]);

  const digits = input.replace(/[^\d]/g, "").length;
  const decimals = input.includes(".") ? (input.split(".")[1] ?? "").length : 0;
  const wordCount = output === "" ? 0 : output.split(/\s+/).length;
  const isNegative = input.trim().startsWith("-");

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Number to words actions">
        <div className="wbGroup">
          <span className="wbLabel">Try</span>
          <div className="wbSeg" role="group" aria-label="Example numbers">
            {QUICK.map((value) => (
              <button
                key={value}
                type="button"
                className="wbSegBtn"
                onClick={() => setInput(value)}
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        <div className="wbGroup">
          <CopyButton text={output} label="Copy words" />
          <button
            type="button"
            className="wbBtn wbBtnDanger"
            onClick={() => setInput("")}
            disabled={input === ""}
          >
            Clear
          </button>
        </div>
      </div>

      <div className="wbChips">
        <span className="wbChip">{digits.toLocaleString()} digits</span>
        {decimals > 0 && <span className="wbChip">{decimals} decimal places</span>}
        {isNegative && <span className="wbChip wbChipWarn">Negative</span>}
        {output !== "" && (
          <span className="wbChip wbChipOk">{wordCount.toLocaleString()} words out</span>
        )}
        {error && <span className="wbChip wbChipBad">Invalid input</span>}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="hash" size={14} /> Number
            </span>
            <span className="wbHint">sign and decimal point allowed</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <label htmlFor="ntw-input" className="text-[0.82rem] font-semibold text-ink">
              Enter a number
            </label>
            <input
              id="ntw-input"
              className="input mono tabular-nums"
              type="text"
              inputMode="decimal"
              placeholder="e.g. 1234567.89"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-describedby="ntw-help"
            />
            <p id="ntw-help" className="wbHint">
              Integers up to ±9,007,199,254,740,991 are exact. Decimals are read digit by digit
              after “point”, so trailing zeros are dropped from the words. Pick a number from the
              Try row for a one-click example.
            </p>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="type" size={14} /> In English words
            </span>
            <span className="wbHint">international short scale</span>
          </div>
          <div className="wbPaneBody">
            {output !== "" ? (
              <div className="p-4" aria-live="polite">
                <p className="break-words text-[1.15rem] font-semibold leading-relaxed text-ink">
                  {output}
                </p>
              </div>
            ) : (
              <div className="wbEmpty min-h-[240px] justify-center">
                <Icon name="type" size={22} />
                <span>Enter a number to read it out in words.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="wbHint">
        Everything runs in this tab. Nothing is uploaded. Uses the international short scale
        (thousand · million · billion · trillion); this converter does not do currency or ordinal
        wording.
      </p>
    </div>
  );
}
