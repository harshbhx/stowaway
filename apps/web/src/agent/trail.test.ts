// The agent's trail, kept in the same graph the site builds, in Node: each lookup becomes a ToolCall linked
// to its session and to what it touched, each answer is linked to its lookups, and the records stay as they were.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { nodeHost, type NodeHost } from "../engine/nodeHost";
import { stats } from "../engine/graph";
import type { TrailAnswerRow, TrailCallRow } from "../engine/trail";
import { runPlanner, type PlaceName } from "./planner";
import { memoryShortlist } from "./shortlist";
import { runTool } from "./steps";
import { touchedBy, TrailRecorder } from "./trail";
import type { ToolContext } from "./tools";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const graphDir = `${root}apps/web/public/graph/`;
const places = JSON.parse(readFileSync(`${graphDir}places.json`, "utf8")) as PlaceName[];
const spain = places.find((p) => p.name === "Spain")!.id;

describe("what a lookup touched", () => {
  it("finds places and species by the tools' own field names", () => {
    const t = touchedBy(
      { place_id: 80, as_of: 2000, from_place_ids: [3, 4], species_ids: [9] },
      { species: [{ id: 6178, rides_in_from: [{ place_id: 21 }] }], routes: [{ from_place_id: 5 }], rows: [{ id: 999 }] },
    );
    expect(t.places.sort((a, b) => a - b)).toEqual([3, 4, 5, 21, 80]);
    expect(t.species.sort((a, b) => a - b)).toEqual([9, 6178]);
  });
  it("reads run_cypher's $place and $taxon, and nothing from its rows", () => {
    expect(touchedBy({ query: "…", params: { place: 80, taxon: 6178 } }, { rows: [{ id: 1, place_id: 2 }] })).toEqual({ places: [80], species: [6178] });
  });
});

