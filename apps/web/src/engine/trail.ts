// The agent's trail, kept in the graph beside the records: every lookup as a ToolCall node linked to its
// Session and to the places and species it touched, and every answer linked to the lookups it was written
// from (Relate's cookbook recipe "tool-call provenance"; the Cypher is in queries/trail/). Pure functions over
// an `exec` callback, like graph.ts, so the browser worker, the MCP server and the tests share them.
import schema from "@queries/trail/schema.cypher?raw";
import recordCall from "@queries/trail/record_call.cypher?raw";
import recordAnswer from "@queries/trail/record_answer.cypher?raw";
import answers from "@queries/trail/answers.cypher?raw";
import answerGraph from "@queries/trail/answer_graph.cypher?raw";
import byTool from "@queries/trail/by_tool.cypher?raw";
import mostTouched from "@queries/trail/most_touched.cypher?raw";
import clear from "@queries/trail/clear.cypher?raw";
import summary from "@queries/trail/summary.cypher?raw";
import { must, type Exec } from "./graph";
import type { Params, QueryResult } from "./types";

/** The trail's reads, by name; each is the file queries/trail/<name>.cypher. */
export const TRAIL_READS = { answers, answer_graph: answerGraph, by_tool: byTool, most_touched: mostTouched, summary } as const;
export type TrailRead = keyof typeof TRAIL_READS;
export const TRAIL_WRITES = { schema, record_call: recordCall, record_answer: recordAnswer, clear } as const;

export interface TrailCall {
  session: string;
  seq: number;
  turn: number;
  /** epoch milliseconds, a whole number (the schema requires it) */
  ts: number;
  origin: "site" | "mcp";
  by: string;
  model: string | null;
  name: string;
  title: string;
  ask: string;
  status: "read" | "committed" | "rolled_back";
  rows: number;
  ms: number;
  queries: number;
  /** the call's input, as JSON text */
  input: string;
  error: string | null;
  places: number[];
  species: number[];
}

export interface TrailAnswer {
  session: string;
  turn: number;
  ts: number;
  ask: string;
  text: string;
  by: string;
  model: string | null;
  ms: number;
  seqs: number[];
}

export type TrailOp = { op: "call"; call: TrailCall } | { op: "answer"; answer: TrailAnswer } | { op: "clear" };

/** One row of queries/trail/answers.cypher. */
export interface TrailAnswerRow {
  session: string;
  turn: number;
  ask: string;
  by: string;
  model: string | null;
  ms: number;
  ts: number;
  origin: "site" | "mcp";
  calls: { seq: number; name: string; title: string; status: TrailCall["status"]; rows: number; touched: number }[];
}

/** One row of queries/trail/answer_graph.cypher: a lookup and what it touched. */
export interface TrailCallRow {
  seq: number;
  name: string;
  title: string;
  status: TrailCall["status"];
  rows: number;
  ms: number;
  queries: number;
  input: string;
  touched: { kind: "place" | "species"; id: number; name: string; common: string | null }[];
}

/** The statements of a .cypher file that holds several, separated by semicolons; comments dropped. */
export function statements(text: string): string[] {
  const body = text.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  return body.split(";").map((s) => s.trim()).filter(Boolean);
}

/** A writer for one graph: creates the trail's constraints the first time it writes, then keeps each op. */
export function trailWriter(exec: Exec): (op: TrailOp) => Record<string, unknown> {
  let ready = false;
  return (op) => {
    if (!ready) {
      for (const s of statements(schema)) must(exec, s);
      ready = true;
    }
    if (op.op === "clear") return must(exec, clear).rows[0] ?? {};
    if (op.op === "call") return must(exec, recordCall, { ...op.call, ts: Math.round(op.call.ts) }).rows[0] ?? {};
    return must(exec, recordAnswer, { ...op.answer, ts: Math.round(op.answer.ts) }).rows[0] ?? {};
  };
}

/** Run one of the trail's reads; the result is named like a query file, trail/<name>. */
export function readTrail<R = Record<string, unknown>>(exec: Exec, name: TrailRead, params: Params = {}): QueryResult<R> {
  const query = TRAIL_READS[name];
  const t0 = performance.now();
  const r = exec(query, params);
  const ms = performance.now() - t0;
  if (r.error) throw new Error(r.error);
  return { name: `trail/${name}`, query, params, rows: r.rows as R[], columns: r.columns, ms };
}
