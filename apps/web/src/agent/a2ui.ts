// Answers drawn with components, in the shape of Google's A2UI (Agent-to-User Interface, v1.0: a2ui.org/specification):
// the agent sends a declarative message, a `createSurface` with a flat list of components that name each other by id,
// and the page draws only components from a catalog it owns (ui/agent/Surface.tsx). The message is data, never code.
//
// STOWAWAY's subset, and its one rule on top of A2UI: a component never carries data the agent wrote. Every number,
// name and row comes from a binding, `{"@path": "/calls/<call id>/output/…"}` (an RFC 6901 pointer), into the results of
// this answer's own tool calls, which the page builds into the data model itself (dataModelOf). A message that sends its
// own data model, a literal where data belongs, or a title with a digit in it is refused, and the answer is shown as
// plain text. A binding that doesn't resolve, or points at the wrong tool's result, drops that one component.
//
// Claude asks for components in its final message, in a fenced ```a2ui block (UI_NOTE, below); the built-in planner
// builds the same message from its own steps (surfaceFor).
import type { Step } from "./steps";
import type { TraceQuery } from "./tools";

export const A2UI_VERSION = "1.0";
export const CATALOG_ID = "https://stowaway.byharsh.cv/a2ui/v1";
const FENCE = /```a2ui[^\n]*\n([\s\S]*?)```/;
const MAX_COMPONENTS = 12;

/* ------------------------------------------------------------------ the tools' results, as the components read them */
export interface ListSpecies {
  rank: number;
  id: number;
  name: string;
  common: string | null;
  group: string;
  score: number;
  recorded_in_places: number;
  rides_in_from: { place: string; place_id: number; route_q: number; recorded_there_since: number }[];
  other_routes: number;
}
export interface ListOut { place_id: number; as_of: number; group: string; routes_learned_from: [number, number]; set_aside_already_recorded_in_country_per_gbif?: number; species: ListSpecies[] }
export interface NextPlace { rank: number; place_id: number; name: string; subregion: string; score: number; rides_in_from: { place: string; route_q: number; recorded_there_since: number }[] }
export interface NextOut { species_id: number; as_of: number; places: NextPlace[] }
export interface Chain { rank: number; from: string; from_place_id: number; places: string[]; place_ids: number[]; hops: { from: string; to: string; route_q: number }[]; n_hops: number; direct: boolean; score: number }
export interface ChainsOut { species_id: number; place_id: number; as_of: number; routes_learned_from: [number, number]; recorded_in_places: number; started_from_places: number; already_recorded_in_place: number | null; note: string; chains: Chain[] }
export interface RouteRow { from: string; from_place_id: number; group: string; route_q: number; species_moved: number; species_eligible: number }
export interface EvidenceOut { place_id: number; as_of: number; learning_decade: [number, number]; routes: RouteRow[] }
export interface ArrivedOut { place_id: number; as_of: number; window: [number, number]; checked: number; arrived: { species_id: number; first_recorded: number }[] }
export interface Ranked { rank: number; score: number }
export interface WhatIfOut { species_id: number; hypothetical_record_in: number; place_id: number; as_of: number; ranked_among: string; before: Ranked | string; after: Ranked | string; hypothetical_records_left_in_graph: number }
/** A species as the tools name it: everyday name first when there is one. */
export interface Named { name: string; common: string | null }

export interface CallData { tool: string; input: Record<string, unknown>; output: unknown; queries: TraceQuery[] }
/** What bindings read: this answer's tool calls, by the id the answerer gave each one. Built by the page, never sent. */
export interface DataModel { calls: Record<string, CallData> }

/** A step's call id: the tool_use id Claude gave it, or the step's own id for the planner. */
export const callIdOf = (s: Step) => s.callId ?? s.id;

export function dataModelOf(steps: Step[]): DataModel {
  const calls: Record<string, CallData> = {};
  for (const s of steps) if (s.status === "done") calls[callIdOf(s)] = { tool: s.tool, input: s.input, output: s.output, queries: s.queries };
  return { calls };
}

