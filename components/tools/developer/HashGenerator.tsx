"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import {
  algorithmForBits,
  findMatchingDigest,
  formatDigest,
  HASH_ALGORITHMS,
  HASH_BITS,
  hashAllText,
  hashFile,
  LEGACY_HASHES,
  MAX_HASH_FILE_BYTES,
  type DigestFormat,
  type HashAlgorithm,
} from "@/lib/tools/hash.logic";
import { FileUpload } from "../shared/FileUpload";
import { CopyButton, DualPane, MeterBar, SegmentedControl, type SegOption } from "../shared/Workbench";

const ALGO_OPTIONS: SegOption<HashAlgorithm>[] = HASH_ALGORITHMS.map((a) => ({ value: a, label: a }));
const FORMAT_OPTIONS: SegOption<DigestFormat>[] = [
  { value: "hex", label: "hex" },
  { value: "HEX", label: "HEX" },
  { value: "base64", label: "Base64" },
];
const SOURCE_OPTIONS: SegOption<"text" | "file">[] = [
  { value: "text", label: "Text" },
  { value: "file", label: "File" },
];

const EXAMPLE = "The quick brown fox jumps over the lazy dog";

type Digests = Partial<Record<HashAlgorithm, Uint8Array>>;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function HashGenerator() {
  const [source, setSource] = useState<"text" | "file">("text");
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [algorithm, setAlgorithm] = useState<HashAlgorithm>("SHA-256");
  const [format, setFormat] = useState<DigestFormat>("hex");
  const [key, setKey] = useState("");
  const [digests, setDigests] = useState<Digests>({});
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [compare, setCompare] = useState("");
  const run = useRef(0);

  const hmac = key !== "";
  const hasInput = source === "text" ? input !== "" : file !== null;

  useEffect(() => {
    const id = ++run.current;
    setError(null);
    if (!hasInput) {
      setDigests({});
      setBusy(false);
      return;
    }
    setBusy(true);
    setProgress(0);
    const timer = window.setTimeout(
      () => {
        const job =
          source === "file" && file
            ? hashFile(file, hmac ? key : null, (f) => {
                if (run.current === id) setProgress(f);
              })
            : hashAllText(input, hmac ? key : null);
        job
          .then((out) => {
            if (run.current === id) setDigests(out);
          })
          .catch(() => {
            if (run.current !== id) return;
            setDigests({});
            setError(
              source === "file"
                ? "This file could not be read. It may be too large for the memory this browser allows; try a desktop browser or a smaller file."
                : "Hashing failed. This browser needs to allow WebCrypto (any modern browser on an https page does).",
            );
          })
          .finally(() => {
            if (run.current === id) setBusy(false);
          });
      },
      250,
    );
    return () => window.clearTimeout(timer);
  }, [source, input, file, key, hmac, hasInput]);

  const ready = !busy && digests[algorithm] !== undefined;
  const show = (a: HashAlgorithm) => {
    const d = busy ? undefined : digests[a];
    return d ? formatDigest(d, format) : "";
  };
  const display = show(algorithm);
  const label = (a: HashAlgorithm) => (hmac ? `HMAC-${a}` : a);
  const bits = HASH_BITS[algorithm];
  const match = findMatchingDigest(compare, busy ? {} : digests);
  const looksLike = match.expectedBits ? algorithmForBits(match.expectedBits) : undefined;
  const inputBytes = source === "file" ? (file?.size ?? 0) : new TextEncoder().encode(input).length;

  function clearAll() {
    setInput("");
    setFile(null);
    setCompare("");
    setKey("");
    setDigests({});
    setError(null);
  }

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Hash actions">
        <div className="wbGroup">
          <span className="wbLabel">Hash</span>
          <SegmentedControl options={SOURCE_OPTIONS} value={source} onChange={setSource} ariaLabel="What to hash" />
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Algorithm</span>
          <SegmentedControl options={ALGO_OPTIONS} value={algorithm} onChange={setAlgorithm} ariaLabel="Hash algorithm" />
        </div>
        <div className="wbGroup">
          <span className="wbLabel">Output</span>
          <SegmentedControl options={FORMAT_OPTIONS} value={format} onChange={setFormat} ariaLabel="Digest format" />
        </div>
        <div className="wbGroup">
          <button
            type="button"
            className="wbBtn"
            onClick={() => {
              setSource("text");
              setInput(EXAMPLE);
              setCompare("");
            }}
          >
            <Icon name="flask" size={15} /> Example
          </button>
          <button type="button" className="wbBtn wbBtnDanger" onClick={clearAll} disabled={!hasInput && compare === "" && key === ""}>
            Clear
          </button>
          <CopyButton text={display} label={`Copy ${label(algorithm)}`} className="wbBtn wbBtnPrimary" />
        </div>
      </div>

      <div className="wbChips">
        {error ? (
          <span className="wbChip wbChipBad">Hashing failed</span>
        ) : !hasInput ? (
          <span className="wbChip">{source === "file" ? "Waiting for a file" : "Waiting for text"}</span>
        ) : busy ? (
          <span className="wbChip wbChipWarn">Computing…</span>
        ) : (
          <span className="wbChip wbChipOk">{hmac ? "HMACs ready" : "Digests ready"}</span>
        )}
        {hasInput && <span className="wbChip">{formatSize(inputBytes)}</span>}
        <span className="wbChip">
          {bits} bits · {bits / 4} hex chars
        </span>
        {hmac && <span className="wbChip">Keyed with your secret</span>}
        {LEGACY_HASHES.includes(algorithm) && <span className="wbChip wbChipWarn">{algorithm}: checksums only, not security</span>}
      </div>

      {error && (
        <p className="text-[0.82rem] font-semibold text-danger" role="alert">
          {error}
        </p>
      )}

      <DualPane
        leftTitle={
          <>
            <Icon name={source === "file" ? "file" : "type"} size={14} /> {source === "file" ? "File to hash" : "Text to hash"}
          </>
        }
        leftHint={source === "file" ? `up to ${formatSize(MAX_HASH_FILE_BYTES)}` : "hashed as UTF-8"}
        rightTitle={
          <>
            <Icon name="hash" size={14} /> {label(algorithm)}
          </>
        }
        rightActions={<CopyButton text={display} label="Copy" />}
        left={
          source === "text" ? (
            <textarea
              id="hash-input"
              className="wbArea"
              spellCheck={false}
              aria-label="Text to hash"
              placeholder="Paste text. It is hashed in this tab and never uploaded."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          ) : (
            <div className="flex flex-col gap-3 p-3">
              <FileUpload
                id="hash-file"
                accept="*/*"
                label="Any file: a download, an ISO, a photo or a document"
                hint="it is read in this tab, not uploaded"
                maxSizeBytes={MAX_HASH_FILE_BYTES}
                onFile={(f) => setFile(f)}
              />
              {file && (
                <div className="rounded-lg border border-line bg-canvas p-3 text-[0.82rem]">
                  <p className="break-all font-semibold text-ink">{file.name}</p>
                  <p className="text-muted">{formatSize(file.size)}</p>
                  {busy && (
                    <div className="mt-2">
                      <MeterBar value={progress * 100} height={6} ariaLabel="Hashing progress" />
                      <p className="mt-1 text-muted">Reading and hashing… {Math.round(progress * 100)}%</p>
                    </div>
                  )}
                </div>
              )}
              <p className="wbHint">
                To check a download, hash it here and paste the checksum from the publisher&apos;s site into Does this
                digest match? below.
              </p>
            </div>
          )
        }
        right={
          <div className="wbPaneBody flex flex-col gap-3 p-3">
            {ready ? (
              <>
                <p className="break-all font-mono text-[0.85rem] leading-relaxed text-ink" aria-live="polite">
                  {display}
                </p>
                <p className="wbHint">
                  {hmac
                    ? `An HMAC mixes your secret key into the ${algorithm} hash. Only someone with the same key can produce it, which is how webhooks and API requests are signed.`
                    : `Every input has exactly one ${algorithm} digest. Change a single character or byte and it changes completely.`}
                </p>
              </>
            ) : (
              <div className="wbEmpty">
                <Icon name="hash" size={22} />
                <span>
                  {busy
                    ? "Computing…"
                    : source === "file"
                      ? "Choose a file and its checksums appear here."
                      : "The digest appears here as you type."}
                </span>
              </div>
            )}
          </div>
        }
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="key" size={14} /> HMAC secret key
            </span>
            <span className="wbHint">optional</span>
          </div>
          <div className="wbPaneBody flex flex-col gap-2 p-3">
            <label htmlFor="hash-key" className="text-[0.82rem] font-semibold text-ink">
              Secret key
            </label>
            <input
              id="hash-key"
              className="input mono"
              spellCheck={false}
              autoComplete="off"
              placeholder="Leave empty for a plain hash"
              aria-describedby="hash-key-hint"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            <p id="hash-key-hint" className="wbHint">
              With a key, every result becomes an HMAC (for example HMAC-SHA-256), used to sign webhooks and API calls.
              The key stays in this tab.
            </p>
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="shield" size={14} /> Does this digest match?
            </span>
            {match.status === "match" ? (
              <span className="wbChip wbChipOk">Match</span>
            ) : match.status === "nomatch" ? (
              <span className="wbChip wbChipBad">No match</span>
            ) : match.status === "invalid" ? (
              <span className="wbChip wbChipWarn">Not a digest</span>
            ) : (
              <span className="wbHint">optional</span>
            )}
          </div>
          <div className="wbPaneBody flex flex-col gap-2 p-3">
            <label htmlFor="hash-compare" className="text-[0.82rem] font-semibold text-ink">
              Checksum you were given
            </label>
            <input
              id="hash-compare"
              className="input mono"
              spellCheck={false}
              autoComplete="off"
              placeholder="Paste an MD5, SHA-1, SHA-256 or SHA-512 value"
              aria-describedby="hash-compare-hint"
              value={compare}
              onChange={(e) => setCompare(e.target.value)}
            />
            <p id="hash-compare-hint" className="wbHint">
              Checked against all five results, in hex or Base64, ignoring case and spaces.
            </p>
            {match.status === "match" && match.algorithm && (
              <p className="text-[0.82rem] font-semibold text-success" role="status">
                Match: it is the {label(match.algorithm)} of this {source === "file" ? "file" : "text"}.
              </p>
            )}
            {match.status === "nomatch" && (
              <p className="text-[0.82rem] font-semibold text-danger" role="alert">
                No match.{" "}
                {looksLike
                  ? `It has the length of a ${looksLike} digest, but the value is different, so the ${source === "file" ? "file has changed or is not the same file" : "text is not the same"}.`
                  : `It is ${match.expectedBits} bits long, which does not fit any of the five algorithms.`}
              </p>
            )}
            {match.status === "invalid" && (
              <p className="text-[0.82rem] font-semibold text-danger" role="alert">
                That does not look like a hex or Base64 checksum.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">
            <Icon name="table" size={14} /> All five {hmac ? "HMACs" : "digests"}
          </span>
          <span className="wbHint">same input, every algorithm</span>
        </div>
        <div className="wbScroll">
          <table className="wbTable">
            <thead>
              <tr>
                <th>Algorithm</th>
                <th>{format === "base64" ? "Base64" : "Hex"}</th>
                <th className="text-right">Copy</th>
              </tr>
            </thead>
            <tbody>
              {HASH_ALGORITHMS.map((a) => {
                const value = show(a);
                return (
                  <tr key={a}>
                    <td className="whitespace-nowrap font-semibold">
                      {label(a)}
                      {LEGACY_HASHES.includes(a) && <span className="block text-[0.68rem] font-normal text-muted">checksums only</span>}
                    </td>
                    <td className="break-all font-mono text-[0.74rem]">{value || <span className="text-muted">—</span>}</td>
                    <td className="text-right">
                      <CopyButton text={value} label="Copy" copiedLabel="✓" className="wbBtn px-2 py-1 text-[0.72rem]" ariaLabel={`Copy ${label(a)}`} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="wbHint">
        Everything is computed in this tab: SHA by your browser&apos;s built-in WebCrypto engine and MD5 by a small
        script on this page, so neither your text, your file nor your key is uploaded. A hash is a one-way fingerprint,
        not encryption: it proves data is unchanged, not that it is secret. MD5 and SHA-1 are fine for checking downloads
        but should not be used for passwords or signatures.
      </p>
    </div>
  );
}
