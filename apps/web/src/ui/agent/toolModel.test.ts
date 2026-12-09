import { describe, expect, it } from "vitest";
import type { Step } from "../../agent/steps";
import { cell, displayQuery, paramPairs, resultTable, stateOf } from "./toolModel";

const step = (status: Step["status"], error?: string): Step => ({ id: "s1", tool: "watch_list", title: "Rank the watch list", kind: "read", input: {}, status, queries: [], error });

describe("a tool card's state", () => {
  it("says running, done and error as they are, and a stopped call as stopped", () => {
    expect(stateOf(step("running"))).toBe("running");
    expect(stateOf(step("done"))).toBe("done");
    expect(stateOf(step("error", "there is no tool called x"))).toBe("error");
    expect(stateOf(step("error", "stopped"))).toBe("stopped");
    expect(stateOf(step("error", "stopped when the page closed"))).toBe("stopped");
  });
});

describe("the query as shown", () => {
  it("drops the comment block a query file opens with", () => {
    expect(displayQuery("// watch list\n// Params: $place\n\nMATCH (n)\n// inline\nRETURN n")).toBe("MATCH (n)\n// inline\nRETURN n");
  });
  it("keeps a query that is only comments whole", () => {
    expect(displayQuery("// nothing to run\n")).toBe("// nothing to run");
  });
});

describe("the parameters", () => {
  it("are short pairs, with lists and objects summarised", () => {
    expect(paramPairs({ place_id: 80, as_of: 2000, species_ids: [1, 2, 3], filter: { a: 1 }, name: "mosquito" })).toEqual([
      ["place_id", "80"], ["as_of", "2000"], ["species_ids", "3 items"], ["filter", "{…}"], ["name", "mosquito"],
    ]);
  });
});

describe("the result as a compact table", () => {
  it("finds the longest list of rows, puts the readable columns first and drops ids", () => {
    const out = { place_id: 80, as_of: 2000, routes_learned_from: [1991, 2000], species: [
      { id: 6178, rank: 1, name: "Aedes albopictus", common: "Asian tiger mosquito", score: 0.91234, rides_in_from: [{ place: "Barbados" }] },
      { id: 1, rank: 2, name: "Apis mellifera", common: "Honey bee", score: 0.5, rides_in_from: [] },
    ] };
    const t = resultTable(out)!;
    expect(t.noun).toBe("species");
    expect(t.total).toBe(2);
    expect(t.cols).toEqual(["rank", "common", "name", "score"]);
    expect(t.rows).toHaveLength(2);
  });
  it("keeps only the first rows, and says how many there were", () => {
    const t = resultTable({ places: Array.from({ length: 12 }, (_, i) => ({ place: `P${i}`, place_id: i })) }, 5)!;
    expect(t.total).toBe(12);
    expect(t.rows).toHaveLength(5);
    expect(t.cols).toEqual(["place"]);
  });
  it("is null for a result with no list of rows", () => {
    expect(resultTable({ before: { rank: 164 }, after: { rank: 37 } })).toBeNull();
    expect(resultTable([1, 2, 3])).toBeNull();
    expect(resultTable(null)).toBeNull();
  });
});

describe("a cell", () => {
  it("groups whole numbers, rounds the rest, and shows nothing as a dash", () => {
    expect(cell(26596)).toBe("26,596");
    expect(cell(0.91234)).toBe("0.912");
    expect(cell(0.5)).toBe("0.5");
    expect(cell(1234.56)).toBe("1234.6");
    expect(cell(null)).toBe("–");
    expect(cell("Spain")).toBe("Spain");
  });
});