/** RFC 6901: "/calls/t1/output/species/0/name". Undefined when any step of the way is missing. */
export function pointer(root: unknown, path: string): unknown {
  if (path === "" || path === "/") return root;
  if (!path.startsWith("/")) return undefined;
  let at: unknown = root;
  for (const raw of path.slice(1).split("/")) {
    const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
    if (Array.isArray(at)) {
      if (!/^(0|[1-9]\d*)$/.test(key)) return undefined;
      at = at[Number(key)];
    } else if (at !== null && typeof at === "object" && Object.prototype.hasOwnProperty.call(at, key)) {
      at = (at as Record<string, unknown>)[key];
    } else return undefined;
    if (at === undefined) return undefined;
  }
  return at;
}

/* ------------------------------------------------------------------ the catalog, and what a drawn component holds */
export type Resolved =
  | { id: string; kind: "WatchList"; call: string; list: ListOut; limit: number; highlight: number | null; outcomes: { arrived: Record<number, number>; window: [number, number] } | null; title: string | null }
  | { id: string; kind: "RouteGraph"; call: string; list: ListOut; title: string | null }
  | { id: string; kind: "RouteChains"; call: string; out: ChainsOut; species: Named | null; title: string | null }
  | { id: string; kind: "SpeciesMap"; call: string; out: NextOut; species: Named | null; title: string | null }
  | { id: string; kind: "RouteBars"; call: string; out: EvidenceOut; group: string | null; title: string | null }
  | { id: string; kind: "BarChart"; call: string; label: string; value: string; rows: { label: string; value: number }[]; query: string; params: Record<string, unknown>; title: string | null }
  | { id: string; kind: "WhatIf"; call: string; out: WhatIfOut; species: Named | null; title: string | null }
  | { id: string; kind: "StatRow"; stats: { label: string; value: number; call: string }[]; title: string | null }
  | { id: string; kind: "CypherCard"; call: string; tool: string; query: TraceQuery; title: string | null };

/** Each component's properties: whether it must be a binding (data), a literal, and whether it may be left out. */
const PROPS: Record<string, Record<string, "bind" | "bind?" | "int?" | "text" | "text?" | "children" | "stats">> = {
  Column: { children: "children" },
  WatchList: { rows: "bind", limit: "int?", highlight: "bind?", outcomes: "bind?", title: "text?" },
  RouteGraph: { rows: "bind", title: "text?" },
  SpeciesMap: { places: "bind", species: "bind?", title: "text?" },
  RouteChains: { chains: "bind", species: "bind?", title: "text?" },
  BarChart: { rows: "bind", label: "text", value: "text", title: "text?" },
  WhatIf: { result: "bind", species: "bind?", title: "text?" },
  StatRow: { stats: "stats", title: "text?" },
  CypherCard: { query: "bind", title: "text?" },
};
export const CATALOG = Object.keys(PROPS);

type Binding = { "@path": string };
type Count = { "@count": string };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isBinding = (v: unknown): v is Binding => isObj(v) && Object.keys(v).length === 1 && typeof v["@path"] === "string";
const isCount = (v: unknown): v is Count => isObj(v) && Object.keys(v).length === 1 && typeof v["@count"] === "string";
/** Literal words in a component: short, and with no digit, so a number can only ever come from a binding. */
const words = (v: unknown, max = 80): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max && !/\d/.test(v);

export type Validation = { ok: true; components: Resolved[]; dropped: string[] } | { ok: false; error: string };

/** The call a binding reads from, and the value it points at. */
function bound(model: DataModel, b: Binding | Count, ...tools: string[]): { call: string; data: CallData; value: unknown } | null {
  const path = "@path" in b ? b["@path"] : b["@count"];
  const m = /^\/calls\/([^/]+)(\/.*)?$/.exec(path);
  if (!m) return null;
  const call = m[1].replace(/~1/g, "/").replace(/~0/g, "~");
  const data = model.calls[call];
  if (!data || (tools.length && !tools.includes(data.tool))) return null;
  const value = pointer(model, path);
  return value === undefined ? null : { call, data, value };
}

const speciesRows = (v: unknown): v is ListSpecies[] => Array.isArray(v) && v.length > 0 && v.every((r) => isObj(r) && Number.isInteger(r.id) && Number.isInteger(r.rank) && typeof r.name === "string" && typeof r.score === "number" && Array.isArray(r.rides_in_from));
const named = (v: unknown): Named | null => (isObj(v) && typeof v.name === "string" ? { name: v.name, common: typeof v.common === "string" ? v.common : null } : null);

