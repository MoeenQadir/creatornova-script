"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { fileStamp } from "@/lib/tools/mediarecord.logic";
import { CAMERA_MESSAGES, RESOLUTIONS, aspectRatio, cameraProblem, fpsFromTimes, megapixels, resolutionName } from "@/lib/tools/webcam.logic";
import { canvasToBlob, downloadBlob, newCanvas } from "../shared/canvas";
import { StatCard } from "../shared/Workbench";

interface Info {
  label: string;
  width: number;
  height: number;
  settingsFps: number | null;
  facing: string | null;
  maxWidth: number | null;
  maxHeight: number | null;
}

type VideoWithFrames = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number) => void) => number; cancelVideoFrameCallback?: (id: number) => void };

export function WebcamTester() {
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [preset, setPreset] = useState("auto");
  const [mirror, setMirror] = useState(true);
  const [info, setInfo] = useState<Info | null>(null);
  const [fps, setFps] = useState<number | null>(null);
  const [shots, setShots] = useState(0);

  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const times = useRef<number[]>([]);
  const frameId = useRef<number | null>(null);
  const fpsTimer = useRef<number | null>(null);
  const sizeListener = useRef<(() => void) | null>(null);

  const supported = typeof window === "undefined" ? true : Boolean(navigator.mediaDevices?.getUserMedia);

  function stopWatching() {
    const v = video.current as VideoWithFrames | null;
    if (frameId.current !== null && v?.cancelVideoFrameCallback) v.cancelVideoFrameCallback(frameId.current);
    frameId.current = null;
    if (fpsTimer.current !== null) window.clearInterval(fpsTimer.current);
    fpsTimer.current = null;
    times.current = [];
  }

  function stop() {
    stopWatching();
    if (sizeListener.current) {
      video.current?.removeEventListener("loadedmetadata", sizeListener.current);
      video.current?.removeEventListener("resize", sizeListener.current);
      sizeListener.current = null;
    }
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setOn(false);
    setInfo(null);
    setFps(null);
  }

  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  function watchFrames() {
    const v = video.current as VideoWithFrames | null;
    if (!v) return;
    times.current = [];
    if (v.requestVideoFrameCallback) {
      const onFrame = (now: number) => {
        times.current.push(now);
        if (times.current.length > 90) times.current.shift();
        frameId.current = v.requestVideoFrameCallback!(onFrame);
      };
      frameId.current = v.requestVideoFrameCallback(onFrame);
      fpsTimer.current = window.setInterval(() => {
        const recent = times.current.filter((t) => t > (times.current[times.current.length - 1] ?? 0) - 2000);
        setFps(fpsFromTimes(recent));
      }, 1000);
    }
  }

  async function start(nextDevice = deviceId, nextPreset = preset) {
    setError(null);
    if (!supported) {
      setError(CAMERA_MESSAGES[cameraProblem(undefined, window.isSecureContext, false)]);
      return;
    }
    stop();
    try {
      const size = RESOLUTIONS.find((r) => r.id === nextPreset);
      const media = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: nextDevice ? { exact: nextDevice } : undefined,
          width: size ? { ideal: size.width } : undefined,
          height: size ? { ideal: size.height } : undefined,
        },
        audio: false,
      });
      stream.current = media;
      const v = video.current;
      if (v) {
        v.srcObject = media;
        await v.play().catch(() => undefined);
      }
      const track = media.getVideoTracks()[0];
      const settings = track?.getSettings?.() ?? {};
      const caps = (track as MediaStreamTrack & { getCapabilities?: () => MediaTrackCapabilities })?.getCapabilities?.();
      const maxOf = (c: unknown): number | null => (c && typeof c === "object" && "max" in c && typeof (c as { max: unknown }).max === "number" ? (c as { max: number }).max : null);
      const readSize = () => {
        const w = video.current?.videoWidth || settings.width || 0;
        const h = video.current?.videoHeight || settings.height || 0;
        setInfo({
          label: track?.label || "Camera",
          width: w,
          height: h,
          settingsFps: typeof settings.frameRate === "number" ? Math.round(settings.frameRate * 10) / 10 : null,
          facing: settings.facingMode ?? null,
          maxWidth: maxOf(caps?.width),
          maxHeight: maxOf(caps?.height),
        });
      };
      readSize();
      sizeListener.current = readSize;
      v?.addEventListener("loadedmetadata", readSize);
      v?.addEventListener("resize", readSize);
      setOn(true);
      watchFrames();
      try {
        setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"));
      } catch {
        /* the list is a convenience */
      }
    } catch (e) {
      stop();
      setError(CAMERA_MESSAGES[cameraProblem((e as DOMException)?.name, window.isSecureContext, true)]);
    }
  }

  async function snapshot() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = newCanvas(v.videoWidth, v.videoHeight);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0);
    const blob = await canvasToBlob(canvas, "image/png");
    downloadBlob(blob, `webcam-${fileStamp(new Date())}.png`);
    setShots((n) => n + 1);
  }

  const shownFps = fps ?? info?.settingsFps ?? null;

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Camera options">
        <div className="wbGroup flex flex-wrap items-center gap-2">
          <label htmlFor="cam-device" className="wbLabel">
            Camera
          </label>
          <select
            id="cam-device"
            className="input max-w-[16rem]"
            value={deviceId}
            onChange={(e) => {
              setDeviceId(e.target.value);
              if (on) void start(e.target.value, preset);
            }}
          >
            <option value="">Default camera</option>
            {devices.map((d, i) => (
              <option key={d.deviceId || i} value={d.deviceId}>
                {d.label || `Camera ${i + 1}`}
              </option>
            ))}
          </select>
        </div>
        <div className="wbGroup flex flex-wrap items-center gap-2">
          <label htmlFor="cam-res" className="wbLabel">
            Ask for
          </label>
          <select
            id="cam-res"
            className="input"
            value={preset}
            onChange={(e) => {
              setPreset(e.target.value);
              if (on) void start(deviceId, e.target.value);
            }}
          >
            <option value="auto">Browser default</option>
            {RESOLUTIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="wbGroup">
          <label className="wbSwitch">
            <input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /> Mirror the picture
          </label>
        </div>
      </div>

      <div className="wbPane">
        <div className="wbPaneBody flex flex-col items-center gap-3 p-3">
          <div className="relative w-full max-w-3xl overflow-hidden rounded-xl bg-black" style={{ aspectRatio: info && info.width && info.height ? `${info.width} / ${info.height}` : "16 / 9" }}>
            <video ref={video} className="h-full w-full object-contain" style={{ transform: mirror ? "scaleX(-1)" : undefined }} muted playsInline autoPlay data-testid="cam-video" />
            {!on && <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-[0.95rem] text-white/80">The camera is off. Press Start camera and allow access when your browser asks.</div>}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" className={`wbBtn ${on ? "wbBtnDanger" : "wbBtnPrimary"}`} onClick={() => (on ? stop() : void start())} data-testid="cam-toggle" disabled={!supported} aria-pressed={on}>
              <Icon name={on ? "close" : "eye"} size={15} /> {on ? "Stop camera" : "Start camera"}
            </button>
            <button type="button" className="wbBtn" onClick={() => void snapshot()} disabled={!on} data-testid="cam-snapshot">
              <Icon name="image" size={14} /> Save a photo
            </button>
          </div>
          {!supported && (
            <p className="text-[0.85rem] font-semibold text-danger" role="alert">
              {CAMERA_MESSAGES.unsupported}
            </p>
          )}
          {error && (
            <p className="text-[0.85rem] font-semibold text-danger" role="alert" data-testid="cam-error">
              {error}
            </p>
          )}
          {shots > 0 && <p className="text-[0.8rem] text-muted">{shots === 1 ? "1 photo saved to your downloads." : `${shots} photos saved to your downloads.`}</p>}
        </div>
      </div>

      {on && info && info.width > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite" data-testid="cam-stats">
          <StatCard emphasis label="Resolution" value={`${info.width} × ${info.height}`} hint={resolutionName(info.width, info.height)} />
          <StatCard label="Frame rate" value={shownFps === null ? "Measuring" : `${shownFps} fps`} hint={fps !== null ? "Measured on screen" : info.settingsFps !== null ? "Reported by the camera" : "Needs a moment"} />
          <StatCard label="Shape" value={aspectRatio(info.width, info.height)} hint={`${megapixels(info.width, info.height)} megapixels`} />
          <StatCard label="Camera" value={info.label} hint={info.facing ? `Facing ${info.facing}` : info.maxWidth && info.maxHeight ? `Up to ${info.maxWidth} × ${info.maxHeight}` : "Name given by the browser"} />
        </div>
      )}

      <p className="wbHint">
        The picture comes straight from your camera to this page and is never recorded or uploaded, and the camera light goes off when you press Stop. The resolution is what the camera actually delivers, which can be lower than the size you ask for if the camera cannot do it. The frame rate is measured from the frames shown on screen, so a slow computer or a dim room, where cameras lengthen the exposure, can lower it. Devices with several cameras appear in the list once you have allowed access.
      </p>
    </div>
  );
}
