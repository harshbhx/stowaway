import { describe, expect, it } from "vitest";
import type { Place, Via } from "../engine/types";
import { routeFromAnotherContinent, strongestSource } from "./continent";

const P = (id: number, continent: string): Place => ({ id, name: `p${id}`, subregion: "s", continent, lat: 0, lon: 0, iso2: "XX" });
const byId = new Map([P(1, "Europe"), P(2, "Europe"), P(3, "Asia")].map((p) => [p.id, p]));
const v = (placeId: number, q: number, since: number): Via => ({ place: `p${placeId}`, placeId, q, since });

describe("strongestSource", () => {
  it("picks the source with the largest weighted contribution, not the largest q", () => {
    // p3 has the higher q but has had the species for 40 years (weight 0.3); p2 is recent
    const via = [v(3, 0.5, 1980), v(2, 0.3, 2015)];
    expect(strongestSource(via, 2023)?.placeId).toBe(2);
  });
  it("is null when nothing contributes", () => {
    expect(strongestSource([], 2023)).toBeNull();
    expect(strongestSource([v(2, 0, 2020)], 2023)).toBeNull();
  });
});

describe("routeFromAnotherContinent", () => {
  it("flags a strongest route from another continent only", () => {
    expect(routeFromAnotherContinent([v(3, 0.4, 2020), v(2, 0.1, 2020)], 2023, byId.get(1), byId)).toBe(true);
    expect(routeFromAnotherContinent([v(3, 0.1, 2020), v(2, 0.4, 2020)], 2023, byId.get(1), byId)).toBe(false);
  });
  it("does not flag without routes or a place", () => {
    expect(routeFromAnotherContinent([], 2023, byId.get(1), byId)).toBe(false);
    expect(routeFromAnotherContinent([v(3, 0.4, 2020)], 2023, undefined, byId)).toBe(false);
  });
});
