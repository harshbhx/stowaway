// The step cards' words, the follow-ups and the engine-room links are worked out from a turn's steps alone. These check
// that they say only what the steps returned, and only what can be asked next. The components are in agent/a2ui.test.ts.
import { describe, expect, it } from "vitest";
import type { Step } from "../../agent/steps";
import { engineHref, literal, withParams } from "./engineLink";
import { examplesFor, followUps, placeFor, withPlace } from "./suggest";
import type { TraceItem } from "./Trace";
import { inputWords, namesIn } from "./visualModel";

let n = 0;
const step = (tool: string, input: Record<string, unknown>, output: unknown, status: Step["status"] = "done"): TraceItem => ({
  type: "step",
  step: { id: `s${++n}`, tool, title: tool, kind: "read", input, status, queries: [], output },
});

const sp = (rank: number, id: number, name: string, common: string | null, from: [string, number][] = [["Barbados", 18]]) => ({
  rank, id, name, common, group: "insects", score: 0.5 / rank, recorded_in_places: 10,
  rides_in_from: from.map(([place, place_id]) => ({ place, place_id, route_q: 0.03, recorded_there_since: 1990 })), other_routes: 0,
});
const list = (place_id: number, as_of: number, species = [sp(1, 6178, "Aedes albopictus", "Asian tiger mosquito"), sp(2, 7, "Apis mellifera", "Honey bee")]) =>
  step("watch_list", { place_id, as_of, group: "insects" }, { place_id, as_of, group: "insects", routes_learned_from: [1991, 2000], species });

describe("step cards", () => {
  it("name what a step was asked in words, from the names the turn found", () => {
    const items = [list(80, 2000)];
    const names = namesIn(items);
    const s = (items[0] as Extract<TraceItem, { type: "step" }>).step;
    expect(inputWords(s, names, (id) => (id === 80 ? "Spain" : undefined))).toEqual(["Spain", "as of 2000", "insects"]);
  });
});

describe("what to ask next", () => {
  it("follows a list with its top species, its check and where that species goes", () => {
    const next = followUps([list(80, 2000)], "What should Spain watch for in 2000?", false, (id) => (id === 80 ? "Spain" : undefined), new Set());
    expect(next).toEqual(["Why is the Asian tiger mosquito on Spain's list in 2000?", "Was Spain's list in 2000 right?", "Where will the Asian tiger mosquito turn up next?"]);
  });

  it("asks about number 2 after a question about number 1, and never repeats a question", () => {
    const items = [step("find_species", { name: "tiger" }, { matches: [{ species_id: 6178, name: "Aedes albopictus", common: "Asian tiger mosquito" }] }), list(80, 2000)];
    const next = followUps(items, "Why is the Asian tiger mosquito on Spain's list in 2000?", false, () => "Spain", new Set(["Was Spain's list in 2000 right?"]));
    expect(next[0]).toBe("Why is the honey bee on Spain's list in 2000?");
    expect(next).not.toContain("Was Spain's list in 2000 right?");
  });

  it("offers three examples that each show something different", () => {
    expect(examplesFor("United Kingdom", false).map((e) => e.kind)).toEqual(["list", "check", "map"]);
    expect(examplesFor("United Kingdom", true)[0].q).toBe("What should the United Kingdom watch for next?");
    expect(examplesFor("India", true)[2].kind).toBe("whatif");
  });
});

describe("the visitor's place", () => {
  const places = [{ id: 80, name: "Spain" }, { id: 114, name: "India" }];
  const india = places[1];
  it("is added only to a question that names no place and is about something", () => {
    expect(placeFor("What's coming next?", places, india, false)).toEqual(india);
    expect(placeFor("What should Spain watch for?", places, india, false)).toBeNull();
    expect(placeFor("?", places, india, true)).toBeNull();
    // for the planner, a question about a species stays about the species
    expect(placeFor("Where will the Asian tiger mosquito turn up next?", places, india, false)).toBeNull();
    expect(placeFor("Where will the Asian tiger mosquito turn up next?", places, india, true)).toEqual(india);
  });
  it("is said in words the conversation shows", () => {
    expect(withPlace("What's next?", india, false)).toBe("What's next? (India)");
    expect(withPlace("What's next?", india, true)).toBe("What's next?\n\n(My place is India.)");
    expect(withPlace("What's next?", null, true)).toBe("What's next?");
  });
});

describe("run it in the engine room", () => {
  it("writes the parameters in, and leaves strings alone", () => {
    expect(literal("it's")).toBe("'it\\'s'");
    expect(withParams("MATCH (p:Region {id: $place}) WHERE p.name <> '$place' AND x IN $ids RETURN $missing", { place: 80, ids: [1, 2] })).toBe(
      "MATCH (p:Region {id: 80}) WHERE p.name <> '$place' AND x IN [1, 2] RETURN $missing",
    );
  });
  it("leaves comments as they are, so they still name the parameters", () => {
    expect(withParams("// Params: $place (Region.id)\n/* in $place */ MATCH (p:Region {id: $place}) // $place\nRETURN 'a//b', $place", { place: 80 })).toBe(
      "// Params: $place (Region.id)\n/* in $place */ MATCH (p:Region {id: 80}) // $place\nRETURN 'a//b', 80",
    );
  });
  it("links read queries only, with the routes they need", () => {
    const href = engineHref({ name: "watchlist", query: "MATCH (b:Region {id: $place}) RETURN b", params: { place: 80, asOf: 2000 }, rows: 1, ms: 1 });
    expect(href).toMatch(/^\/engine\?cypher=MATCH.*&routes=2000#console$/);
    expect(new URLSearchParams(href!.split("?")[1].split("#")[0]).get("cypher")).toBe("MATCH (b:Region {id: 80}) RETURN b");
    expect(engineHref({ name: "whatif", query: "CREATE (x) DELETE x", params: {}, rows: 0, ms: 1 })).toBeNull();
  });
});
