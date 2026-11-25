import { describe, expect, it } from "vitest";
import { formatUuidList, generateUuidsV7, inspectUuid } from "@/lib/tools/uuid.logic";

describe("UUID v7 and inspector", () => {
  it("makes valid, time-ordered version 7 UUIDs", () => {
    const ids = generateUuidsV7(200, () => 1_700_000_000_000);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(200);
    expect(inspectUuid(ids[0]).time?.getTime()).toBe(1_700_000_000_000);
  });

  it("moves to the next millisecond when the counter fills up", () => {
    const ids = generateUuidsV7(1000, () => 5, (b) => b.fill(0xff));
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(1000);
  });

  it("reads version, variant and time from pasted UUIDs", () => {
    expect(inspectUuid("{F81D4FAE-7DEC-11D0-A765-00A0C91E6BF6}")).toMatchObject({
      valid: true,
      version: 1,
      variant: "RFC 9562",
      normalized: "f81d4fae-7dec-11d0-a765-00a0c91e6bf6",
    });
    expect(inspectUuid("f81d4fae-7dec-11d0-a765-00a0c91e6bf6").time?.toISOString()).toBe("1997-02-03T17:43:12.216Z");
    expect(inspectUuid("123e4567e89b42d3a456426614174000")).toMatchObject({ valid: true, version: 4 });
    expect(inspectUuid("00000000-0000-0000-0000-000000000000").special).toBe("nil");
    expect(inspectUuid("not-a-uuid").valid).toBe(false);
  });

  it("joins lists for code", () => {
    expect(formatUuidList(["a", "b"], "sql")).toBe("('a', 'b')");
    expect(formatUuidList(["a", "b"], "csv")).toBe("a,b");
    expect(JSON.parse(formatUuidList(["a", "b"], "json"))).toEqual(["a", "b"]);
    expect(formatUuidList(["a", "b"], "lines")).toBe("a\nb");
  });
});