describe("the trail in the graph", () => {
  let host: NodeHost;
  let ctx: ToolContext;
  let trail: TrailRecorder;
  const errors: Error[] = [];

  beforeAll(async () => {
    host = nodeHost({ graphDir, wasmPath: `${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm` });
    await host.ready();
    trail = new TrailRecorder(host.trail, "test-session", "site", (e) => errors.push(e));
    ctx = { host, shortlist: memoryShortlist(), baseUrl: "", trail };
  }, 120_000);

  const count = async (q: string) => ((await host.cypher<{ n: number }>(q)).rows[0]?.n ?? 0);

  it("keeps each lookup and the answer, linked to what they touched", async () => {
    const before = await count("MATCH (n) WHERE NOT (n:Session OR n:ToolCall OR n:Answer) RETURN count(n) AS n");
    const turn = trail.begin("Why is the Asian tiger mosquito on Spain's list in 2000?", "planner");
    const t0 = performance.now();
    const text = await runPlanner("Why is the Asian tiger mosquito on Spain's list in 2000?", places, ctx, () => {});
    await trail.answer(text, performance.now() - t0);
    await trail.settled();
    expect(errors).toEqual([]);

    const answers = (await host.trailRead<TrailAnswerRow>("answers", { limit: 5 })).rows;
    expect(answers).toHaveLength(1);
    expect(answers[0]).toMatchObject({ session: "test-session", turn, by: "planner", origin: "site" });
    expect(answers[0].calls.map((c) => c.name)).toEqual(["find_species", "run_cypher", "watch_list", "route_evidence"]);
    expect(answers[0].calls.every((c) => c.status === "read")).toBe(true);

    const calls = (await host.trailRead<TrailCallRow>("answer_graph", { session: "test-session", turn })).rows;
    const watch = calls.find((c) => c.name === "watch_list")!;
    expect(watch.touched).toContainEqual(expect.objectContaining({ kind: "place", id: spain, name: "Spain" }));
    expect(watch.touched).toContainEqual(expect.objectContaining({ kind: "species", name: "Aedes albopictus", common: "Asian tiger mosquito" }));
    expect(JSON.parse(watch.input)).toMatchObject({ place_id: spain, as_of: 2000 });

    // the records themselves are as they were
    expect(await count("MATCH (n) WHERE NOT (n:Session OR n:ToolCall OR n:Answer) RETURN count(n) AS n")).toBe(before);
  }, 120_000);

  it("keeps a refused call as rolled back, with its reason and nothing touched", async () => {
    trail.begin("check today's list", "planner");
    await expect(runTool("what_arrived", { place_id: spain, as_of: 2023, species_ids: [1] }, ctx, () => {})).rejects.toThrow();
    await trail.settled();
    const r = await host.cypher<{ status: string; error: string; touched: number }>(
      "MATCH (c:ToolCall {name: 'what_arrived'}) OPTIONAL MATCH (c)-[t:TOUCHED]->() RETURN c.status AS status, c.error AS error, count(t) AS touched",
    );
    expect(r.rows[0]).toMatchObject({ status: "rolled_back", touched: 0 });
    expect(r.rows[0].error).toMatch(/ten years haven't happened/);
  }, 60_000);

  it("answers the cookbook's audit question: calls, rows and refusals per tool", async () => {
    const rows = (await host.trailRead<{ tool: string; calls: number; refused: number }>("by_tool")).rows;
    expect(rows.find((r) => r.tool === "what_arrived")).toMatchObject({ calls: 1, refused: 1 });
    expect(rows.find((r) => r.tool === "watch_list")?.calls).toBe(1);
    const most = (await host.trailRead<{ kind: string; name: string; lookups: number }>("most_touched", { limit: 3 })).rows;
    expect(most.slice(0, 2).map((m) => `${m.kind} ${m.name} ${m.lookups}`).sort()).toEqual(["place Spain 3", "species Aedes albopictus 3"]);
  });

  it("lets the agent read its trail but never write it", async () => {
    const r = await runTool("run_cypher", { query: "MATCH (:Session)-[:HAS_CALL]->(c:ToolCall) RETURN count(c) AS n" }, ctx, () => {});
    expect((r.output as { rows: { n: number }[] }).rows[0].n).toBeGreaterThanOrEqual(5);
    await expect(runTool("run_cypher", { query: "MATCH (c:ToolCall) DETACH DELETE c" }, ctx, () => {})).rejects.toThrow(/only read queries/);
  });

  it("holds each lookup once: the schema refuses a second call with the same number", async () => {
    const call = { session: "dup", seq: 1, turn: 1, ts: Date.now(), origin: "site" as const, by: "planner", model: null, name: "x", title: "x", ask: "", status: "read" as const, rows: 0, ms: 0, queries: 0, input: "{}", error: null, places: [], species: [] };
    await host.trail({ op: "call", call });
    await expect(host.trail({ op: "call", call })).rejects.toThrow(/trail_call/);
  });

  it("clears the trail and nothing else", async () => {
    const before = await count("MATCH ()-[r:RECORDED_IN]->() RETURN count(r) AS n");
    await host.trail({ op: "clear" });
    expect((await host.trailRead("answers", { limit: 5 })).rows).toEqual([]);
    expect(await count("MATCH (n) WHERE n:Session OR n:ToolCall OR n:Answer RETURN count(n) AS n")).toBe(0);
    expect(await count("MATCH ()-[r:RECORDED_IN]->() RETURN count(r) AS n")).toBe(before);
  });
});

// stats() is what the engine room shows: the trail is never counted as part of the graph
it("counts the graph without its trail", () => {
  const rows: Record<string, unknown>[] = [];
  const exec = (q: string) => {
    rows.push({ q });
    return { columns: ["n"], rows: [{ n: 1 }], error: null };
  };
  stats(exec);
  expect(rows.map((r) => String(r.q))).toEqual([expect.stringContaining("NOT (n:Session OR n:ToolCall OR n:Answer)"), expect.stringContaining("'HAS_CALL', 'TOUCHED', 'ANSWERED', 'BASED_ON'")]);
});
