"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import {
  chmodCommand,
  describePerms,
  octalToPerms,
  permWarnings,
  permsToOctal,
  permsToSymbolic,
  symbolicToPerms,
  type PermClass,
  type Perms,
} from "@/lib/tools/chmod.logic";
import { CopyButton, StatCard } from "../shared/Workbench";

const CLASSES: Array<{ key: PermClass; label: string }> = [
  { key: "owner", label: "Owner (u)" },
  { key: "group", label: "Group (g)" },
  { key: "others", label: "Others (o)" },
];

const PRESETS: Array<{ octal: string; label: string; hint: string }> = [
  { octal: "644", label: "644", hint: "Files: owner writes, everyone reads" },
  { octal: "755", label: "755", hint: "Scripts and directories" },
  { octal: "600", label: "600", hint: "Private files such as SSH keys" },
  { octal: "700", label: "700", hint: "Private directories" },
  { octal: "664", label: "664", hint: "Group-writable files" },
  { octal: "777", label: "777", hint: "Everyone can do everything. Avoid" },
  { octal: "1777", label: "1777", hint: "Shared directory like /tmp (sticky)" },
];

export function ChmodCalculator() {
  const [perms, setPerms] = useState<Perms>(() => octalToPerms("755"));
  const [octalText, setOctalText] = useState("755");
  const [symbolicText, setSymbolicText] = useState("rwxr-xr-x");
  const [error, setError] = useState<string | null>(null);

  function apply(next: Perms) {
    setPerms(next);
    setOctalText(permsToOctal(next));
    setSymbolicText(permsToSymbolic(next));
    setError(null);
  }

  function toggle(cls: PermClass, bit: "r" | "w" | "x") {
    apply({ ...perms, [cls]: { ...perms[cls], [bit]: !perms[cls][bit] } });
  }

  function onOctal(text: string) {
    setOctalText(text);
    try {
      const next = octalToPerms(text);
      setPerms(next);
      setSymbolicText(permsToSymbolic(next));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function onSymbolic(text: string) {
    setSymbolicText(text);
    try {
      const next = symbolicToPerms(text);
      setPerms(next);
      setOctalText(permsToOctal(next));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const octal = permsToOctal(perms);
  const symbolic = permsToSymbolic(perms);
  const command = chmodCommand(perms, "filename");
  const warnings = permWarnings(perms);

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="chmod presets">
        <div className="wbGroup">
          <span className="wbLabel">Presets</span>
          <div className="wbSeg" role="group" aria-label="Common permission presets">
            {PRESETS.map((p) => (
              <button key={p.octal} type="button" className="wbSegBtn" title={p.hint} onClick={() => apply(octalToPerms(p.octal))}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="lock" size={14} /> Permissions
            </span>
            <span className="wbHint">tick the boxes</span>
          </div>
          <div className="wbPaneBody p-3">
            <table className="wbTable">
              <thead>
                <tr>
                  <th><span className="sr-only">Class</span></th>
                  <th title="Read = 4">Read 4</th>
                  <th title="Write = 2">Write 2</th>
                  <th title="Execute = 1">Exec 1</th>
                </tr>
              </thead>
              <tbody>
                {CLASSES.map(({ key, label }) => (
                  <tr key={key}>
                    <th scope="row" className="text-left font-semibold">{label}</th>
                    {(["r", "w", "x"] as const).map((bit) => (
                      <td key={bit} className="text-center">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--color-action)]"
                          checked={perms[key][bit]}
                          onChange={() => toggle(key, bit)}
                          aria-label={`${label} ${bit === "r" ? "read" : bit === "w" ? "write" : "execute"}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-3 flex flex-wrap gap-4 text-[0.85rem]">
              {([
                ["setuid", "Setuid (4)"],
                ["setgid", "Setgid (2)"],
                ["sticky", "Sticky (1)"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--color-action)]"
                    checked={perms[key]}
                    onChange={() => apply({ ...perms, [key]: !perms[key] })}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="code" size={14} /> Result
            </span>
            <span className="wbHint">edit either field</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="chmod-octal" className="text-[0.82rem] font-semibold text-ink">Octal</label>
                <input id="chmod-octal" className="input font-mono text-[1.1rem]" value={octalText} onChange={(e) => onOctal(e.target.value)} maxLength={4} spellCheck={false} />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="chmod-symbolic" className="text-[0.82rem] font-semibold text-ink">Symbolic</label>
                <input id="chmod-symbolic" className="input font-mono text-[1.1rem]" value={symbolicText} onChange={(e) => onSymbolic(e.target.value)} maxLength={10} spellCheck={false} />
              </div>
            </div>
            {error && <p className="text-[0.82rem] font-semibold text-danger" role="alert">{error}</p>}
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 py-2">
              <code className="truncate font-mono text-[0.95rem]">{command}</code>
              <CopyButton text={command} label="Copy command" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <StatCard emphasis label="Octal" value={<span className="font-mono">{octal}</span>} hint="what chmod takes" />
        <StatCard label="Symbolic" value={<span className="font-mono">{symbolic}</span>} hint="as ls -l prints it" />
        <StatCard label="Special bits" value={[perms.setuid && "setuid", perms.setgid && "setgid", perms.sticky && "sticky"].filter(Boolean).join(", ") || "none"} />
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="bookOpen" size={14} /> In plain English
          </span>
        </div>
        <ul className="wbPaneBody list-disc space-y-1 p-3 pl-7 text-[0.88rem]">
          {describePerms(perms).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      {warnings.length > 0 && (
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="shield" size={14} /> Worth a second look
            </span>
          </div>
          <ul className="wbPaneBody list-disc space-y-1 p-3 pl-7 text-[0.88rem]">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="wbHint">
        This tool builds the permission number — it does not run anything on your machine. Use <span className="mono">chmod -R</span> on directories with care.
      </p>
    </div>
  );
}
