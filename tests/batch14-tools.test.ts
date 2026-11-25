import { describe, expect, it } from "vitest";
import { CUTOFF_MAX, CUTOFF_MIN, cutoffToPosition, fillNoise, formatClock, makeLoopable, newNoiseState, positionToCutoff, remainingSeconds, roughness, timerLabel } from "@/lib/tools/noise.logic";
import { extensionFor, fileStamp, formatBytes, formatDuration, levelToDb, pickMimeType, rmsLevel } from "@/lib/tools/mediarecord.logic";
import { CAMERA_MESSAGES, aspectRatio, cameraProblem, fpsFromTimes, megapixels, resolutionName } from "@/lib/tools/webcam.logic";
import { clampWpm, countWords, elapsedForOffset, paceName, readSeconds, scrollOffset } from "@/lib/tools/teleprompter.logic";
import { calculateMarketing, marketingProblem, maxAffordableCpa, type MarketingInput } from "@/lib/tools/marketing.logic";

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("noise", () => {
  const N = 60000;
  const make = (color: "white" | "pink" | "brown") => {
    const out = new Float32Array(N);
    fillNoise(color, out, newNoiseState(), seeded(7));
    return out;
  };

  it("keeps every color inside -1 and 1", () => {
    for (const c of ["white", "pink", "brown"] as const) {
      const out = make(c);
      expect(Math.max(...out)).toBeLessThanOrEqual(1);
      expect(Math.min(...out)).toBeGreaterThanOrEqual(-1);
    }
  });

  it("is centred on zero", () => {
    for (const c of ["white", "pink", "brown"] as const) {
      const out = make(c);
      const mean = out.reduce((a, b) => a + b, 0) / out.length;
      expect(Math.abs(mean)).toBeLessThan(0.05);
    }
  });

  it("gets smoother from white to pink to brown", () => {
    const w = roughness(make("white"));
    const p = roughness(make("pink"));
    const b = roughness(make("brown"));
    expect(w).toBeGreaterThan(p);
    expect(p).toBeGreaterThan(b);
  });

  it("is not silent and is at a similar level for all colors", () => {
    for (const c of ["white", "pink", "brown"] as const) {
      const out = make(c);
      const rms = Math.sqrt(out.reduce((a, b) => a + b * b, 0) / out.length);
      expect(rms).toBeGreaterThan(0.05);
      expect(rms).toBeLessThan(0.6);
    }
  });

  it("carries filter state across blocks so there is no seam", () => {
    for (const c of ["white", "pink", "brown"] as const) {
      const whole = new Float32Array(1000);
      fillNoise(c, whole, newNoiseState(), seeded(3));
      const rng = seeded(3);
      const state = newNoiseState();
      const a = new Float32Array(400);
      const b = new Float32Array(600);
      fillNoise(c, a, state, rng);
      fillNoise(c, b, state, rng);
      expect(Array.from(a)).toEqual(Array.from(whole.slice(0, 400)));
      expect(Array.from(b)).toEqual(Array.from(whole.slice(400)));
    }
  });

  it("joins a loop without a jump", () => {
    const fade = 2000;
    const length = 20000;
    for (const c of ["white", "pink", "brown"] as const) {
      const raw = new Float32Array(length + fade);
      fillNoise(c, raw, newNoiseState(), seeded(11));
      const loop = makeLoopable(raw, fade);
      expect(loop.length).toBe(length);
      // The sample after the last one in the loop is the one that follows it in the raw noise.
      expect(loop[0]).toBe(raw[length]);
      expect(loop[length - 1]).toBe(raw[length - 1]);
      expect(loop[fade + 5]).toBe(raw[fade + 5]);
      if (c === "brown") expect(Math.abs(loop[0] - loop[length - 1])).toBeLessThan(0.05);
      expect(Math.max(...loop)).toBeLessThanOrEqual(1);
    }
  });

  it("roughness handles tiny and silent input", () => {
    expect(roughness(new Float32Array(1))).toBe(0);
    expect(roughness(new Float32Array(10))).toBe(0);
  });

  it("works out sleep timer time left", () => {
    expect(remainingSeconds(0, 15, 0)).toBe(900);
    expect(remainingSeconds(0, 15, 899500)).toBe(1);
    expect(remainingSeconds(0, 15, 900000)).toBe(0);
    expect(remainingSeconds(0, 15, 5_000_000)).toBe(0);
  });

  it("formats clocks and timer labels", () => {
    expect(formatClock(75)).toBe("1:15");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(0)).toBe("0:00");
    expect(timerLabel(0)).toBe("No timer");
    expect(timerLabel(45)).toBe("45 minutes");
    expect(timerLabel(60)).toBe("1 hour");
    expect(timerLabel(480)).toBe("8 hours");
  });

  it("maps the softness slider on a log scale", () => {
    expect(positionToCutoff(0)).toBe(CUTOFF_MIN);
    expect(positionToCutoff(1)).toBe(CUTOFF_MAX);
    expect(positionToCutoff(0.5)).toBe(2000);
    expect(cutoffToPosition(2000)).toBeCloseTo(0.5, 5);
    expect(cutoffToPosition(1)).toBe(0);
  });
});

