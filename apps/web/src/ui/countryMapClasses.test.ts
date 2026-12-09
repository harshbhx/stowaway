// The map shades a place by its share of the largest value, so a long tail of tiny shares stays nearly blank.
import { describe, expect, it } from "vitest";
import { routeClasses } from "./CountryMap";

describe("route classes", () => {
  it("shades by share of the largest, not by rank", () => {
    const c = routeClasses(new Map([[1, 1.0], [2, 0.5], [3, 0.2], [4, 0.05], [5, 0.01]]));
    expect(c.get(1)).toBe(4); // the largest
    expect(c.get(2)).toBe(3); // half of it: strong
    expect(c.get(3)).toBe(1); // a fifth: weak
    expect(c.get(4)).toBe(0); // 5%: very weak
    expect(c.get(5)).toBe(-1); // 1%: the barely tinted tail
  });
  it("keeps a long tail of tiny shares out of the shaded classes", () => {
    const m = new Map<number, number>([[0, 1]]);
    for (let i = 1; i <= 40; i++) m.set(i, 0.02);
    const c = routeClasses(m);
    expect([...c.values()].filter((v) => v >= 0)).toHaveLength(1);
  });
});
