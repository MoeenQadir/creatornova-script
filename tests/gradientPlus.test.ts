import { describe, expect, it } from "vitest";
import { buildGradient, GRADIENT_PRESETS, gradientTailwindClass, linearGradientLine, positionFraction, radialRadii } from "@/lib/tools/cssgen.logic";

const stops = [
  { colorHex: "#7c3aed", positionPercent: 100 },
  { colorHex: "#4f46e5", positionPercent: 0 },
];

describe("gradient generator", () => {
  it("writes linear, radial and conic CSS with sorted stops", () => {
    expect(buildGradient({ kind: "linear", stops, angleDeg: 135, shape: "circle", position: "center" })).toBe(
      "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)",
    );
    expect(buildGradient({ kind: "radial", stops, angleDeg: 0, shape: "ellipse", position: "top left" })).toBe(
      "radial-gradient(ellipse at top left, #4f46e5 0%, #7c3aed 100%)",
    );
    expect(buildGradient({ kind: "conic", stops, angleDeg: 90, shape: "circle", position: "center" })).toBe(
      "conic-gradient(from 90deg at center, #4f46e5 0%, #7c3aed 100%)",
    );
    expect(() => buildGradient({ kind: "radial", stops: [stops[0]], angleDeg: 0, shape: "circle", position: "center" })).toThrow(/two/);
  });

  it("makes a Tailwind class without spaces", () => {
    expect(gradientTailwindClass("linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)")).toBe(
      "bg-[linear-gradient(135deg,#4f46e5_0%,#7c3aed_100%)]",
    );
  });

  it("matches the CSS gradient line and farthest-corner radii", () => {
    const down = linearGradientLine(180, 200, 100);
    expect(down.x0).toBeCloseTo(100);
    expect(down.y0).toBeCloseTo(0);
    expect(down.y1).toBeCloseTo(100);
    const diag = linearGradientLine(45, 100, 100);
    // At 45° in a square the line runs corner to corner.
    expect(diag.x0).toBeCloseTo(0);
    expect(diag.y0).toBeCloseTo(100);
    expect(diag.x1).toBeCloseTo(100);
    expect(diag.y1).toBeCloseTo(0);
    expect(radialRadii("circle", 50, 50, 100, 100).rx).toBeCloseTo(Math.hypot(50, 50));
    const e = radialRadii("ellipse", 100, 50, 200, 100);
    expect(e.rx / e.ry).toBeCloseTo(2);
    expect(positionFraction("bottom right")).toEqual({ x: 1, y: 1 });
    expect(positionFraction("top")).toEqual({ x: 0.5, y: 0 });
  });

  it("ships presets that are all valid", () => {
    for (const p of GRADIENT_PRESETS) {
      expect(() => buildGradient({ shape: "circle", position: "center", ...p.spec })).not.toThrow();
    }
  });
});
