// The start page's example answer is kept as data (exampleAnswer.json) so the page draws it without the graph. This runs
// the same question through the built-in planner on the same graph the site builds, and checks the file holds exactly
// the rows it returns. When the data changes, rewrite the file with
// `pnpm --filter @stowaway/web exec vitest run src/ui/landing/exampleAnswer.test.ts -u`.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { nodeHost } from "../../engine/nodeHost";
import { runPlanner, type PlaceName } from "../../agent/planner";
import { memoryShortlist } from "../../agent/shortlist";
import type { Step } from "../../agent/steps";
import type { ToolContext } from "../../agent/tools";
import { EXAMPLE, exampleSurface, lookupSummary, type SavedExample } from "./exampleAnswer";

const root = fileURLToPath(new URL("../../../../../", import.meta.url));
const graphDir = `${root}apps/web/public/graph/`;
const places = JSON.parse(readFileSync(`${graphDir}places.json`, "utf8")) as PlaceName[];
const QUESTION = "What should Spain watch for next?";

describe("the example answer on the start page", () => {
  it("is drawn through the same check as a live answer, with nothing dropped", () => {
    const r = exampleSurface();
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dropped).toEqual([]);
    expect(r.components.map((c) => c.kind)).toEqual(["WatchList"]);
    const list = r.components[0];
    if (list.kind !== "WatchList") return;
    expect(list.list.place_id).toBe(EXAMPLE.place.id);
    expect(list.limit).toBe(3);
  });

  it("is refused, not drawn, when its rows are missing", () => {
    const broken: SavedExample = { ...EXAMPLE, steps: EXAMPLE.steps.map((s) => ({ ...s, output: {} })) };
    const r = exampleSurface(broken);
    expect(r.ok && r.components.length).toBeFalsy();
  });

  it("counts what each lookup returned", () => {
    const s = lookupSummary();
    expect(s.map((x) => x.tool)).toEqual(EXAMPLE.steps.map((x) => x.tool));
    expect(s.every((x) => x.count > 0)).toBe(true);
  });
});

describe("the saved rows match the graph", () => {
  let ctx: ToolContext;
  beforeAll(() => {
    const host = nodeHost({ graphDir, wasmPath: `${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm` });
    ctx = { host, shortlist: memoryShortlist(), baseUrl: "https://stowaway.byharsh.cv", offer: () => {} };
  });

  it("are what the built-in planner's lookups return for the question", async () => {
    const steps = new Map<string, Step>();
    await runPlanner(QUESTION, places, ctx, (e) => {
      if (e.type === "step") steps.set(e.step.id, e.step);
    });
    const done = [...steps.values()].filter((s) => s.status === "done");
    const spain = places.find((p) => p.name === "Spain")!;
    const saved: SavedExample = {
      question: QUESTION,
      place: { id: spain.id, name: spain.name },
      // ids in the order the lookups ran, and no timings: the file stays the same from run to run
      steps: done.map((s, i) => ({ id: `t${i + 1}`, tool: s.tool, title: s.title, kind: s.kind, input: s.input, output: s.output, queries: s.queries.map(({ ms: _ms, ...q }) => q) })),
    };
    expect(saved.steps.map((s) => s.tool)).toEqual(["watch_list", "route_evidence"]);
    await expect(`${JSON.stringify(saved, null, 2)}\n`).toMatchFileSnapshot("./exampleAnswer.json");
  }, 240_000);
});
