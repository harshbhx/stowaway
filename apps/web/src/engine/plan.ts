// Relate's own query plan (schema relate.plan/v1), read from the envelope a PROFILE statement returns, and the
// numbers the Plan view tells from it. Nothing here is estimated by this site: operators, the index each one uses,
// estimated and actual rows, db hits and times are Relate's; this file only reads and adds them up.

/** What Relate measured for one operator when the statement ran under PROFILE. Only the keys the view reads are typed. */
export interface PlanActual {
  rows: number;
  /** time spent in this operator alone */
  time_ms: number;
  /** this operator and everything under it */
  total_time_ms: number;
  db_hits: number;
  seek_ms?: number;
  walk_ms?: number;
  loops?: number | null;
  memory_bytes?: number;
  hops?: number;
  neighbor_walks?: number;
  node_reads?: number;
  [key: string]: unknown;
}

export interface PlanNode {
  operator: string;
  details: string;
  identifiers: string[];
  estimated_rows: number | null;
  /** how Relate got the estimate, such as "measured" */
  estimate_provenance: string | null;
  /** null for EXPLAIN, and for operators Relate fused into another */
  actual: PlanActual | null;
  /** set when this operator runs as part of its parent's step; the number says how many were fused */
  fused_into: number | null;
  fused_metrics: unknown;
  body_of: number | null;
  children: PlanNode[];
}

export interface Plan {
  schema: "relate.plan/v1";
  profiled: boolean;
  statement: string;
  root: PlanNode;
}

/** The timing keys of the envelope, in milliseconds. */
export interface Timing {
  elapsed_ms: number;
  parse_ms: number;
  lex_parse_ms?: number;
  rewrite_ms?: number;
  lower_ms?: number;
  plan_ms: number;
  execute_ms: number;
  result_generation_ms?: number;
  plan_cache?: unknown;
}

const TIMING_KEYS = ["elapsed_ms", "parse_ms", "lex_parse_ms", "rewrite_ms", "lower_ms", "plan_ms", "execute_ms", "result_generation_ms"] as const;

/** The plan and timing from a Relate envelope, or null when the envelope carries no plan (a failed statement, an old
 *  engine). The schema is checked, so a future relate.plan/v2 is not drawn as if it were v1. */
export function readPlan(env: Record<string, unknown>): { plan: Plan; timing: Timing } | null {
  const plan = env.plan as Plan | null | undefined;
  if (!plan || plan.schema !== "relate.plan/v1" || !plan.root || typeof plan.root.operator !== "string") return null;
  const timing: Record<string, unknown> = {};
  for (const k of TIMING_KEYS) if (typeof env[k] === "number") timing[k] = env[k];
  if ("plan_cache" in env) timing.plan_cache = env.plan_cache;
  for (const k of ["elapsed_ms", "parse_ms", "plan_ms", "execute_ms"] as const) timing[k] ??= 0;
  return { plan, timing: timing as unknown as Timing };
}

/** A plan with its timing, as the engine hands it to a page. */
export interface Profiled {
  plan: Plan;
  timing: Timing;
}

/** Operators that are steps of another operator: Relate lists them under it with `fused_into` set. */
export const isFused = (n: PlanNode) => n.fused_into !== null && n.fused_into !== undefined;

/** Every operator in the plan, parents before children. */
export function flatten(n: PlanNode): PlanNode[] {
  return [n, ...n.children.flatMap(flatten)];
}

export interface IndexUse {
  kind: string;
  /** the index as Relate names it: "b:Region(id)" */
  target: string;
  /** the predicate it answers: "id = $place" */
  predicate: string | null;
}