/** One component, with its bindings resolved against the data model; null when any of them doesn't resolve. */
function resolve(c: Record<string, unknown>, model: DataModel): Resolved | null {
  const id = c.id as string;
  const title = typeof c.title === "string" ? c.title : null;
  switch (c.component) {
    case "WatchList":
    case "RouteGraph": {
      const b = bound(model, c.rows as Binding, "watch_list");
      if (!b || !speciesRows(b.value)) return null;
      const list = { ...(b.data.output as ListOut), species: b.value };
      if (c.component === "RouteGraph") return { id, kind: "RouteGraph", call: b.call, list, title };
      const h = c.highlight ? bound(model, c.highlight as Binding) : null;
      const highlight = h && Number.isInteger(h.value) && b.value.some((s) => s.id === h.value) ? (h.value as number) : null;
      const o = c.outcomes ? bound(model, c.outcomes as Binding, "what_arrived") : null;
      if (c.outcomes && !o) return null;
      const outOf = o?.data.output as ArrivedOut | undefined;
      const arrivedRows = o && Array.isArray(o.value) ? (o.value as ArrivedOut["arrived"]) : null;
      const outcomes = arrivedRows && outOf && outOf.place_id === list.place_id && outOf.as_of === list.as_of ? { arrived: Object.fromEntries(arrivedRows.map((x) => [x.species_id, x.first_recorded])), window: outOf.window } : null;
      if (c.outcomes && !outcomes) return null;
      return { id, kind: "WatchList", call: b.call, list, limit: (c.limit as number | undefined) ?? 5, highlight, outcomes, title };
    }
    case "SpeciesMap": {
      const b = bound(model, c.places as Binding, "where_next");
      if (!b || !Array.isArray(b.value) || !b.value.length || !b.value.every((p) => isObj(p) && Number.isInteger(p.place_id) && typeof p.name === "string" && typeof p.score === "number")) return null;
      const s = c.species ? bound(model, c.species as Binding) : null;
      return { id, kind: "SpeciesMap", call: b.call, out: { ...(b.data.output as NextOut), places: b.value as NextPlace[] }, species: s ? named(s.value) : null, title };
    }
    case "RouteChains": {
      const b = bound(model, c.chains as Binding, "how_it_could_get_here");
      const chainOk = (x: unknown) =>
        isObj(x) && Number.isInteger(x.rank) && Array.isArray(x.places) && x.places.length >= 2 && x.places.every((n) => typeof n === "string") && Array.isArray(x.hops) && x.hops.length === x.places.length - 1 &&
        x.hops.every((h) => isObj(h) && typeof h.route_q === "number") && typeof x.score === "number" && typeof x.direct === "boolean";
      if (!b || !Array.isArray(b.value) || !b.value.length || !b.value.every(chainOk)) return null;
      const s = c.species ? bound(model, c.species as Binding) : null;
      return { id, kind: "RouteChains", call: b.call, out: { ...(b.data.output as ChainsOut), chains: b.value as Chain[] }, species: s ? named(s.value) : null, title };
    }
    case "BarChart": {
      const b = bound(model, c.rows as Binding);
      const label = c.label as string, value = c.value as string;
      if (!b || !Array.isArray(b.value) || b.value.length < 1 || b.value.length > 20) return null;
      const rows = b.value as Record<string, unknown>[];
      if (!rows.every((r) => isObj(r) && typeof r[label] === "string" && typeof r[value] === "number" && Number.isFinite(r[value]) && (r[value] as number) >= 0)) return null;
      // the routes into a place read as bars of their strength, with how many species moved
      if (b.data.tool === "route_evidence" && label === "from" && value === "route_q") {
        const g = b.data.input.group;
        return { id, kind: "RouteBars", call: b.call, out: { ...(b.data.output as EvidenceOut), routes: rows as unknown as RouteRow[] }, group: typeof g === "string" && g !== "all" ? g : null, title };
      }
      const q = b.data.queries[0];
      return { id, kind: "BarChart", call: b.call, label, value, rows: rows.map((r) => ({ label: r[label] as string, value: r[value] as number })), query: q?.query ?? String(b.data.input.query ?? ""), params: q?.params ?? {}, title };
    }
    case "WhatIf": {
      const b = bound(model, c.result as Binding, "what_if");
      if (!b || !isObj(b.value) || !("before" in b.value) || !("after" in b.value) || typeof b.value.hypothetical_records_left_in_graph !== "number") return null;
      const s = c.species ? bound(model, c.species as Binding) : null;
      return { id, kind: "WhatIf", call: b.call, out: b.value as unknown as WhatIfOut, species: s ? named(s.value) : null, title };
    }
    case "StatRow": {
      const stats: { label: string; value: number; call: string }[] = [];
      for (const s of c.stats as { label: string; value: Binding | Count }[]) {
        const b = bound(model, s.value);
        if (!b) return null;
        const v = "@count" in s.value ? (Array.isArray(b.value) ? b.value.length : null) : typeof b.value === "number" && Number.isFinite(b.value) ? b.value : null;
        if (v === null) return null;
        stats.push({ label: s.label, value: v, call: b.call });
      }
      return { id, kind: "StatRow", stats, title };
    }
    case "CypherCard": {
      const b = bound(model, c.query as Binding);
      const q = b?.value;
      if (!b || !isObj(q) || typeof q.query !== "string" || typeof q.name !== "string" || typeof q.rows !== "number" || typeof q.ms !== "number") return null;
      return { id, kind: "CypherCard", call: b.call, tool: b.data.tool, query: q as unknown as TraceQuery, title };
    }
  }
  return null;
}

