// "Run it in the engine room": a lookup's Cypher with its parameters written in as literals, so it runs as it stands in
// the engine room's console (pages/Engine.tsx reads ?cypher=, and ?routes= or ?seen= for the parts of the graph a
// query needs loaded first). Only read queries get a link: the console refuses writes, and the what-if is one.
import { isReadOnly } from "../../engine/graph";
import type { TraceQuery } from "../../agent/tools";

/** A value as Cypher writes it. */
export function literal(v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "string") return `'${v.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
  if (Array.isArray(v)) return `[${v.map(literal).join(", ")}]`;
  if (typeof v === "object") return `{${Object.entries(v as Record<string, unknown>).map(([k, x]) => `${k}: ${literal(x)}`).join(", ")}}`;
  return "null";
}

/** The query with each $parameter it was run with written in, leaving string literals and comments as they are (a
 *  comment that names $place keeps saying $place, so "Params: $place (Region.id)" still reads as documentation). */
export function withParams(query: string, params: Record<string, unknown>): string {
  return query.replace(/('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|\$([A-Za-z_][A-Za-z0-9_]*)/g, (m, kept: string | undefined, name: string | undefined) =>
    kept ? kept : name && Object.prototype.hasOwnProperty.call(params, name) ? literal(params[name]) : m,
  );
}

/** Where to run this lookup again by hand, or null when the console can't (a write, or a query too long for a link). */
export function engineHref(q: TraceQuery): string | null {
  if (!isReadOnly(q.query)) return null;
  const text = withParams(q.query.trim(), q.params ?? {});
  if (text.length > 6000) return null;
  const p = new URLSearchParams({ cypher: text });
  if (typeof q.params?.asOf === "number") p.set("routes", String(q.params.asOf));
  if (q.name === "seen_in" && typeof q.params?.place === "number") p.set("seen", String(q.params.place));
  return `/engine?${p}#console`;
}
