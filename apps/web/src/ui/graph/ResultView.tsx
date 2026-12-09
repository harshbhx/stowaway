// A query's answer as a table, and, when its rows carry nodes, relationships or paths, as a graph too: the
// engine room's result pane, after Neo4j Browser's. Relationships whose ends the rows left out, and elementId()
// strings, are fetched with one more read so the drawing is whole; "Connect the nodes" fetches the relationships
// between the nodes on show (Neo4j Browser's "connect result nodes"), on request because the route graph is dense.
import { useEffect, useId, useMemo, useState } from "react";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { engine } from "../../engine/client";
import type { QueryResult } from "../../engine/types";
import { isReadOnly } from "../../engine/graph";
import { PlanView } from "./PlanView";
import { ResultTable } from "../query";
import { cell, collectGraph, hasGraph, isNode, isRel, MAX_NODES, MAX_RELS, missingNodes, toDraw, type Collected, type WireNode, type WireRel } from "./model";
import { ResultGraph } from "./ResultGraph";
import "./graph.css";

/** The reads that complete a drawing. Each is shown under it, as every query on the site is. */
export const RESOLVE = {
  nodes: "MATCH (n) WHERE id(n) IN $ids RETURN n",
  rels: "MATCH ()-[r]->() WHERE id(r) IN $ids RETURN r",
  connect: `UNWIND $ids AS i
MATCH (a) WHERE id(a) = i
MATCH (a)-[r]->(b) WHERE id(b) IN $ids
RETURN r LIMIT ${MAX_RELS}`,
};

type Extra = { nodes: WireNode[]; rels: WireRel[]; notes: string[] };

export function ResultView({ result, initial }: { result: QueryResult; initial?: "graph" | "table" | "plan" }) {
  const uid = useId().replace(/:/g, "");
  const base = useMemo(() => collectGraph(result.rows), [result]);
  const drawable = hasGraph(base);
  const [tab, setTab] = useState<"graph" | "table" | "plan">(initial ?? (drawable ? "graph" : "table"));
  const [extra, setExtra] = useState<Extra>({ nodes: [], rels: [], notes: [] });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    setTab(initial ?? (hasGraph(base) ? "graph" : "table"));
    setExtra({ nodes: [], rels: [], notes: [] });
    setFailed(null);
  }, [base, initial]);

  // fetch what the drawing needs and the rows left out: relationships named by elementId, then the nodes at their ends
  useEffect(() => {
    const relIds = [...base.refs.rels].slice(0, MAX_RELS);
    if (!relIds.length && !missingNodes(base).length) return;
    let live = true;
    void (async () => {
      const rels: WireRel[] = [];
      const notes: string[] = [];
      if (relIds.length) {
        const r = await engine.cypher(RESOLVE.rels, { ids: relIds });
        for (const row of r.rows) if (isRel(row.r)) rels.push(row.r);
        notes.push(`${plural(rels.length, "relationship")} named by elementId`);
      }
      const want = new Set(missingNodes({ ...base, rels: new Map([...base.rels, ...rels.map((x) => [x.id, x] as const)]) }));
      const ids = [...want].slice(0, MAX_NODES);
      const nodes: WireNode[] = [];
      if (ids.length) {
        const r = await engine.cypher(RESOLVE.nodes, { ids });
        for (const row of r.rows) if (isNode(row.n)) nodes.push(row.n);
        notes.push(`${plural(nodes.length, "node")} the rows ${base.refs.nodes.size ? "named by elementId or " : ""}left out at the ends of relationships`);
      }
      if (live) setExtra({ nodes, rels, notes });
    })().catch((e: Error) => live && setFailed(e.message));
    return () => {
      live = false;
    };
  }, [base]);

  const whole: Pick<Collected, "nodes" | "rels"> = useMemo(() => {
    const nodes = new Map(base.nodes);
    for (const n of extra.nodes) if (!nodes.has(n.id)) nodes.set(n.id, n);
    const rels = new Map(base.rels);
    for (const r of extra.rels) if (!rels.has(r.id)) rels.set(r.id, r);
    return { nodes, rels };
  }, [base, extra]);
  const graph = useMemo(() => toDraw(whole), [whole]);

  async function connect() {
    setBusy(true);
    setFailed(null);
    try {
      const ids = graph.nodes.map((n) => n.id);
      const r = await engine.cypher(RESOLVE.connect, { ids });
      const found = r.rows.map((row) => row.r).filter(isRel).filter((x) => !whole.rels.has(x.id));
      setExtra((e) => ({ ...e, rels: [...e.rels, ...found], notes: [...e.notes, `${plural(found.length, "relationship")} between the nodes on show`] }));
    } catch (e) {
      setFailed((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const table = useMemo(() => ({ ...result, rows: result.rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, cell(v)]))) }), [result]);
  // the plan is Relate's, for a read query: PROFILE runs the statement, so a write is never profiled
  const canPlan = !!result.query?.trim() && isReadOnly(result.query);
  if (!drawable && !canPlan) return <ResultTable result={result} />;

  const trimmed = graph.total.nodes > graph.nodes.length || graph.total.rels > graph.rels.length + graph.dangling;
  return (
    <div className="rv">
      <TabList role="tablist" value={tab} onChange={(v) => setTab(v === "table" ? "table" : v === "plan" ? "plan" : "graph")} size="sm" hasDivider>
        {drawable && <Tab value="graph" label="Graph" panelId={`${uid}-graph`} />}
        <Tab value="table" label="Table" panelId={`${uid}-table`} />
        {canPlan && <Tab value="plan" label="Plan" panelId={`${uid}-plan`} />}
      </TabList>
      {tab === "plan" && canPlan ? (
        <div id={`${uid}-plan`} role="tabpanel" aria-label="Plan">
          <PlanView query={result.query} params={result.params} />
        </div>
      ) : tab === "graph" && drawable ? (
        <div id={`${uid}-graph`} role="tabpanel" aria-label="Graph" className="rv">
          {graph.nodes.length ? (
            <ResultGraph
              graph={graph}
              actions={
                graph.nodes.length > 1 && (
                  <button type="button" className="rg-tool wide" onClick={connect} disabled={busy}>
                    {busy ? "Connecting…" : "Connect the nodes"}
                  </button>
                )
              }
            />
          ) : (
            <p className="rv-note">Fetching the nodes to draw…</p>
          )}
          {(extra.notes.length > 0 || trimmed || failed) && (
            <p className="rv-note">
              {extra.notes.length > 0 && <>Fetched with one more read each: {extra.notes.join("; ")}. </>}
              {trimmed && (
                <>
                  Showing the first {graph.nodes.length.toLocaleString("en")} of {graph.total.nodes.toLocaleString("en")} nodes and {graph.rels.length.toLocaleString("en")} of{" "}
                  {graph.total.rels.toLocaleString("en")} relationships, in the order the rows returned them; the table has every row. Add a <code>LIMIT</code> to draw a smaller part.{" "}
                </>
              )}
              {failed && <>Relate could not fetch the rest: {failed}</>}
            </p>
          )}
        </div>
      ) : (
        <div id={`${uid}-table`} role="tabpanel" aria-label="Table">
          <ResultTable result={table} />
        </div>
      )}
    </div>
  );
}

const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;
