// The graph view's reading of Relate's answers: what it collects from a result is what Relate's own formatter
// collects (renderResult, the recording the CLI draws from), on real envelopes from Relate's WebAssembly build.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initSync, RelateDb, renderResult } from "@relate/relate-wasm";
import { cell, collectGraph, hasGraph, missingNodes, parseElementId, toDraw, caption, short } from "./model";
import { bounds, Simulation } from "./layout";
import answer from "@queries/graph/answer.cypher?raw";
import { trailWriter } from "../../engine/trail";

const root = fileURLToPath(new URL("../../../../../", import.meta.url));
let db: RelateDb;

beforeAll(() => {
  initSync({ module: readFileSync(`${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm`) });
  db = new RelateDb();
  db.execute(
    `CREATE (s:Region {id: 80, name: 'Spain'}), (b:Region {id: 9, name: 'Barbados'}), (c:Region {id: 21, name: 'Cuba'}),
            (t:Taxon {id: 6178, name: 'Aedes albopictus', common: 'Asian tiger mosquito'}), (w:Subregion {name: 'Caribbean'}),
            (b)-[:ROUTE {asOf: 2000, group: 'insects', q: 0.119}]->(s), (c)-[:ROUTE {asOf: 2000, group: 'insects', q: 0.095}]->(s),
            (c)-[:ROUTE {asOf: 2000, group: 'insects', q: 0.05}]->(b), (t)-[:RECORDED_IN {year: 1993}]->(b),
            (b)-[:IN]->(w), (c)-[:IN]->(w)`,
    null,
  );
});

const run = (q: string) => {
  const wire = db.execute(q, null);
  const env = JSON.parse(wire) as { rows: Record<string, unknown>[]; error: string | null };
  expect(env.error).toBeNull();
  const relate = JSON.parse(renderResult([wire])) as { graph: { nodes: { id: number }[]; rels: { id: number }[] } | null };
  return { rows: env.rows, relate: relate.graph ?? { nodes: [], rels: [] } };
};
const ids = (m: Map<number, unknown>) => [...m.keys()].sort((a, b) => a - b);
const sorted = (xs: { id: number }[]) => xs.map((x) => x.id).sort((a, b) => a - b);

describe("collecting the graph a result carries", () => {
  for (const q of [
    "MATCH (n) RETURN n",
    "MATCH ()-[r]->() RETURN r",
    "MATCH p = (:Taxon)-[:RECORDED_IN]->(:Region)-[:ROUTE*1..2]->(:Region {id: 80}) RETURN p",
    "MATCH (a)-[r:ROUTE]->(b) RETURN a, r, b",
    "MATCH (a:Region)-[r:IN]->(w) RETURN w, collect(a) AS places, collect(r) AS ins",
    "MATCH p = (a)-[:ROUTE]->(b) RETURN {path: p, from: a.name} AS m",
    "CALL db.schema.visualization()",
  ]) {
    it(`finds what Relate's own formatter finds: ${q}`, () => {
      const { rows, relate } = run(q);
      const c = collectGraph(rows);
      expect(ids(c.nodes)).toEqual(sorted(relate.nodes));
      expect(ids(c.rels)).toEqual(sorted(relate.rels));
      expect(hasGraph(c)).toBe(true);
    });
  }

  it("keeps each entity once, in the order the rows met it", () => {
    const { rows } = run("MATCH p = (a:Region)-[r:ROUTE]->(b:Region) RETURN p, a, b ORDER BY r.q DESC");
    const c = collectGraph(rows);
    expect([...c.nodes.values()].map((n) => n.properties.name)).toEqual(["Barbados", "Spain", "Cuba"]);
    expect(c.rels.size).toBe(3);
  });

  it("finds nothing in rows of plain values", () => {
    const { rows } = run("MATCH (n:Region) RETURN n.name AS name, n.id AS id, {a: 1, kind: 'node'} AS m");
    expect(hasGraph(collectGraph(rows))).toBe(false);
  });

  it("reads elementId() so a result of ids can be drawn, and asks for the ends a relationship needs", () => {
    const { rows } = run("MATCH (a)-[r:ROUTE]->(b) RETURN elementId(r) AS rel, elementId(a) AS a");
    const c = collectGraph(rows);
    expect(c.nodes.size).toBe(0);
    expect(c.refs.rels.size).toBe(3);
    expect(c.refs.nodes.size).toBe(2);
    expect(hasGraph(c)).toBe(true);
    const r = run("MATCH ()-[r:ROUTE]->() RETURN r");
    const rels = collectGraph(r.rows);
    expect(missingNodes(rels).sort()).toEqual([...new Set([...rels.rels.values()].flatMap((x) => [x.start_node, x.end_node]))].sort());
    expect(parseElementId("4:rl-id:n12")).toEqual({ kind: "node", id: 12 });
    expect(parseElementId("5:rl-id:r3")).toEqual({ kind: "relationship", id: 3 });
    expect(parseElementId("4:rl-id:r3")).toBeNull();
    expect(parseElementId("Spain")).toBeNull();
  });

  it("caps a drawing at its first nodes, and keeps only relationships with both ends drawn", () => {
    const { rows } = run("MATCH p = (a:Region)-[r:ROUTE]->(b:Region) RETURN p ORDER BY r.q DESC");
    const all = collectGraph(rows);
    const d = toDraw(all, 2);
    expect(d.nodes.map((n) => n.caption)).toEqual(["Barbados", "Spain"]);
    expect(d.rels).toHaveLength(1);
    expect(d.dangling).toBe(2);
    expect(d.total).toEqual({ nodes: 3, rels: 3 });
    const whole = toDraw(all);
    expect(whole.nodes.find((n) => n.caption === "Spain")!.degree).toBe(2);
  });

  it("names nodes the way a reader would, and writes cells the way Cypher does", () => {
    expect(caption({ labels: ["Taxon"], properties: { name: "Aedes albopictus", common: "Asian tiger mosquito" } })).toBe("Asian tiger mosquito");
    expect(caption({ labels: ["Taxon"], properties: { name: "Thrips palmi", common: null } })).toBe("Thrips palmi");
    expect(caption({ labels: ["Capsule"], properties: { year: 2000 } })).toBe("2000");
    expect(caption({ labels: ["Thing"], properties: { id: 4 } })).toBe("Thing 4");
    const { rows } = run("MATCH p = (b:Region {id: 9})<-[:ROUTE]-(c:Region) RETURN p");
    expect(cell(rows[0].p)).toBe("(Barbados)<-[:ROUTE]-(Cuba)");
  });
});

