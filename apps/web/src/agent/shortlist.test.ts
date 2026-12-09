import { beforeEach, describe, expect, it } from "vitest";
import { memoryShortlist } from "./shortlist";
import type { ShortlistItem } from "./tools";

const item = (as_of: number, note: string | null = null): ShortlistItem => ({ species_id: 1, name: "Aedes albopictus", common: "Asian tiger mosquito", place_id: 2, place: "Spain", as_of, note, added: "2026-12-09T00:00:00Z" });

describe("the shortlist", () => {
  let s: ReturnType<typeof memoryShortlist>;
  beforeEach(() => (s = memoryShortlist()));

  it("keeps an earlier add's year when the same species is added for another year", () => {
    s.add(item(2000));
    s.add(item(2023));
    expect(s.list().map((x) => x.as_of)).toEqual([2000, 2023]);
  });

  it("replaces an add for the same species, place and year", () => {
    s.add(item(2000, "first"));
    s.add(item(2000, "second"));
    expect(s.list()).toHaveLength(1);
    expect(s.list()[0].note).toBe("second");
  });

  it("removes one year, or every year when none is given", () => {
    s.add(item(2000));
    s.add(item(2023));
    s.remove(1, 2, 2000);
    expect(s.list().map((x) => x.as_of)).toEqual([2023]);
    s.add(item(1990));
    s.remove(1, 2);
    expect(s.list()).toEqual([]);
  });

  it("takes another tab's list without saving it back", () => {
    const saved: ShortlistItem[][] = [];
    const t = memoryShortlist([], (i) => saved.push(i));
    t.replace([item(2010)]);
    expect(t.list().map((x) => x.as_of)).toEqual([2010]);
    expect(saved).toEqual([]);
  });
});
