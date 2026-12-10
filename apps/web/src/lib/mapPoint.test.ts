import { describe, expect, it } from "vitest";
import { hasCorrectedPoint, mapPoint } from "./mapPoint";

describe("mapPoint", () => {
  it("moves exactly the four places to the main landmass", () => {
    expect(mapPoint({ id: 86, lat: 4.0, lon: -53.07 })).toEqual([2.35, 46.56]);
    expect(mapPoint({ id: 80, lat: 35.89, lon: -5.35 })).toEqual([-3.6, 40.2]);
    expect(mapPoint({ id: 91, lat: 54.66, lon: -6.47 })).toEqual([-2.57, 53.77]);
    const nz = mapPoint({ id: 188, lat: -50.76, lon: 166.12 });
    expect(nz[1]).toBeLessThan(-40);
    expect(nz[1]).toBeGreaterThan(-47);
    expect(nz[0]).toBeGreaterThan(168);
  });
  it("returns the stored point as [lon, lat] for every other place", () => {
    expect(mapPoint({ id: 67, lat: 51.1, lon: 10.4 })).toEqual([10.4, 51.1]);
    expect(mapPoint({ id: 1, lat: 0, lon: 0 })).toEqual([0, 0]);
  });
  it("flags the four ids only", () => {
    expect([86, 80, 91, 188].every(hasCorrectedPoint)).toBe(true);
    expect(hasCorrectedPoint(67)).toBe(false);
  });
});
