// "Run it yourself": the query behind a result on any page, with its parameters written in, as a link to the engine
// room's console (pages/Engine.tsx reads ?cypher=, and ?routes=, ?seen= or ?genome= for the parts of the graph a query
// needs loaded first). The address carries the query and numbers only. A parameter that is free text, such as a
// search someone typed, keeps the link off, so nothing a visitor wrote ends up in an address; the one kind of word let
// through is a species group (insects, plants, other, or a finer group from the data), which is the site's own word.
import { isReadOnly } from "../engine/graph";
import { withParams } from "./agent/engineLink";

/** A group's name: the site's own category words, never a sentence. */
const GROUP_WORD = /^[A-Za-z][A-Za-z ,'()-]{0,39}$/;
const GROUP_KEYS = new Set(["group", "fine"]);

/** Whether a parameter can go into an address: numbers, yes or no, nothing, lists of ids, a group's name. */
function safe(key: string, v: unknown): boolean {
  if (v === null || v === undefined || typeof v === "boolean") return true;
  if (typeof v === "number") return Number.isFinite(v);
  if (Array.isArray(v)) return v.every((x) => typeof x === "number" && Number.isFinite(x));
  return typeof v === "string" && GROUP_KEYS.has(key) && GROUP_WORD.test(v);
}

/** Where to edit and run this query again by hand, or null when it can't go in a link: a write (the console refuses
 *  them), a free-text parameter, an empty query, or one too long for an address. */
export function runItHref(q: { name: string; query: string; params: Record<string, unknown> }, view?: "plan"): string | null {
  const query = q.query?.trim();
  if (!query || !isReadOnly(query)) return null;
  const params = q.params ?? {};
  if (!Object.entries(params).every(([k, v]) => safe(k, v))) return null;
  const text = withParams(query, params);
  if (text.length > 6000) return null;
  const p = new URLSearchParams({ cypher: text });
  if (/^[a-z_/]+$/.test(q.name) && q.name !== "console" && q.name !== "cypher") p.set("from", q.name);
  if (typeof params.asOf === "number") p.set("routes", String(params.asOf));
  if (q.name === "seen_in" && typeof params.place === "number") p.set("seen", String(params.place));
  if (q.name === "spreads_like") p.set("genome", "1");
  if (view) p.set("view", view);
  return `/engine?${p}#console`;
}
