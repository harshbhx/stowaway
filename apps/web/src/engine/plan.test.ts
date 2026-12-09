// Reading Relate's plan envelope and telling it in one line. The plan below is the shape Relate 1.5 returns for
// PROFILE of queries/reveal.cypher (trimmed to the keys the view reads), with its fused seek and expand.
import { describe, expect, it } from "vitest";
import { cacheState, flatten, fmtMs, indexOf, isFused, isScan, isSeek, readPlan, summarize, type PlanNode } from "./plan";

const node = (operator: string, details: string, extra: Partial<PlanNode> = {}): PlanNode => ({
  operator, details, identifiers: [], estimated_rows: null, estimate_provenance: null, actual: null, fused_into: null, fused_metrics: null, body_of: null, children: [], ...extra,
});
const actual = (rows: number, db_hits: number, time_ms: number) => ({ rows, db_hits, time_ms, total_time_ms: time_ms });

const reveal: PlanNode = node("ProduceResults", "2 item(s), ordered", {
  actual: actual(3, 0, 0.02),
  children: [
    node("NodeIndexSeek", "RANGE INDEX b:Region(id) WHERE id = $place, (b:Region)<-[r:RECORDED_IN]-(t:Taxon), WHERE filter, strategy: MorselPipeline", {
      estimated_rows: 1, estimate_provenance: "measured", actual: actual(3, 1132, 22.7),
      children: [
        node("NodeIndexSeek", "RANGE INDEX b:Region(id) WHERE id = $place", { estimated_rows: 1, fused_into: 1 }),
        node("Expand", "(b:Region)<-[r:RECORDED_IN]-(t:Taxon)", { estimated_rows: 298, fused_into: 1 }),
      ],
    }),
  ],
});

const envelope = (over: Record<string, unknown> = {}) => ({
  columns: ["id", "arrived"], rows: [], error: null,
  elapsed_ms: 23.18, parse_ms: 0.377, plan_ms: 0.043, execute_ms: 22.76, plan_cache: "miss",
  plan: { schema: "relate.plan/v1", profiled: true, statement: "MATCH ...", root: reveal },
  ...over,
});

describe("readPlan", () => {
  it("reads the plan and the timing keys from an envelope", () => {
    const got = readPlan(envelope())!;
    expect(got.plan.root.operator).toBe("ProduceResults");
    expect(got.timing.execute_ms).toBeCloseTo(22.76);
    expect(got.timing.plan_cache).toBe("miss");
  });
  it("returns null when there is no plan, or one of another schema", () => {
    expect(readPlan(envelope({ plan: undefined }))).toBeNull();
    expect(readPlan(envelope({ plan: null }))).toBeNull();
    expect(readPlan(envelope({ plan: { schema: "relate.plan/v2", root: reveal } }))).toBeNull();
  });
});

describe("indexOf", () => {
  it("names the index a seek uses and the predicate it answers", () => {
    expect(indexOf(reveal.children[0])).toEqual({ kind: "RANGE", target: "b:Region(id)", predicate: "id = $place" });
    expect(indexOf(reveal.children[0].children[0])).toEqual({ kind: "RANGE", target: "b:Region(id)", predicate: "id = $place" });
  });
  it("names the full-text index a procedure call searches", () => {
    expect(indexOf(node("ProcedureCall", "db.index.fulltext.queryNodes()"))).toEqual({ kind: "FULLTEXT", target: "db.index.fulltext.queryNodes", predicate: null });
  });
  it("is null for an operator with no index", () => {
    expect(indexOf(node("Expand", "(a:Region)-[rt:ROUTE]->(b:Region), WHERE filter"))).toBeNull();
  });
});

describe("operators", () => {
  it("tells seeks from scans, and fused steps from operators", () => {
    expect(isSeek(reveal.children[0])).toBe(true);
    expect(isScan(node("NodeByLabelScan", "(t:Taxon)"))).toBe(true);
    expect(isScan(reveal.children[0])).toBe(false);
    expect(flatten(reveal).filter(isFused)).toHaveLength(2);
  });
});

describe("summarize", () => {
  it("counts the seek once although a fused step repeats it, and adds the db hits", () => {
    const s = summarize(readPlan(envelope())!.plan, readPlan(envelope())!.timing);
    expect(s.seeks).toBe(1);
    expect(s.dbHits).toBe(1132);
    expect(s.cache).toBe("miss");
    expect(s.text).toBe("Relate answered in 23.2 ms: parse 0.38, plan 0.04, execute 22.8; 1 index seek, 1,132 db hits; plan cache miss");
  });
  it("leaves db hits out of an EXPLAIN, and names a scan", () => {
    const plan = { schema: "relate.plan/v1" as const, profiled: false, statement: "", root: node("EagerAggregation", "", { children: [node("NodeByLabelScan", "(t:Taxon)")] }) };
    const s = summarize(plan, { elapsed_ms: 0.4, parse_ms: 0.2, plan_ms: 0.1, execute_ms: 0.1 });
    expect(s.text).toBe("Relate answered in 0.40 ms: parse 0.20, plan 0.10, execute 0.10; 0 index seeks, 1 label scan");
  });
});

describe("small helpers", () => {
  it("reads the plan cache however Relate says it", () => {
    expect(cacheState("hit")).toBe("hit");
    expect(cacheState(false)).toBe("miss");
    expect(cacheState({ status: "HIT" })).toBe("hit");
    expect(cacheState(undefined)).toBeNull();
  });
  it("rounds milliseconds to what a person reads", () => {
    expect([fmtMs(144.79), fmtMs(4.23), fmtMs(0.377), fmtMs(0.043), fmtMs(0.002), fmtMs(0)]).toEqual(["145", "4.2", "0.38", "0.04", "<0.01", "0"]);
  });
});