describe("media recording helpers", () => {
  it("picks the first supported format", () => {
    expect(pickMimeType("audio", (m) => m === "audio/webm")).toBe("audio/webm");
    expect(pickMimeType("audio", () => true)).toBe("audio/webm;codecs=opus");
    expect(pickMimeType("video", (m) => m === "video/mp4")).toBe("video/mp4");
    expect(pickMimeType("video", () => false)).toBeNull();
  });

  it("chooses a file extension from the type", () => {
    expect(extensionFor("audio/webm;codecs=opus")).toBe("webm");
    expect(extensionFor("video/mp4")).toBe("mp4");
    expect(extensionFor("audio/mp4")).toBe("m4a");
    expect(extensionFor("audio/ogg;codecs=opus")).toBe("ogg");
    expect(extensionFor(null)).toBe("webm");
  });

  it("formats durations and sizes", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65000)).toBe("1:05");
    expect(formatDuration(3725000)).toBe("1:02:05");
    expect(formatDuration(-5)).toBe("0:00");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatBytes(3 * 1024 ** 3)).toBe("3.00 GB");
    expect(formatBytes(-1)).toBe("0 B");
  });

  it("measures loudness from waveform bytes", () => {
    expect(rmsLevel(new Uint8Array(100).fill(128))).toBe(0);
    expect(rmsLevel(new Uint8Array([0, 255, 0, 255]))).toBeGreaterThan(0.99);
    const half = new Uint8Array(1000).map((_, i) => Math.round(128 + 64 * Math.sin((i / 1000) * Math.PI * 20)));
    expect(rmsLevel(half)).toBeCloseTo(0.3536, 2);
    expect(rmsLevel([])).toBe(0);
  });

  it("converts level to decibels", () => {
    expect(levelToDb(1)).toBeCloseTo(0, 5);
    expect(levelToDb(0.1)).toBeCloseTo(-20, 5);
    expect(levelToDb(0)).toBe(-60);
    expect(levelToDb(0.0001)).toBe(-60);
  });

  it("builds a file stamp", () => {
    expect(fileStamp(new Date(2026, 10, 23, 14, 5, 9))).toBe("2026-11-23-14-05-09");
  });
});

describe("webcam", () => {
  it("names resolutions", () => {
    expect(resolutionName(3840, 2160)).toBe("4K Ultra HD");
    expect(resolutionName(1920, 1080)).toBe("Full HD (1080p)");
    expect(resolutionName(1280, 720)).toBe("HD (720p)");
    expect(resolutionName(640, 480)).toBe("Standard definition (480p)");
    expect(resolutionName(320, 240)).toBe("Low resolution");
    expect(resolutionName(1080, 1920)).toBe("Full HD (1080p)");
  });

  it("finds the aspect ratio", () => {
    expect(aspectRatio(1920, 1080)).toBe("16:9");
    expect(aspectRatio(1366, 768)).toBe("16:9");
    expect(aspectRatio(640, 480)).toBe("4:3");
    expect(aspectRatio(1000, 1000)).toBe("1:1");
    expect(aspectRatio(1080, 1920)).toBe("9:16");
    expect(aspectRatio(1234, 567)).toBe("1234:567");
    expect(aspectRatio(0, 10)).toBe("");
  });

  it("counts megapixels", () => {
    expect(megapixels(1920, 1080)).toBe(2.1);
    expect(megapixels(3840, 2160)).toBe(8.3);
  });

  it("works out frames per second", () => {
    const times = Array.from({ length: 31 }, (_, i) => (i * 1000) / 30);
    expect(fpsFromTimes(times)).toBe(30);
    expect(fpsFromTimes([5])).toBeNull();
    expect(fpsFromTimes([5, 5])).toBeNull();
  });

  it("maps camera errors to plain messages", () => {
    expect(cameraProblem("NotAllowedError", true, true)).toBe("denied");
    expect(cameraProblem("NotFoundError", true, true)).toBe("not-found");
    expect(cameraProblem("NotReadableError", true, true)).toBe("busy");
    expect(cameraProblem("Weird", true, true)).toBe("other");
    expect(cameraProblem(undefined, false, false)).toBe("insecure");
    expect(cameraProblem(undefined, true, false)).toBe("unsupported");
    expect(CAMERA_MESSAGES.denied).toMatch(/blocked/);
  });
});