/** Check a message against STOWAWAY's subset of A2UI v1.0 and resolve it against this answer's tool calls. A message
 *  that breaks the schema is refused whole; a component whose data can't be found is dropped on its own. */
export function validate(msg: unknown, model: DataModel): Validation {
  const no = (error: string): Validation => ({ ok: false, error });
  if (!isObj(msg)) return no("the message is not an object");
  if (typeof msg["@invalid"] === "string") return no(msg["@invalid"]);
  if (msg.version !== A2UI_VERSION) return no(`version must be "${A2UI_VERSION}"`);
  const keys = Object.keys(msg).filter((k) => k !== "version");
  if (keys.length !== 1 || keys[0] !== "createSurface") return no("a message holds exactly one createSurface");
  const s = msg.createSurface;
  if (!isObj(s)) return no("createSurface is not an object");
  for (const k of Object.keys(s)) if (!["surfaceId", "catalogId", "components"].includes(k)) return no(k === "dataModel" ? "the data model is built from the tool calls, never sent" : `createSurface has no ${k}`);
  if (typeof s.surfaceId !== "string" || !s.surfaceId) return no("surfaceId is missing");
  if (s.catalogId !== undefined && s.catalogId !== CATALOG_ID) return no(`catalogId must be ${CATALOG_ID}`);
  if (!Array.isArray(s.components) || !s.components.length || s.components.length > MAX_COMPONENTS) return no(`components must be a list of 1 to ${MAX_COMPONENTS}`);
  const byId = new Map<string, Record<string, unknown>>();
  for (const c of s.components) {
    if (!isObj(c) || typeof c.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(c.id)) return no("every component needs an id of letters, digits, - or _");
    if (byId.has(c.id)) return no(`two components are called ${c.id}`);
    const schema = typeof c.component === "string" ? PROPS[c.component] : undefined;
    if (!schema) return no(`${String(c.component)} is not in the catalog`);
    for (const k of Object.keys(c)) if (k !== "id" && k !== "component" && !(k in schema)) return no(`${c.component} has no property ${k}`);
    for (const [k, kind] of Object.entries(schema)) {
      const v = c[k];
      const optional = kind.endsWith("?");
      if (v === undefined) {
        if (!optional) return no(`${c.component} ${c.id} needs ${k}`);
        continue;
      }
      if ((kind === "bind" || kind === "bind?") && !isBinding(v)) return no(`${c.component} ${c.id}: ${k} must be a binding to a tool result, {"@path": "/calls/…"}`);
      if (kind === "int?" && !(Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 50)) return no(`${c.component} ${c.id}: ${k} must be a whole number from 1 to 50`);
      if ((kind === "text" || kind === "text?") && !words(v)) return no(`${c.component} ${c.id}: ${k} must be words without digits`);
      if (kind === "children" && !(Array.isArray(v) && v.length && v.every((x) => typeof x === "string"))) return no(`${c.id}: children must be a list of ids`);
      if (kind === "stats" && !(Array.isArray(v) && v.length >= 1 && v.length <= 4 && v.every((x) => isObj(x) && Object.keys(x).every((k2) => k2 === "label" || k2 === "value") && words(x.label, 40) && (isBinding(x.value) || isCount(x.value)))))
        return no(`${c.id}: stats must be 1 to 4 of {label, value}, each value a binding`);
    }
    byId.set(c.id, c);
  }
  if (!byId.has("root")) return no("no component is called root");
  // walk from the root: a Column lays its children out in order; nothing is drawn twice, no loops
  const order: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  const walk = (id: string, depth: number): string | null => {
    const c = byId.get(id);
    if (!c) return `${id} is named as a child but not sent`;
    if (seen.has(id) || depth > 4) return `${id} is reached twice`;
    seen.add(id);
    if (c.component !== "Column") order.push(c);
    else for (const k of c.children as string[]) {
      const e = walk(k, depth + 1);
      if (e) return e;
    }
    return null;
  };
  const err = walk("root", 0);
  if (err) return no(err);
  const components: Resolved[] = [];
  const dropped: string[] = [];
  for (const c of order) {
    const r = resolve(c, model);
    if (r) components.push(r);
    else dropped.push(c.id as string);
  }
  return { ok: true, components, dropped };
}

