// The graph a query's rows carry, as Relate hands it over. Relate's wire format (the same envelope in the browser's
// WebAssembly build, the CLI and the Python package) writes a node as {kind: "node", id, labels, properties}, a
// relationship as {kind: "relationship", id, type, start_node, end_node, properties}, and a path as the list of its
// nodes and relationships in order (node, relationship, node, ...). `id` is Relate's internal id, the number id(n)
// returns; elementId(n) is "4:rl-id:n<id>" for a node and "5:rl-id:r<id>" for a relationship.
//
// collectGraph walks every value of every row the way relate-db's Cursor.graph() does: a node, relationship or path
// found as a column value or nested in a list or map is collected, a path gives all of its nodes and relationships,
// and each entity is kept once, by id, first occurrence winning. Unlike Cursor.graph() it keeps them in the order the
// rows met them, so when a result is too big to draw, the first rows (an ORDER BY's top) are the ones kept.

export interface WireNode {
  kind: "node";
  id: number;
  labels: string[];
  properties: Record<string, unknown>;
}

export interface WireRel {
  kind: "relationship";
  id: number;
  type: string;
  start_node: number;
  end_node: number;
  properties: Record<string, unknown>;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function isNode(v: unknown): v is WireNode {
  return isObject(v) && v.kind === "node" && typeof v.id === "number" && Array.isArray(v.labels) && isObject(v.properties);
}

export function isRel(v: unknown): v is WireRel {
  return (
    isObject(v) && v.kind === "relationship" && typeof v.id === "number" && typeof v.type === "string" &&
    typeof v.start_node === "number" && typeof v.end_node === "number" && isObject(v.properties)
  );
}

/** elementId() as Relate writes it: the kind and the internal id. */
const ELEMENT = /^([45]):rl-id:([nr])(\d+)$/;
export function parseElementId(v: string): { kind: "node" | "relationship"; id: number } | null {
  const m = ELEMENT.exec(v);
  if (!m || (m[1] === "4") !== (m[2] === "n")) return null;
  return { kind: m[2] === "n" ? "node" : "relationship", id: Number(m[3]) };
}

export interface Collected {
  nodes: Map<number, WireNode>;
  rels: Map<number, WireRel>;
  /** elementId() strings in the rows: entities a follow-up read can fetch, so a result of ids can be drawn too */
  refs: { nodes: Set<number>; rels: Set<number> };
}

/** Every node, relationship and path in the rows, each once, in the order the rows met them. */
export function collectGraph(rows: readonly unknown[]): Collected {
  const out: Collected = { nodes: new Map(), rels: new Map(), refs: { nodes: new Set(), rels: new Set() } };
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) {
      for (const x of v) walk(x);
    } else if (isNode(v)) {
      if (!out.nodes.has(v.id)) out.nodes.set(v.id, v);
    } else if (isRel(v)) {
      if (!out.rels.has(v.id)) out.rels.set(v.id, v);
    } else if (isObject(v)) {
      for (const x of Object.values(v)) walk(x);
    } else if (typeof v === "string" && v.length < 32) {
      const e = parseElementId(v);
      if (e) (e.kind === "node" ? out.refs.nodes : out.refs.rels).add(e.id);
    }
  };
  for (const r of rows) walk(r);
  for (const id of out.nodes.keys()) out.refs.nodes.delete(id);
  for (const id of out.rels.keys()) out.refs.rels.delete(id);
  return out;
}

/** The nodes a drawing needs and the rows did not carry: the ends of relationships, and nodes named by elementId. */
export function missingNodes(c: Collected): number[] {
  const want = new Set(c.refs.nodes);
  for (const r of c.rels.values()) {
    if (!c.nodes.has(r.start_node)) want.add(r.start_node);
    if (!c.nodes.has(r.end_node)) want.add(r.end_node);
  }
  return [...want];
}

/** Whether a result has anything to draw, or ids a follow-up read can turn into something to draw. */
export function hasGraph(c: Collected): boolean {
  return c.nodes.size > 0 || c.rels.size > 0 || c.refs.nodes.size > 0 || c.refs.rels.size > 0;
}

/* ------------------------------------------------------------------ what a drawing holds */

export interface GNode {
  id: number;
  labels: string[];
  /** the label it is coloured by: its first */
  label: string;
  caption: string;
  properties: Record<string, unknown>;
  degree: number;
}

export interface GRel {
  id: number;
  type: string;
  source: number;
  target: number;
  properties: Record<string, unknown>;
}

export interface DrawGraph {
  nodes: GNode[];
  rels: GRel[];
  /** how many the result held, before the cap */
  total: { nodes: number; rels: number };
  /** relationships left out because an end was not in the result (or was cut by the cap) */
  dangling: number;
}

export const MAX_NODES = 300;
export const MAX_RELS = 500;

/** The part of a collected graph that is drawn: the first `maxNodes` nodes, and the relationships between them. */
export function toDraw(c: Pick<Collected, "nodes" | "rels">, maxNodes = MAX_NODES, maxRels = MAX_RELS): DrawGraph {
  const nodes = [...c.nodes.values()].slice(0, maxNodes);
  const keep = new Set(nodes.map((n) => n.id));
  const rels: GRel[] = [];
  let dangling = 0;
  for (const r of c.rels.values()) {
    if (!keep.has(r.start_node) || !keep.has(r.end_node)) {
      dangling++;
      continue;
    }
    if (rels.length < maxRels) rels.push({ id: r.id, type: r.type, source: r.start_node, target: r.end_node, properties: r.properties });
  }
  const degree = new Map<number, number>();
  for (const r of rels) {
    degree.set(r.source, (degree.get(r.source) ?? 0) + 1);
    if (r.target !== r.source) degree.set(r.target, (degree.get(r.target) ?? 0) + 1);
  }
  return {
    nodes: nodes.map((n) => ({ id: n.id, labels: n.labels, label: n.labels[0] ?? "", caption: caption(n), properties: n.properties, degree: degree.get(n.id) ?? 0 })),
    rels,
    total: { nodes: c.nodes.size, rels: c.rels.size },
    dangling,
  };
}

