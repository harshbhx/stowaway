// What a tool card shows, worked out from a step (ui/agent/Tool.tsx): its state as a badge says it, the Cypher as it
// reads best on screen, the parameters it was called with, and the rows it returned as a compact table. Pure, so it is
// tested on its own (toolModel.test.ts).
import type { Step } from "../../agent/steps";

/** A tool call's state, as its badge says it. "Stopped" is a call the visitor stopped, or the page left: not an error. */
export type ToolState = "queued" | "running" | "done" | "error" | "stopped";

export function stateOf(s: Step): ToolState {
  if (s.status === "error") return /^stopped/.test(s.error ?? "") ? "stopped" : "error";
  return s.status;
}

export const STATE_LABEL: Record<ToolState, string> = { queued: "Queued", running: "Running", done: "Done", error: "Error", stopped: "Stopped" };

/** The query as it reads on screen: without the comment block a query file opens with (the engine room link and the
 *  file keep it). A query that is nothing but comments is shown whole. */
export function displayQuery(query: string): string {
  const lines = query.trim().split("\n");
  let i = 0;
  while (i < lines.length && (/^\s*\/\//.test(lines[i]) || !lines[i].trim())) i++;
  return i < lines.length ? lines.slice(i).join("\n") : query.trim();
}

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isCell = (v: unknown) => v === null || v === undefined || typeof v === "string" || typeof v === "number" || typeof v === "boolean";

/** The parameters a tool was called with, as short key and value pairs (an array or an object is summarised). */
export function paramPairs(input: Record<string, unknown>): [string, string][] {
  return Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? `${v.length} item${v.length === 1 ? "" : "s"}` : isPlain(v) ? "{…}" : String(v)]);
}

export interface ResultTable {
  /** what the rows are, in words: "species", "places" */
  noun: string;
  cols: string[];
  rows: Record<string, unknown>[];
  total: number;
}

/** Columns a reader cares about first; ids and keys go last and are dropped when there are better ones. */
const FIRST = ["rank", "common", "name", "place", "from", "to", "species", "group", "year", "first_recorded", "score", "route_q", "records"];
const isId = (k: string) => k === "id" || /_ids?$/.test(k) || k === "gbif" || k === "key";

/** A compact table of what came back: the longest list of rows in the result (at most two levels down), its first few
 *  rows, and up to four columns whose values are plain. Null when the result has no list of rows. */
export function resultTable(output: unknown, max = 5): ResultTable | null {
  let best: { key: string; rows: Record<string, unknown>[] } | null = null;
  const visit = (v: unknown, key: string, depth: number) => {
    if (Array.isArray(v)) {
      if (v.length && v.every(isPlain) && (!best || v.length > best.rows.length)) best = { key, rows: v as Record<string, unknown>[] };
      return;
    }
    if (isPlain(v) && depth < 2) for (const [k, x] of Object.entries(v)) visit(x, k, depth + 1);
  };
  visit(output, "rows", 0);
  if (!best) return null;
  const { key, rows } = best as { key: string; rows: Record<string, unknown>[] };
  const head = rows.slice(0, max);
  const plain = Object.keys(rows[0]).filter((k) => head.every((r) => isCell(r[k])) && head.some((r) => r[k] !== null && r[k] !== undefined && r[k] !== ""));
  const named = plain.filter((k) => !isId(k));
  const pool = named.length ? named : plain;
  const rank = (k: string) => (FIRST.includes(k) ? FIRST.indexOf(k) : FIRST.length);
  const cols = [...pool].sort((a, b) => rank(a) - rank(b) || pool.indexOf(a) - pool.indexOf(b)).slice(0, 4);
  if (!cols.length) return null;
  return { noun: key.replace(/_/g, " "), cols, rows: head, total: rows.length };
}

/** One cell as text: whole numbers grouped, others to three decimals, nothing as a dash. */
export function cell(v: unknown): string {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString("en") : Math.abs(v) >= 100 ? v.toFixed(1) : v.toPrecision(3).replace(/\.?0+$/, "");
  return String(v);
}

/** A column's heading in words. */
export const heading = (k: string) => k.replace(/_/g, " ");
