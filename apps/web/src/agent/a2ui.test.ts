// Components in the shape of A2UI (agent/a2ui.ts): the schema a message must meet, and the binding rule on top of it,
// that a component can only show what this answer's tool calls returned.
import { describe, expect, it } from "vitest";
import { CATALOG_ID, dataModelOf, extract, parse, pointer, surfaceFor, UI_NOTE, validate } from "./a2ui";
import type { Step } from "./steps";

const sp = (rank: number, id: number, name: string, common: string | null) => ({
  rank, id, name, common, group: "insects", score: 0.5 / rank, recorded_in_places: 10,
  rides_in_from: [{ place: "Barbados", place_id: 18, route_q: 0.031, recorded_there_since: 1993 }], other_routes: 0,
});
const steps: Step[] = [
  { id: "s1", callId: "toolu_a", tool: "find_species", title: "Find the species", kind: "read", status: "done", input: { name: "tiger mosquito" }, queries: [], output: { matches: [{ species_id: 6178, name: "Aedes albopictus", common: "Asian tiger mosquito" }] } },
  {
    id: "s2", callId: "toolu_b", tool: "watch_list", title: "Rank the watch list", kind: "read", status: "done", input: { place_id: 80, as_of: 2000, group: "insects" },
    queries: [{ name: "watchlist", query: "MATCH (b:Region {id: $place}) RETURN b", params: { place: 80, asOf: 2000 }, rows: 48, ms: 41 }],
    output: { place_id: 80, as_of: 2000, group: "insects", routes_learned_from: [1991, 2000], species: [sp(1, 6178, "Aedes albopictus", "Asian tiger mosquito"), sp(2, 7, "Apis mellifera", "Honey bee")] },
  },
  { id: "s3", callId: "toolu_c", tool: "what_arrived", title: "Check what really arrived", kind: "read", status: "done", input: { place_id: 80, as_of: 2000, species_ids: [6178, 7] }, queries: [], output: { place_id: 80, as_of: 2000, window: [2001, 2010], checked: 2, arrived: [{ species_id: 6178, first_recorded: 2004 }] } },
  { id: "s4", callId: "toolu_d", tool: "where_next", title: "Follow one species", kind: "read", status: "error", input: { species_id: 1 }, queries: [], error: "no" },
];
const model = dataModelOf(steps);
const msg = (components: unknown[], extra: Record<string, unknown> = {}) => ({ version: "1.0", createSurface: { surfaceId: "answer", catalogId: CATALOG_ID, components, ...extra } });
const root = (...ids: string[]) => ({ id: "root", component: "Column", children: ids });
const path = (p: string) => ({ "@path": p });

describe("the message schema", () => {
  it("accepts a flat list of catalog components that name each other by id", () => {
    const r = validate(msg([root("list", "n"), { id: "list", component: "WatchList", rows: path("/calls/toolu_b/output/species"), limit: 3, highlight: path("/calls/toolu_a/output/matches/0/species_id"), outcomes: path("/calls/toolu_c/output/arrived") }, { id: "n", component: "StatRow", stats: [{ label: "Checked", value: path("/calls/toolu_c/output/checked") }, { label: "Arrived", value: { "@count": "/calls/toolu_c/output/arrived" } }] }]), model);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.components.map((c) => c.kind)).toEqual(["WatchList", "StatRow"]);
    expect(r.components[0]).toMatchObject({ limit: 3, highlight: 6178, outcomes: { arrived: { 6178: 2004 }, window: [2001, 2010] } });
    expect(r.components[1]).toMatchObject({ stats: [{ label: "Checked", value: 2 }, { label: "Arrived", value: 1 }] });
  });

  it("refuses anything outside the subset: version, keys, catalog, components, properties, ids, loops", () => {
    const list = { id: "list", component: "WatchList", rows: path("/calls/toolu_b/output/species") };
    const bad: [unknown, RegExp][] = [
      [{ ...msg([root("list"), list]), version: "0.8" }, /version/],
      [{ version: "1.0", updateComponents: { surfaceId: "answer", components: [] } }, /exactly one createSurface/],
      [msg([root("list"), list], { catalogId: "https://example.com/other" }), /catalogId/],
      [msg([root("x"), { id: "x", component: "Script", src: "x.js" }]), /not in the catalog/],
      [msg([root("list"), { ...list, onClick: "alert(1)" }]), /no property onClick/],
      [msg([root("list"), list, list]), /two components/],
      [msg([list]), /no component is called root/],
      [msg([root("ghost")]), /not sent/],
      [msg([root("a"), { id: "a", component: "Column", children: ["root"] }]), /reached twice/],
      [msg([root("list"), { ...list, limit: 500 }]), /from 1 to 50/],
      [parse("{not json"), /not JSON/],
    ];
    for (const [m, why] of bad) {
      const r = validate(m, model);
      expect(r.ok, JSON.stringify(m)).toBe(false);
      if (!r.ok) expect(r.error).toMatch(why);
    }
  });
});

