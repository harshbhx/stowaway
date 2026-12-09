// PROFILE through the Node host, on the real graph: the rows are the rows of the plain run, the plan is Relate's, and
// a write is never profiled.
import { describe, expect, it, beforeAll } from "vitest";
import { fileURLToPath } from "node:url";
import { nodeHost, type NodeHost } from "./nodeHost";
import { indexOf, flatten, isScan, summarize } from "./plan";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
let host: NodeHost;
beforeAll(async () => {
  host = nodeHost({ graphDir: `${root}apps/web/public/graph`, wasmPath: `${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm` });
  await host.routes(2000);
}, 120_000);

describe("profile", () => {
  it("returns the watch list's rows with Relate's plan and timing", async () => {
    const params = { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null };
    const plain = await host.query("watchlist", params);
    const p = await host.profile("watchlist", params);
    expect(p.rows).toEqual(plain.rows);
    expect(p.plan.schema).toBe("relate.plan/v1");
    expect(p.plan.profiled).toBe(true);
    const ops = flatten(p.plan.root);
    expect(ops[0].operator).toBe("ProduceResults");
    expect(ops.some((n) => n.actual && n.actual.db_hits > 0)).toBe(true);
    expect(p.timing.execute_ms).toBeGreaterThan(0);
    expect(summarize(p.plan, p.timing).text).toMatch(/^Relate answered in .* ms: parse .*, plan .*, execute .*; \d+ index seeks?, [\d,]+ db hits/);
  });
  it("shows the index a lookup uses", async () => {
    const p = await host.profile("reveal", { place: 80, asOf: 2000, ids: [1, 2, 3] });
    const seek = flatten(p.plan.root).find((n) => /IndexSeek/.test(n.operator))!;
    expect(indexOf(seek)).toMatchObject({ kind: "RANGE", target: "b:Region(id)" });
    expect(flatten(p.plan.root).some(isScan)).toBe(false);
  });
  it("refuses to profile a write", async () => {
    await expect(host.profile({ cypher: "CREATE (:Region {id: 999999})" })).rejects.toThrow(/read queries/);
    await expect(host.profile("whatif", {})).rejects.toThrow(/read queries/);
  });
});