const INDEX = /\b(RANGE|POINT|FULLTEXT|VECTOR|TEXT|LOOKUP) INDEX (\S+)(?: WHERE (.+?))?(?=, (?:\(|\w+ = \(|WHERE filter|strategy:)|$)/;

/** The index an operator reads, as its details name it ("RANGE INDEX b:Region(id) WHERE id = $place, ..."), or the
 *  full-text or vector index a procedure call searches. Null for an operator that uses none. */
export function indexOf(n: PlanNode): IndexUse | null {
  const m = INDEX.exec(n.details);
  if (m) return { kind: m[1], target: m[2], predicate: m[3] ?? null };
  const call = /^db\.index\.(fulltext|vector)\.\w+\(\)/.exec(n.details);
  if (call) return { kind: call[1].toUpperCase(), target: n.details.replace(/\(\)$/, ""), predicate: null };
  return null;
}

/** Whether the operator finds its starting nodes by an index seek (or an index procedure) rather than a scan. */
export const isSeek = (n: PlanNode) => /IndexSeek/.test(n.operator);
/** Operators that read every node of a label (or the whole graph): what an index is there to avoid. */
export const isScan = (n: PlanNode) => /^(NodeByLabelScan|AllNodesScan)/.test(n.operator);

export interface PlanSummary {
  /** the whole statement as Relate timed it */
  totalMs: number;
  parseMs: number;
  planMs: number;
  executeMs: number;
  operators: number;
  seeks: number;
  /** index searches by procedure: full-text and vector */
  searches: number;
  scans: number;
  dbHits: number;
  /** "hit", "miss", or null when Relate did not say */
  cache: "hit" | "miss" | null;
  text: string;
}

/** How Relate said the plan cache went: a boolean, "hit" or "miss", or an object that carries one of them. */
export function cacheState(v: unknown): "hit" | "miss" | null {
  if (v === true) return "hit";
  if (v === false) return "miss";
  if (typeof v === "string") return /hit/i.test(v) ? "hit" : /miss/i.test(v) ? "miss" : null;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    for (const k of ["hit", "hit_cache", "cached"]) if (typeof o[k] === "boolean") return o[k] ? "hit" : "miss";
    for (const k of ["status", "result", "outcome", "state"]) if (typeof o[k] === "string") return cacheState(o[k]);
  }
  return null;
}

/** Milliseconds to the precision a person reads: 4.2, 0.31, 56. */
export function fmtMs(ms: number): string {
  if (!Number.isFinite(ms)) return "0";
  if (ms >= 100) return ms.toFixed(0);
  if (ms >= 1) return ms.toFixed(1);
  if (ms >= 0.01) return ms.toFixed(2);
  return ms === 0 ? "0" : "<0.01";
}

const n0 = (n: number) => n.toLocaleString("en");
const plural = (n: number, w: string) => `${n0(n)} ${w}${n === 1 ? "" : "s"}`;

/** The line above the plan: what Relate did, in Relate's numbers. */
export function summarize(plan: Plan, timing: Timing): PlanSummary {
  // an operator fused into its parent is a step of it, not another operator: counting both would count a seek twice
  const all = flatten(plan.root).filter((n) => !isFused(n));
  const seeks = all.filter(isSeek).length;
  const searches = all.filter((n) => !isSeek(n) && /^ProcedureCall/.test(n.operator) && indexOf(n)).length;
  const scans = all.filter(isScan).length;
  const dbHits = all.reduce((s, n) => s + (n.actual?.db_hits ?? 0), 0);
  const cache = cacheState(timing.plan_cache);
  const found = [plural(seeks, "index seek")];
  if (searches) found.push(plural(searches, "index search"));
  if (scans) found.push(plural(scans, "label scan"));
  if (plan.profiled) found.push(plural(dbHits, "db hit"));
  const text =
    `Relate answered in ${fmtMs(timing.elapsed_ms)} ms: parse ${fmtMs(timing.parse_ms)}, plan ${fmtMs(timing.plan_ms)}, execute ${fmtMs(timing.execute_ms)}; ` +
    found.join(", ") +
    (cache ? `; plan cache ${cache}` : "");
  return { totalMs: timing.elapsed_ms, parseMs: timing.parse_ms, planMs: timing.plan_ms, executeMs: timing.execute_ms, operators: all.length, seeks, searches, scans, dbHits, cache, text };
}
