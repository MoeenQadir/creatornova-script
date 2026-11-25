"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clampSelection, clipSeconds, formatClock, outputName, parseClock, sliceClip, toMono, type Clip } from "@/lib/tools/audioEdit";
import { decodeAudioFile } from "@/lib/tools/audioDecode";
import { formatBytes } from "@/lib/tools/mediarecord.logic";
import { FileUpload } from "../shared/FileUpload";
import { AudioOutputPanel } from "./AudioOutputPanel";

const ACCEPT = "video/*,.mp4,.m4v,.mov,.webm,.mkv,.3gp,audio/*";
const MAX_BYTES = 500 * 1024 * 1024;

export function VideoToMp3() {
  const [clip, setClip] = useState<Clip | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [partial, setPartial] = useState(false);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [startText, setStartText] = useState("0:00.0");
  const [endText, setEndText] = useState("0:00.0");
  const urlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const duration = clip ? clipSeconds(clip) : 0;

  function setRange(a: number, b: number, total = duration) {
    const r = clampSelection(a, b, total);
    setStart(r.start);
    setEnd(r.end);
    setStartText(formatClock(r.start));
    setEndText(formatClock(r.end));
  }

  async function onFile(f: File) {
    setError(null);
    setClip(null);
    setPartial(false);
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(f);
    urlRef.current = url;
    setVideoUrl(f.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv|3gp)$/i.test(f.name) ? url : null);
    setFile(f);
    setLoading(true);
    try {
      const c = await decodeAudioFile(f);
      setClip(c);
      setRange(0, clipSeconds(c), clipSeconds(c));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function commitText(which: "start" | "end") {
    const v = parseClock(which === "start" ? startText : endText);
    if (v === null) {
      setStartText(formatClock(start));
      setEndText(formatClock(end));
      return;
    }
    if (which === "start") setRange(v, end);
    else setRange(start, v);
  }

  const from = partial ? start : 0;
  const to = partial ? end : duration;

  const makeClip = useCallback(
    (mono: boolean) => {
      if (!clip) throw new Error("Choose a video first.");
      const part = from === 0 && to === duration ? clip : sliceClip(clip, from, to);
      return mono ? toMono(part) : part;
    },
    [clip, from, to, duration],
  );

  return (
    <div className="wb">
      <div className="wbPane">
        <div className="wbPaneBody flex flex-col gap-3 p-3">
          <FileUpload
            id="v2a-file"
            accept={ACCEPT}
            label="Video file"
            hint="MP4, MOV, M4V, WebM or MKV, up to 500 MB. Audio files work too."
            dropLabel="Choose or drop a video"
            maxSizeBytes={MAX_BYTES}
            onFile={(f) => void onFile(f)}
          />
          {loading && (
            <p className="text-[0.85rem] text-muted" role="status" data-testid="v2a-loading">
              Reading the sound track… Long videos take a few seconds.
            </p>
          )}
          {error && (
            <p className="text-[0.85rem] font-semibold text-danger" role="alert" data-testid="v2a-error">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="wbPane" data-testid="v2a-source">
        <div className="wbPaneHead">
          <span className="wbPaneTitle">{file ? file.name : "Your video"}</span>
          <span className="wbHint tabular-nums" data-testid="v2a-info">
            {clip && file ? `Audio ${formatClock(duration)} · ${clip.channels.length === 1 ? "mono" : "stereo"} · video ${formatBytes(file.size)}` : "No video yet"}
          </span>
        </div>
        <div className="wbPaneBody flex flex-col gap-4 p-3">
          {videoUrl ? (
            <video src={videoUrl} controls muted className="max-h-[320px] w-full rounded-lg bg-black" preload="metadata" data-testid="v2a-video" />
          ) : (
            <p className="wbEmpty">Choose a video. Its sound track is read on this device and you can save it as MP3 or WAV. The video itself is not changed.</p>
          )}

          <label className="wbSwitch">
            <input type="checkbox" checked={partial} onChange={(e) => setPartial(e.target.checked)} disabled={!clip} data-testid="v2a-partial" /> Only save part of
            the sound
          </label>

          {partial && clip && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="v2a-start" className="wbLabel">
                  From
                </label>
                <input
                  id="v2a-start"
                  className="input w-32 tabular-nums"
                  value={startText}
                  onChange={(e) => setStartText(e.target.value)}
                  onBlur={() => commitText("start")}
                  onKeyDown={(e) => e.key === "Enter" && commitText("start")}
                  inputMode="decimal"
                  data-testid="v2a-from"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="v2a-end" className="wbLabel">
                  To
                </label>
                <input
                  id="v2a-end"
                  className="input w-32 tabular-nums"
                  value={endText}
                  onChange={(e) => setEndText(e.target.value)}
                  onBlur={() => commitText("end")}
                  onKeyDown={(e) => e.key === "Enter" && commitText("end")}
                  inputMode="decimal"
                  data-testid="v2a-to"
                />
              </div>
              <p className="text-[0.8rem] text-muted sm:col-span-2">
                Type times as minutes and seconds, such as 1:30 or 1:30.5. You can read the time you want from the video player above.
              </p>
            </div>
          )}
        </div>
      </div>

      <AudioOutputPanel
        idPrefix="v2a"
        seconds={clip ? Math.max(0, to - from) : 0}
        channels={clip?.channels.length ?? 1}
        disabled={!clip}
        makeClip={makeClip}
        fileName={(ext) => outputName(file?.name ?? "video", "", ext)}
        actionLabel="Extract audio"
      />

      <p className="wbHint">
        Your browser reads the sound track and the page writes the MP3 on this device, so the video is never uploaded. MP4 and MOV videos with AAC sound work in every current browser; WebM and MKV work in Chrome, Edge and Firefox. Audio is saved at 44.1 kHz. 192 kbps suits most music and 128 kbps is plenty for talks and lectures.
      </p>
    </div>
  );
}
