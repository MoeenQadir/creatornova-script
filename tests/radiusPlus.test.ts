import { describe, expect, it } from "vitest";
import { buildBlobRadius, buildBorderRadius, collapseCorners, radiusTailwindClass, randomBlob } from "@/lib/tools/cssgen.logic";

describe("border radius upgrades", () => {
  it("keeps rem decimals instead of rounding them away", () => {
    expect(buildBorderRadius({ topLeft: 0.5, topRight: 0.5, bottomRight: 0.5, bottomLeft: 0.5, unit: "rem" })).toBe("0.5rem");
    expect(buildBorderRadius({ topLeft: 0.375, topRight: 0, bottomRight: 0.375, bottomLeft: 0, unit: "rem" })).toBe("0.375rem 0");
  });

  it("collapses corners like the CSS shorthand", () => {
    expect(collapseCorners(["1px", "2px", "3px", "2px"])).toBe("1px 2px 3px");
    expect(collapseCorners(["0", "50%", "0", "50%"])).toBe("0 50%");
  });

  it("builds a blob from four handles and collapses symmetric halves", () => {
    expect(buildBlobRadius({ top: 30, right: 30, bottom: 30, left: 30 })).toBe("30% 70% 70% 30% / 30% 30% 70% 70%");
    expect(buildBlobRadius({ top: 50, right: 50, bottom: 50, left: 50 })).toBe("50%");
    expect(buildBlobRadius({ top: 50, right: 60, bottom: 50, left: 60 })).toBe("50% / 60% 60% 40% 40%");
  });

  it("random blobs stay inside the soft range and Tailwind classes have no spaces", () => {
    const seq = [0, 1, 0.5, 0.25];
    let i = 0;
    expect(randomBlob(() => seq[i++])).toEqual({ top: 20, right: 80, bottom: 50, left: 35 });
    expect(radiusTailwindClass("30% 70% 70% 30% / 30% 30% 70% 70%")).toBe("rounded-[30%_70%_70%_30%/30%_30%_70%_70%]");
  });
});