describe("binding: a component shows only what a tool returned", () => {
  it("refuses data written into the message: a data model, a literal number, a digit in a label or title", () => {
    const list = { id: "list", component: "WatchList", rows: path("/calls/toolu_b/output/species") };
    const r1 = validate(msg([root("list"), list], { dataModel: { calls: { toolu_b: { output: { species: [] } } } } }), model);
    expect(r1).toMatchObject({ ok: false, error: /never sent/ });
    const r2 = validate(msg([root("n"), { id: "n", component: "StatRow", stats: [{ label: "Arrived", value: 12 }] }]), model);
    expect(r2.ok).toBe(false);
    const r3 = validate(msg([root("n"), { id: "n", component: "StatRow", stats: [{ label: "Top 3 arrived", value: path("/calls/toolu_c/output/checked") }] }]), model);
    expect(r3).toMatchObject({ ok: false, error: /without digits/ });
    const r4 = validate(msg([root("list"), { ...list, title: "Spain's top 10" }]), model);
    expect(r4.ok).toBe(false);
    const r5 = validate(msg([root("list"), { ...list, rows: [sp(1, 1, "Made up", null)] }]), model);
    expect(r5).toMatchObject({ ok: false, error: /binding/ });
  });

  it("draws nothing for a binding that doesn't resolve, or points at another tool's result", () => {
    const r = validate(
      msg([
        root("a", "b", "c", "d", "e"),
        { id: "a", component: "WatchList", rows: path("/calls/toolu_zzz/output/species") }, // no such call
        { id: "b", component: "SpeciesMap", places: path("/calls/toolu_b/output/species") }, // a watch list is not where_next
        { id: "c", component: "SpeciesMap", places: path("/calls/toolu_d/output/places") }, // the call failed
        { id: "d", component: "StatRow", stats: [{ label: "Places", value: path("/calls/toolu_b/output/species/9/score") }] }, // no tenth row
        { id: "e", component: "CypherCard", query: path("/calls/toolu_b/queries/0") },
      ]),
      model,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dropped).toEqual(["a", "b", "c", "d"]);
    expect(r.components).toHaveLength(1);
    expect(r.components[0]).toMatchObject({ kind: "CypherCard", query: { name: "watchlist", rows: 48 } });
  });

  it("every number a component holds is one the tools returned", () => {
    const fromTools = new Set<number>();
    const walk = (v: unknown) => (typeof v === "number" ? fromTools.add(v) : v && typeof v === "object" && Object.values(v).forEach(walk));
    walk(steps.map((s) => s.output));
    const m = surfaceFor(steps)!;
    const r = validate(m, model);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const shown: number[] = [];
    const collect = (v: unknown) => (typeof v === "number" ? shown.push(v) : v && typeof v === "object" && Object.values(v).forEach(collect));
    collect(r.components.map(({ id: _id, ...c }) => ({ ...c, limit: undefined })));
    for (const n of shown) expect(fromTools.has(n), `${n} is not in a tool result`).toBe(true);
  });

  it("reads RFC 6901 pointers", () => {
    expect(pointer({ a: [{ "b/c": 1, "d~e": 2 }] }, "/a/0/b~1c")).toBe(1);
    expect(pointer({ a: [{ "d~e": 2 }] }, "/a/0/d~0e")).toBe(2);
    expect(pointer({ a: [1] }, "/a/01")).toBeUndefined();
    expect(pointer({ a: 1 }, "a")).toBeUndefined();
  });
});

describe("messages in an answer", () => {
  it("are taken out of Claude's text, and parsed", () => {
    const m = msg([root("list"), { id: "list", component: "WatchList", rows: path("/calls/toolu_b/output/species") }]);
    const text = `Spain's top insect in 2000 was the **Asian tiger mosquito**.\n\n\`\`\`a2ui\n${JSON.stringify(m)}\n\`\`\`\n`;
    const out = extract(text);
    expect(out.text).toBe("Spain's top insect in 2000 was the **Asian tiger mosquito**.");
    expect(validate(parse(out.raw!), model).ok).toBe(true);
    expect(extract("No block here.")).toEqual({ text: "No block here.", raw: null });
  });

  it("are built by the planner from its own steps, the same shape Claude sends", () => {
    const m = surfaceFor(steps) as { createSurface: { components: { component: string; outcomes?: unknown; highlight?: unknown }[] } };
    expect(m.createSurface.components.map((c) => c.component)).toEqual(["Column", "WatchList"]);
    expect(m.createSurface.components[1]).toMatchObject({ outcomes: { "@path": "/calls/toolu_c/output/arrived" }, highlight: { "@path": "/calls/toolu_a/output/matches/0/species_id" } });
    expect(surfaceFor([])).toBeNull();
  });

  it("are asked for in the site's prompt, which states no number the graph didn't produce", () => {
    const names = [CATALOG_ID, "A2UI v1.0", '"1.0"', "a2ui", "/0/"]; // the catalog, the protocol's version, a pointer's index
    expect(names.reduce((t, n) => t.split(n).join(""), UI_NOTE)).not.toMatch(/\d/);
    expect(UI_NOTE).toContain(CATALOG_ID);
  });
});