/* ------------------------------------------------------------------ captions, colours and values */

/** Which property names a node, per label; the rest fall back to name, title, year, then id. */
const CAPTION: Record<string, string[]> = {
  Taxon: ["common", "name"],
  Region: ["name"],
  Subregion: ["name"],
  Continent: ["name"],
  Capsule: ["year"],
  Session: ["origin", "id"],
  ToolCall: ["name", "title"],
  Answer: ["ask"],
  Evidence: ["source"],
};

export function caption(n: Pick<WireNode, "labels" | "properties">): string {
  const p = n.properties;
  const keys = [...(CAPTION[n.labels[0] ?? ""] ?? []), "name", "title", "year", "id"];
  for (const k of keys) {
    const v = p[k];
    if (typeof v === "string" && v.trim()) return v;
    if (typeof v === "number") return k === "id" ? `${n.labels[0] ?? "node"} ${v}` : String(v);
  }
  return n.labels[0] ?? "node";
}

/** A caption short enough to sit under a node, cut between words ("United Arab…", never "United Arab Emira…"), so
 *  what is on screen is a run of whole words from the node's accessible name. A first word longer than that stays
 *  whole. */
export function short(s: string, max = 18): string {
  if (s.length <= max) return s;
  const words = s.split(/\s+/);
  let out = words[0];
  for (const w of words.slice(1)) {
    if (out.length + 1 + w.length > max - 1) break;
    out += ` ${w}`;
  }
  return `${out.replace(/[\s,;:.\-–(]+$/, "")}…`;
}

/** The site's paints, fixed for the labels STOWAWAY has (as the schema drawing colours them) and handed out in
 *  order to any other label. */
const PAINTS = ["blue", "orange", "teal", "purple", "yellow", "grey"] as const;
export type Paint = (typeof PAINTS)[number];
const FIXED: Record<string, Paint> = {
  Region: "blue",
  Taxon: "orange",
  Subregion: "teal",
  Continent: "teal",
  ToolCall: "purple",
  Answer: "yellow",
  Session: "grey",
  Capsule: "yellow",
  Meta: "grey",
  Evidence: "grey",
};

export function paints(labels: readonly string[]): Map<string, Paint> {
  const out = new Map<string, Paint>();
  let next = 0;
  for (const l of labels) {
    if (out.has(l)) continue;
    if (FIXED[l]) {
      out.set(l, FIXED[l]);
      continue;
    }
    out.set(l, PAINTS[next++ % PAINTS.length]);
  }
  return out;
}

/** A property value as the panel shows it. */
export function showValue(v: unknown): string {
  if (v === null || v === undefined) return "null";
  // as Cypher writes it: ids and years have no thousands separators
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(6)));
  if (typeof v === "string") return v.length > 240 ? `${v.slice(0, 239)}…` : v;
  if (typeof v === "boolean") return String(v);
  if (Array.isArray(v)) {
    if (v.length > 8 && v.every((x) => typeof x === "number")) return `[${v.length} numbers]`;
    return `[${v.map(showValue).join(", ")}]`;
  }
  if (isObject(v) && typeof v.latitude === "number" && typeof v.longitude === "number") return `point(${(v.latitude as number).toFixed(2)}, ${(v.longitude as number).toFixed(2)})`;
  if (isNode(v)) return `(:${v.labels.join(":")} ${caption(v)})`;
  if (isRel(v)) return `[:${v.type}]`;
  return JSON.stringify(v);
}

/** A result cell with Relate's entities written the way Cypher writes them, for the table beside the drawing. */
export function cell(v: unknown): unknown {
  if (isNode(v)) return `(:${v.labels.join(":")} {${props(v.properties)}})`;
  if (isRel(v)) return `[:${v.type} {${props(v.properties)}}]`;
  if (Array.isArray(v) && v.length && isNode(v[0]) && v.every((x, i) => (i % 2 ? isRel(x) : isNode(x)))) {
    // a path: (a)-[:T]->(b)<-[:U]-(c), each arrow pointing the way its relationship does
    let s = `(${caption(v[0] as WireNode)})`;
    for (let i = 1; i + 1 < v.length; i += 2) {
      const r = v[i] as WireRel;
      const next = v[i + 1] as WireNode;
      const fwd = r.end_node === next.id;
      s += `${fwd ? "-" : "<-"}[:${r.type}]${fwd ? "->" : "-"}(${caption(next)})`;
    }
    return s;
  }
  if (Array.isArray(v) && v.some((x) => isNode(x) || isRel(x))) return `[${v.map((x) => String(cell(x))).join(", ")}]`;
  return v;
}

function props(p: Record<string, unknown>): string {
  const shown = Object.entries(p)
    .filter(([, v]) => !(Array.isArray(v) && v.length > 8))
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${typeof v === "string" ? `'${short(v, 28)}'` : showValue(v)}`);
  return shown.join(", ") + (Object.keys(p).length > 4 ? ", …" : "");
}