/** Claude's final text, without its ```a2ui block, and the block's contents (null when there is none). */
export function extract(text: string): { text: string; raw: string | null } {
  const m = FENCE.exec(text);
  if (!m) return { text, raw: null };
  return { text: (text.slice(0, m.index) + text.slice(m.index + m[0].length)).replace(/\n{3,}/g, "\n\n").trim(), raw: m[1].trim() };
}

/** Parse a block's JSON; a block that isn't JSON is a message that fails validation. */
export function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return { "@invalid": "the block is not JSON" };
  }
}

/* ------------------------------------------------------------------ the planner's message, built from its own steps */
const at = (call: string, rest: string): Binding => ({ "@path": `/calls/${call.replace(/~/g, "~0").replace(/\//g, "~1")}${rest}` });

/** The components a turn's steps support, in the order they ran: a watch list (with its outcomes once checked, and the
 *  species asked about picked out), where a species goes next, the routes behind a list, a what-if, a count. The
 *  built-in planner sends this; it is also what an answer without a message of its own is drawn with. */
export function surfaceFor(steps: Step[]): Record<string, unknown> | null {
  const done = steps.filter((s) => s.status === "done" && isObj(s.output));
  const components: Record<string, unknown>[] = [];
  const lists = new Map<string, Record<string, unknown>>();
  const asked = done.find((s) => s.tool === "find_species" && Array.isArray((s.output as { matches?: unknown[] }).matches) && (s.output as { matches: unknown[] }).matches.length);
  for (const s of done) {
    const o = s.output as Record<string, unknown>;
    const call = callIdOf(s);
    const id = `c${components.length + 1}`;
    if (s.tool === "watch_list" && Array.isArray(o.species) && o.species.length) {
      const key = `${o.place_id}:${o.as_of}`;
      const c: Record<string, unknown> = { id, component: "WatchList", rows: at(call, "/output/species") };
      if (asked && (o.species as { id: number }[]).some((x) => x.id === (asked.output as { matches: { species_id: number }[] }).matches[0].species_id)) c.highlight = at(callIdOf(asked), "/output/matches/0/species_id");
      const before = lists.get(key);
      if (before) Object.assign(before, { rows: c.rows, ...(c.highlight ? { highlight: c.highlight } : {}) });
      else {
        lists.set(key, c);
        components.push(c);
      }
    } else if (s.tool === "what_arrived" && Array.isArray(o.arrived)) {
      const list = lists.get(`${o.place_id}:${o.as_of}`);
      if (list) list.outcomes = at(call, "/output/arrived");
    } else if (s.tool === "where_next" && Array.isArray(o.places) && o.places.length) {
      const sp = asked && (asked.output as { matches: { species_id: number }[] }).matches[0].species_id === o.species_id ? { species: at(callIdOf(asked), "/output/matches/0") } : {};
      components.push({ id, component: "SpeciesMap", places: at(call, "/output/places"), ...sp });
    } else if (s.tool === "how_it_could_get_here" && Array.isArray(o.chains) && o.chains.length) {
      const sp = asked && (asked.output as { matches: { species_id: number }[] }).matches[0].species_id === o.species_id ? { species: at(callIdOf(asked), "/output/matches/0") } : {};
      components.push({ id, component: "RouteChains", chains: at(call, "/output/chains"), ...sp });
    } else if (s.tool === "route_evidence" && Array.isArray(o.routes) && o.routes.length) {
      components.push({ id, component: "BarChart", rows: at(call, "/output/routes"), label: "from", value: "route_q" });
    } else if (s.tool === "what_if" && "before" in o && "after" in o) {
      const sp = asked && (asked.output as { matches: { species_id: number }[] }).matches[0].species_id === o.species_id ? { species: at(callIdOf(asked), "/output/matches/0") } : {};
      components.push({ id, component: "WhatIf", result: at(call, "/output"), ...sp });
    } else if (s.tool === "run_cypher" && Array.isArray(o.rows)) {
      const rows = o.rows as Record<string, unknown>[];
      const cols = (o.columns as string[] | undefined) ?? [];
      const label = cols.find((k) => rows.length >= 2 && rows.length <= 15 && rows.every((r) => typeof r[k] === "string" && r[k] !== ""));
      const value = cols.find((k) => k !== label && rows.every((r) => typeof r[k] === "number" && (r[k] as number) >= 0));
      if (label && value && rows.some((r) => (r[value] as number) > 0)) components.push({ id, component: "BarChart", rows: at(call, "/output/rows"), label, value });
    }
  }
  if (!components.length) return null;
  return { version: A2UI_VERSION, createSurface: { surfaceId: "answer", catalogId: CATALOG_ID, components: [{ id: "root", component: "Column", children: components.map((c) => c.id) }, ...components] } };
}

