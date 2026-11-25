"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { MP3_BITRATES, estimateBytes, type AudioFormat, type ChannelMode, type Clip, type Mp3Bitrate } from "@/lib/tools/audioEdit";
import { exportClip } from "@/lib/tools/audioDecode";
import { formatBytes } from "@/lib/tools/mediarecord.logic";
import { downloadBlob } from "../shared/canvas";
import { MeterBar, SegmentedControl } from "../shared/Workbench";

interface Result {
  blob: Blob;
  url: string;
  name: string;
}

/**
 * Output options, the convert button with progress and cancel, and the
 * finished file with a player and a download button. Shared by the Audio
 * Trimmer and Video to MP3.
 */
export function AudioOutputPanel({
  idPrefix,
  seconds,
  channels,
  disabled,
  makeClip,
  fileName,
  actionLabel,
  defaultKbps = 192,
}: {
  idPrefix: string;
  /** Length of the audio that will be written, in seconds. */
  seconds: number;
  /** Channels in the source (1 or 2). */
  channels: number;
  disabled: boolean;
  /** Builds the clip to write; called when the button is pressed. */
  makeClip: (mono: boolean) => Clip;
  /** File name for a given extension. */
  fileName: (ext: AudioFormat) => string;
  actionLabel: string;
  defaultKbps?: Mp3Bitrate;
}) {
  const [format, setFormat] = useState<AudioFormat>("mp3");
  const [kbps, setKbps] = useState<Mp3Bitrate>(defaultKbps);
  const [mode, setMode] = useState<ChannelMode>("keep");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const abort = useRef<AbortController | null>(null);
  const resultUrl = useRef<string | null>(null);

  const outChannels = mode === "mono" ? 1 : Math.max(1, channels);
  const estimate = estimateBytes(seconds, format, outChannels, kbps);

  function clearResult() {
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    resultUrl.current = null;
    setResult(null);
  }

  // Any change to the source or the settings makes the old file stale.
  const signature = `${seconds}|${channels}|${format}|${kbps}|${mode}|${fileName("mp3")}`;
  useEffect(() => {
    clearResult();
    setError(null);
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => {
      abort.current?.abort();
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    },
    [],
  );

  async function run() {
    clearResult();
    setError(null);
    setBusy(true);
    setProgress(0);
    const controller = new AbortController();
    abort.current = controller;
    try {
      // Let the button state paint before the work starts.
      await new Promise((r) => setTimeout(r, 0));
      const clip = makeClip(mode === "mono");
      const blob = await exportClip(clip, { format, kbps, onProgress: setProgress, signal: controller.signal });
      const url = URL.createObjectURL(blob);
      resultUrl.current = url;
      setResult({ blob, url, name: fileName(format) });
    } catch (e) {
      if ((e as DOMException)?.name !== "AbortError") setError((e as Error)?.message || "The file could not be written.");
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  return (
    <div className="wbPane" data-testid={`${idPrefix}-output`}>
      <div className="wbPaneHead">
        <span className="wbPaneTitle">Save as</span>
        <span className="wbHint tabular-nums" data-testid={`${idPrefix}-estimate`}>
          About {formatBytes(estimate)}
        </span>
      </div>
      <div className="wbPaneBody flex flex-col gap-4 p-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-col gap-1">
            <span className="wbLabel">Format</span>
            <SegmentedControl<AudioFormat>
              ariaLabel="Output format"
              value={format}
              onChange={setFormat}
              options={[
                { value: "mp3", label: "MP3", hint: "Small files that play everywhere" },
                { value: "wav", label: "WAV", hint: "Uncompressed, for editing" },
              ]}
            />
          </div>
          {format === "mp3" && (
            <div className="flex flex-col gap-1">
              <span className="wbLabel">Quality</span>
              <SegmentedControl<string>
                ariaLabel="MP3 bitrate"
                value={String(kbps)}
                onChange={(v) => setKbps(Number(v) as Mp3Bitrate)}
                options={MP3_BITRATES.map((b) => ({
                  value: String(b),
                  label: `${b} kbps`,
                  hint: b === 128 ? "Good for speech" : b === 192 ? "Good for music" : "Highest MP3 quality",
                }))}
              />
            </div>
          )}
          {channels > 1 && (
            <div className="flex flex-col gap-1">
              <span className="wbLabel">Channels</span>
              <SegmentedControl<ChannelMode>
                ariaLabel="Channels"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "keep", label: "Stereo" },
                  { value: "mono", label: "Mono", hint: "Half the size for WAV, fine for speech" },
                ]}
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="wbBtn wbBtnPrimary" onClick={() => void run()} disabled={disabled || busy} data-testid={`${idPrefix}-run`}>
            <Icon name="music" size={15} /> {busy ? "Working…" : actionLabel}
          </button>
          {busy && (
            <button type="button" className="wbBtn" onClick={() => abort.current?.abort()} data-testid={`${idPrefix}-cancel`}>
              Cancel
            </button>
          )}
        </div>

        {busy && format === "mp3" && (
          <div className="max-w-md" aria-live="polite">
            <MeterBar value={Math.round(progress * 100)} tone="success" label="Encoding MP3" />
          </div>
        )}

        {error && (
          <p className="text-[0.85rem] font-semibold text-danger" role="alert" data-testid={`${idPrefix}-error`}>
            {error}
          </p>
        )}

        {result && (
          <div className="flex flex-col gap-2 rounded-lg border border-line p-3" data-testid={`${idPrefix}-result`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[0.84rem]">
              <span className="font-semibold text-ink" data-testid={`${idPrefix}-name`}>
                {result.name}
              </span>
              <span className="text-muted tabular-nums" data-testid={`${idPrefix}-size`}>
                {formatBytes(result.blob.size)}
              </span>
            </div>
            <audio controls src={result.url} className="w-full" preload="metadata" />
            <div>
              <button type="button" className="wbBtn wbBtnPrimary" onClick={() => downloadBlob(result.blob, result.name)} data-testid={`${idPrefix}-download`}>
                <Icon name="download" size={14} /> Download {format.toUpperCase()}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
