"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { calculateSubnet, splitSubnet, type SubnetResult } from "@/lib/tools/subnet.logic";
import { CopyButton, StatCard } from "../shared/Workbench";

const EXAMPLES = ["192.168.1.10/24", "10.0.0.0/8", "172.16.5.9/20", "203.0.113.77/29"];

export function SubnetCalculator() {
  const [input, setInput] = useState("192.168.1.10/24");
  const [splitTo, setSplitTo] = useState("");

  const { result, error } = useMemo(() => {
    if (input.trim() === "") return { result: null as SubnetResult | null, error: null as string | null };
    try {
      return { result: calculateSubnet(input), error: null as string | null };
    } catch (e) {
      return { result: null as SubnetResult | null, error: (e as Error).message };
    }
  }, [input]);

  const split = useMemo(() => {
    if (!result || splitTo === "") return null;
    try {
      return { data: splitSubnet(input, Number(splitTo)), error: null as string | null };
    } catch (e) {
      return { data: null, error: (e as Error).message };
    }
  }, [result, input, splitTo]);

  const fields: Array<[string, string]> = result
    ? [
        ["Network address", result.network],
        ["Broadcast address", result.broadcast],
        ["Subnet mask", result.mask],
        ["Wildcard mask", result.wildcard],
        ["First usable host", result.firstHost],
        ["Last usable host", result.lastHost],
        ["CIDR notation", `${result.network}/${result.prefix}`],
        ["Binary mask", result.binaryMask],
      ]
    : [];

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Subnet calculator actions">
        <div className="wbGroup">
          <span className="wbLabel">Examples</span>
          <div className="wbSeg" role="group" aria-label="Examples">
            {EXAMPLES.map((e) => (
              <button key={e} type="button" className="wbSegBtn" onClick={() => setInput(e)}>
                {e}
              </button>
            ))}
          </div>
        </div>
        <div className="wbGroup">
          <button type="button" className="wbBtn wbBtnDanger" onClick={() => { setInput(""); setSplitTo(""); }} disabled={input === ""}>
            Clear
          </button>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="globe" size={14} /> IPv4 address and mask
          </span>
          <span className="wbHint">CIDR (192.168.1.10/24) or dotted mask (192.168.1.10 255.255.255.0)</span>
        </div>
        <div className="wbPaneBody flex flex-col gap-2 p-3">
          <label htmlFor="subnet-input" className="sr-only">
            IPv4 address with prefix or mask
          </label>
          <input
            id="subnet-input"
            className="input font-mono text-[1.05rem]"
            spellCheck={false}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="192.168.1.10/24"
            aria-invalid={error ? true : undefined}
          />
          {error && (
            <p className="text-[0.82rem] font-semibold text-danger" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>

      {result ? (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard emphasis label="Usable hosts" value={result.usableHosts.toLocaleString()} hint={`${result.totalAddresses.toLocaleString()} addresses in total`} />
            <StatCard label="Prefix" value={`/${result.prefix}`} hint={result.mask} />
            <StatCard label="Class" value={result.ipClass} hint="classful label, for reference" />
            <StatCard label="Scope" value={<span className="text-[0.95rem]">{result.scope}</span>} hint="from the address you typed" />
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="table" size={14} /> Network details
              </span>
              <CopyButton
                text={fields.map(([k, v]) => `${k}: ${v}`).join("\n")}
                label="Copy all"
              />
            </div>
            <div className="wbScroll">
              <table className="wbTable">
                <tbody>
                  {fields.map(([k, v]) => (
                    <tr key={k}>
                      <th scope="row" className="whitespace-nowrap text-left font-semibold">{k}</th>
                      <td className="font-mono text-[0.82rem] break-all">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="box" size={14} /> Split into smaller subnets
              </span>
              <span className="wbHint">optional</span>
            </div>
            <div className="wbPaneBody flex flex-col gap-3 p-3">
              <div className="flex items-center gap-2">
                <label htmlFor="subnet-split" className="text-[0.82rem] font-semibold text-ink">
                  New prefix length
                </label>
                <select id="subnet-split" className="wbBtn appearance-none pr-2" value={splitTo} onChange={(e) => setSplitTo(e.target.value)}>
                  <option value="">— none —</option>
                  {Array.from({ length: 32 - result.prefix }, (_, i) => result.prefix + 1 + i).map((p) => (
                    <option key={p} value={p}>
                      /{p} ({(2 ** (p - result.prefix)).toLocaleString()} subnets)
                    </option>
                  ))}
                </select>
              </div>
              {split?.error && <p className="text-[0.82rem] font-semibold text-danger" role="alert">{split.error}</p>}
              {split?.data && (
                <>
                  <p className="wbHint">
                    {split.data.total.toLocaleString()} subnets{split.data.truncated ? ` — showing the first ${split.data.subnets.length}` : ""}.
                  </p>
                  <div className="wbScroll max-h-80">
                    <table className="wbTable">
                      <thead>
                        <tr>
                          <th>Network</th>
                          <th>First host</th>
                          <th>Last host</th>
                          <th>Broadcast</th>
                          <th>Hosts</th>
                        </tr>
                      </thead>
                      <tbody>
                        {split.data.subnets.map((s) => (
                          <tr key={s.network}>
                            <td className="font-mono text-[0.78rem]">{s.network}/{s.prefix}</td>
                            <td className="font-mono text-[0.78rem]">{s.firstHost}</td>
                            <td className="font-mono text-[0.78rem]">{s.lastHost}</td>
                            <td className="font-mono text-[0.78rem]">{s.broadcast}</td>
                            <td className="tabular-nums">{s.usableHosts.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        !error && (
          <div className="wbEmpty">
            <Icon name="globe" size={22} />
            <span>Enter an IPv4 address with a prefix to see the network, broadcast and host range.</span>
          </div>
        )
      )}

      <p className="wbHint">
        IPv4 only. /31 networks count both addresses as usable (RFC 3021) and /32 is a single host. Calculations run in this tab; no address is sent anywhere.
      </p>
    </div>
  );
}