/** How Claude is asked for components, added to the site's system prompt (agent/claude.ts). No number in it. */
export const UI_NOTE = `Show what you found with components, in the shape of A2UI v1.0. End your final answer (never a message with a tool call) with one fenced code block, language a2ui, holding one message:
{"version":"1.0","createSurface":{"surfaceId":"answer","catalogId":"${CATALOG_ID}","components":[{"id":"root","component":"Column","children":["list"]},{"id":"list","component":"WatchList","rows":{"@path":"/calls/<tool_use id>/output/species"}}]}}
Components are a flat list with ids; "root" is a Column of child ids, or one component. The catalog:
- WatchList {rows, limit?, highlight?, outcomes?}: a watch_list's /output/species; highlight binds a species_id (e.g. a find_species /output/matches/0/species_id); outcomes binds a what_arrived /output/arrived for the same place and year.
- RouteGraph {rows}: the same rows, drawn as the graph behind the list.
- SpeciesMap {places, species?}: a where_next's /output/places; species binds a find_species match.
- RouteChains {chains, species?}: a how_it_could_get_here's /output/chains, drawn as chains of places with each hop's strength; species binds a find_species match. Describes how the routes connect, never a forecast.
- BarChart {rows, label, value, title?}: rows of objects, label and value naming their fields, e.g. a route_evidence's /output/routes with label "from" and value "route_q", or a run_cypher's /output/rows.
- WhatIf {result, species?}: a what_if's /output.
- StatRow {stats: [{label, value}]}: each value a binding to a number, or {"@count": path} to count a list.
- CypherCard {query}: /calls/<tool_use id>/queries/<n>, a query a call ran.
Data is never written into a component: every value is a binding {"@path": "/calls/<tool_use id>/…"} into this answer's own tool results, and never a dataModel. Titles and labels are plain words without digits. Use one to three components that show the answer, or leave the block out when there is nothing to draw. Don't mention the block in your text.`;