describe("where an answer came from (queries/graph/answer.cypher)", () => {
  it("draws the latest answer, the lookups it was based on and what each touched; nothing before the agent answers", () => {
    const exec = (q: string, p?: Record<string, unknown> | null) => JSON.parse(db.execute(q, p ? JSON.stringify(p) : null));
    expect(exec(answer).rows).toEqual([]);
    const keep = trailWriter(exec);
    const call = { session: "s1", turn: 1, origin: "site" as const, by: "planner", model: null, title: "t", ask: "Why the mosquito?", status: "read" as const, rows: 1, ms: 1, queries: 1, input: "{}", error: null };
    keep({ op: "call", call: { ...call, seq: 1, ts: 1, name: "find_species", places: [], species: [6178] } });
    keep({ op: "call", call: { ...call, seq: 2, ts: 2, name: "watch_list", places: [80], species: [6178] } });
    keep({ op: "answer", answer: { session: "s1", turn: 1, ts: 3, ask: "Why the mosquito?", text: "Routes.", by: "planner", model: null, ms: 5, seqs: [1, 2] } });
    const c = collectGraph(exec(answer).rows);
    const labels = [...c.nodes.values()].map((n) => n.labels[0]).sort();
    expect(labels).toEqual(["Answer", "Region", "Session", "Taxon", "ToolCall", "ToolCall"]);
    const types = [...c.rels.values()].map((r) => r.type).sort();
    expect(types).toEqual(["ANSWERED", "BASED_ON", "BASED_ON", "HAS_CALL", "HAS_CALL", "TOUCHED", "TOUCHED", "TOUCHED"]);
    expect(missingNodes(c)).toEqual([]);
  });
});

describe("captions", () => {
  it("cut between words, so what is on screen is whole words of the node's name", () => {
    expect(short("Spain")).toBe("Spain");
    expect(short("United Arab Emirates")).toBe("United Arab…");
    expect(short("Central America and the Caribbean")).toBe("Central America…");
    expect(short("Turks and Caicos Islands")).toBe("Turks and Caicos…");
    expect(short("Korea, Democratic People's Republic")).toBe("Korea, Democratic…");
    expect(short("Pseudomonasaeruginosaceae bacterium")).toBe("Pseudomonasaeruginosaceae…");
  });
});

describe("the layout", () => {
  it("settles the same way every time, with no two nodes on top of each other", () => {
    const make = () => {
      const nodes = Array.from({ length: 40 }, (_, i) => ({ x: 0, y: 0, vx: 0, vy: 0, r: 16 + (i % 3) * 4, fx: null, fy: null }));
      const links = Array.from({ length: 39 }, (_, i) => ({ s: Math.floor(i / 3), t: i + 1 }));
      const s = new Simulation(nodes, links);
      s.settle();
      return s;
    };
    const a = make();
    const b = make();
    expect(a.settled).toBe(true);
    expect(a.nodes.map((n) => [n.x, n.y])).toEqual(b.nodes.map((n) => [n.x, n.y]));
    for (let i = 0; i < a.nodes.length; i++)
      for (let j = i + 1; j < a.nodes.length; j++) {
        const p = a.nodes[i];
        const q = a.nodes[j];
        expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(p.r + q.r);
      }
    const box = bounds(a.nodes);
    expect(box.x1 - box.x0).toBeLessThan(2000);
  });

  it("holds a dragged node where it was put", () => {
    const nodes = [0, 1, 2].map(() => ({ x: 0, y: 0, vx: 0, vy: 0, r: 16, fx: null as number | null, fy: null as number | null }));
    const s = new Simulation(nodes, [{ s: 0, t: 1 }, { s: 1, t: 2 }]);
    nodes[1].fx = 500;
    nodes[1].fy = -200;
    s.reheat();
    s.tick(50);
    expect([nodes[1].x, nodes[1].y]).toEqual([500, -200]);
  });
});
