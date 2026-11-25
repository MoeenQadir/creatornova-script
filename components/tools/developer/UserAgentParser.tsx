"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { SAMPLE_UAS, parseUserAgent, partText } from "@/lib/tools/useragent.logic";
import { CopyButton, StatCard } from "../shared/Workbench";

export function UserAgentParser() {
  const [ua, setUa] = useState(SAMPLE_UAS[0].ua);
  const [mine, setMine] = useState("");

  useEffect(() => {
    setMine(typeof navigator === "undefined" ? "" : navigator.userAgent);
  }, []);

  const parsed = useMemo(() => parseUserAgent(ua), [ua]);
  const summary = parsed
    ? [`Browser: ${partText(parsed.browser)}`, `Engine: ${partText(parsed.engine)}`, `OS: ${partText(parsed.os)}`, `Device: ${parsed.deviceType}${parsed.deviceModel ? ` (${parsed.deviceModel})` : ""}`].join("\n")
    : "";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="User agent options">
        <div className="wbGroup">
          <span className="wbLabel">Try one</span>
          <div className="wbChips">
            {SAMPLE_UAS.map((s) => (
              <button key={s.label} type="button" className="wbChip" onClick={() => setUa(s.ua)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn" onClick={() => setUa(mine)} disabled={!mine}>
            <Icon name="globe" size={15} /> Use my browser
          </button>
          <button type="button" className="wbBtn" onClick={() => setUa("")}>
            Clear
          </button>
          <CopyButton text={summary} label="Copy result" />
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="code" size={14} /> User agent string
          </span>
          <span className="wbHint">paste one from a log or a header</span>
        </div>
        <div className="wbPaneBody p-3">
          <label htmlFor="ua-input" className="sr-only">
            User agent string
          </label>
          <textarea id="ua-input" className="input min-h-[5.5rem] w-full font-mono text-[0.85rem]" value={ua} onChange={(e) => setUa(e.target.value)} spellCheck={false} placeholder="Mozilla/5.0 (Windows NT 10.0; Win64; x64) ..." />
        </div>
      </div>

      {!parsed && <p className="wbEmpty">Paste a user agent string above to read it.</p>}

      {parsed && (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite" data-testid="ua-results">
            <StatCard emphasis label={parsed.isBot ? "Bot or tool" : "Browser"} value={partText(parsed.browser)} copyValue={partText(parsed.browser)} />
            <StatCard label="Operating system" value={parsed.os.name === "Unknown" ? "Not shown" : partText(parsed.os)} copyValue={partText(parsed.os)} />
            <StatCard label="Device" value={parsed.deviceType} hint={parsed.deviceModel ? parsed.deviceModel : undefined} copyValue={parsed.deviceModel || parsed.deviceType} />
            <StatCard label="Rendering engine" value={parsed.engine.name === "Unknown" ? "Not shown" : partText(parsed.engine)} copyValue={partText(parsed.engine)} />
          </div>

          {parsed.notes.length > 0 && (
            <div className="wbPane">
              <div className="wbPaneHead">
                <span className="wbPaneTitle">
                  <Icon name="eye" size={14} /> Worth knowing
                </span>
              </div>
              <ul className="wbPaneBody list-disc space-y-1 p-3 pl-7 text-[0.88rem]" data-testid="ua-notes">
                {parsed.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <p className="wbHint">
        A user agent is a line of text that a browser or app sends with each request to say what it is. This tool reads it with plain pattern rules, so it needs no network and no database. It handles the common browsers, phones, tablets and crawlers, but the string can be changed by the client, and browsers are trimming what they reveal. Treat the answer as a good guess, not proof. For example, Windows 10 and 11 look the same, and recent Safari and Chrome keep an old macOS number. Nothing you paste is uploaded.
      </p>
    </div>
  );
}