describe("teleprompter", () => {
  it("counts words", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("  hello   world\nfoo ")).toBe(3);
  });

  it("works out reading time", () => {
    expect(readSeconds(300, 150)).toBe(120);
    expect(readSeconds(0, 150)).toBe(0);
    expect(readSeconds(100, 0)).toBe(0);
  });

  it("keeps the speed in range and names it", () => {
    expect(clampWpm(10)).toBe(40);
    expect(clampWpm(1000)).toBe(400);
    expect(clampWpm(Number.NaN)).toBe(150);
    expect(clampWpm(149.6)).toBe(150);
    expect(paceName(100)).toBe("Slow");
    expect(paceName(150)).toBe("Conversational");
    expect(paceName(170)).toBe("Brisk");
    expect(paceName(220)).toBe("Very fast");
  });

  it("scrolls at a steady speed and ends on time", () => {
    expect(scrollOffset(0, 60, 1000)).toBe(0);
    expect(scrollOffset(30, 60, 1000)).toBe(500);
    expect(scrollOffset(60, 60, 1000)).toBe(1000);
    expect(scrollOffset(90, 60, 1000)).toBe(1000);
    expect(scrollOffset(10, 0, 1000)).toBe(0);
    expect(elapsedForOffset(500, 60, 1000)).toBe(30);
    expect(elapsedForOffset(2000, 60, 1000)).toBe(60);
  });
});

describe("marketing metrics", () => {
  const base: MarketingInput = { spend: 1000, impressions: 200000, clicks: 4000, conversions: 200, revenue: 6000, marginPercent: 40 };

  it("calculates every metric", () => {
    const r = calculateMarketing(base);
    expect(r.ctr).toBeCloseTo(2, 10);
    expect(r.cpc).toBeCloseTo(0.25, 10);
    expect(r.cpm).toBeCloseTo(5, 10);
    expect(r.conversionRate).toBeCloseTo(5, 10);
    expect(r.cpa).toBeCloseTo(5, 10);
    expect(r.revenuePerConversion).toBeCloseTo(30, 10);
    expect(r.roas).toBeCloseTo(6, 10);
    expect(r.roi).toBeCloseTo(500, 10);
    expect(r.netRevenue).toBe(5000);
    expect(r.profit).toBeCloseTo(1400, 10);
    expect(r.breakEvenRoas).toBeCloseTo(2.5, 10);
  });

  it("leaves out what the numbers cannot give", () => {
    const r = calculateMarketing({ spend: 500, impressions: null, clicks: 0, conversions: null, revenue: null, marginPercent: null });
    expect(r.ctr).toBeNull();
    expect(r.cpc).toBeNull();
    expect(r.cpm).toBeNull();
    expect(r.cpa).toBeNull();
    expect(r.roas).toBeNull();
    expect(r.profit).toBeNull();
    expect(r.breakEvenRoas).toBeNull();
  });

  it("handles zero spend and zero conversions", () => {
    const r = calculateMarketing({ ...base, spend: 0, conversions: 0 });
    expect(r.roas).toBeNull();
    expect(r.roi).toBeNull();
    expect(r.cpa).toBeNull();
    expect(r.cpc).toBe(0);
    expect(r.conversionRate).toBe(0);
  });

  it("flags impossible numbers", () => {
    expect(marketingProblem(base)).toBeNull();
    expect(marketingProblem({ ...base, clicks: 300000 })).toMatch(/Clicks cannot be higher/);
    expect(marketingProblem({ ...base, conversions: 5000 })).toMatch(/Conversions cannot be higher/);
    expect(marketingProblem({ ...base, spend: -1 })).toMatch(/cannot be negative/);
    expect(marketingProblem({ ...base, marginPercent: 0 })).toMatch(/margin/i);
    expect(marketingProblem({ ...base, marginPercent: 120 })).toMatch(/margin/i);
  });

  it("finds the most you can pay for a conversion", () => {
    expect(maxAffordableCpa(30, 40)).toBe(12);
    expect(maxAffordableCpa(0, 40)).toBeNull();
    expect(maxAffordableCpa(30, 0)).toBeNull();
  });
});
