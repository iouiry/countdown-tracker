import { describe, expect, it } from "vitest";
import { isRegion, regionName, REGIONS } from "@/lib/regions";

describe("regions", () => {
  it("includes the US and Morocco", () => {
    expect(regionName("US")).toBe("United States");
    expect(regionName("MA")).toBe("Morocco");
    expect(isRegion("MA")).toBe(true);
  });

  it("rejects unknown, historical and malformed codes", () => {
    for (const bad of ["ZZ", "SU", "YU", "ma", "", null, 42]) expect(isRegion(bad)).toBe(false);
  });

  it("is sorted by name with unique codes", () => {
    const names = REGIONS.map(([, n]) => n);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en")));
    expect(new Set(REGIONS.map(([c]) => c)).size).toBe(REGIONS.length);
  });
});
