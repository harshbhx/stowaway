// "Draw the graph": ready-made queries for the engine room that answer with nodes, relationships and paths, drawn
// the way Neo4j Browser draws them. Each is a file in queries/ and runs on the graph in this tab, through the same
// read-only path as the console. The schema comes from Relate itself (db.schema.visualization(), SHOW INDEXES,
// SHOW CONSTRAINTS), so it is the graph's own account of its shape, not a drawing made by hand.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import schema from "@queries/graph/schema.cypher?raw";
import routesInto from "@queries/graph/routes_into.cypher?raw";
import chains from "@queries/graph/chains.cypher?raw";
import answer from "@queries/graph/answer.cypher?raw";
import indexes from "@queries/indexes.cypher?raw";
import constraints from "@queries/constraints.cypher?raw";
import { engine, useEngine } from "../../engine/client";
import type { Params, QueryResult } from "../../engine/types";
import { A, Note, SectionHead } from "../kit";
import { Cypher, QueryStrip, ResultTable } from "../query";
import { ResultView } from "./ResultView";

const SPAIN = 80;

/** The Asian tiger mosquito's id, found the way a visitor would: by name, with the full-text index. */
async function mosquito(): Promise<number> {
  const s = await engine.query<{ id: number }>("search_species", { text: "Aedes albopictus", limit: 1 });
  return s.rows[0].id;
}

interface Ready {
  key: string;
  title: string;
  /** the file under queries/, without .cypher */
  file: string;
  query: string;
  what: ReactNode;
  params?: () => Promise<Params>;
  /** the capsule whose routes it reads */
  routes?: number;
  /** tables shown under the drawing, each a query file of its own */
  also?: { file: string; query: string; title: string }[];
  /** what to say when it returns nothing */
  empty?: ReactNode;
}

export const READY: Ready[] = [
  {
    key: "schema",
    title: "The graph's schema",
    file: "graph/schema",
    query: schema,
    what: <>Relate's own account of the graph in this tab: <code>CALL db.schema.visualization()</code> draws one node per label and one relationship per type, the procedure Neo4j Browser's <code>:schema</code> runs. Pick a label to see the indexes and constraints on it; below, <code>SHOW INDEXES</code> and <code>SHOW CONSTRAINTS</code> list them all.</>,
    also: [
      { file: "indexes", query: indexes, title: "Indexes Relate keeps on this graph" },
      { file: "constraints", query: constraints, title: "Constraints it enforces" },
    ],
  },
  {
    key: "routes",
    title: "The routes into Spain",
    file: "graph/routes_into",
    query: routesInto,
    what: <>The 20 strongest insect routes into Spain learned from the 1990s, as paths <code>(:Region)-[:ROUTE]-&gt;(:Region)</code>, with each place they come from in its world region. Pick a route to read its strength <code>q</code>, and the species counts it was learned from.</>,
    params: async () => ({ place: SPAIN, asOf: 2000, group: "insects", limit: 20 }),
    routes: 2000,
  },
  {
    key: "chains",
    title: "How the Asian tiger mosquito could reach Spain",
    file: "graph/chains",
    query: chains,
    what: <>Variable-length paths: from the places the mosquito was recorded in by 2000, chains of one or two insect routes that end in Spain, the 15 strongest by the product of their strengths. Spain recorded it in 2004. A picture of how the routes connect, not a forecast.</>,
    params: async () => ({ taxon: await mosquito(), place: SPAIN, asOf: 2000, limit: 15 }),
    routes: 2000,
  },
  {
    key: "answer",
    title: "Where an answer came from",
    file: "graph/answer",
    query: answer,
    what: <>The agent's latest answer in this browser, the lookups it was based on and the places and species each one touched: the tool-call provenance kept in the graph beside the records.</>,
    empty: <>Nothing kept yet. <A href="/ask">Ask the agent a question</A>, then run this again: its lookups are kept in the graph as it answers.</>,
  },
];

type Shown = { key: string; result?: QueryResult; also?: QueryResult[]; error?: string; busy: boolean };

export function GraphQueries() {
  const { info } = useEngine();
  const [shown, setShown] = useState<Shown | null>(null);
  const asked = useRef(0);

  async function run(r: Ready) {
    const ask = ++asked.current;
    setShown({ key: r.key, busy: true });
    try {
      if (r.routes) await engine.routes(r.routes);
      const params = (await r.params?.()) ?? {};
      const result = { ...(await engine.cypher(r.query, params)), name: r.file };
      const also = r.also ? await Promise.all(r.also.map(async (a) => ({ ...(await engine.cypher(a.query)), name: a.file }))) : undefined;
      if (ask === asked.current) setShown({ key: r.key, result, also, busy: false });
    } catch (e) {
      if (ask === asked.current) setShown({ key: r.key, error: (e as Error).message, busy: false });
    }
  }

  // the schema is drawn as soon as the graph is open: one procedure call, a few milliseconds
  useEffect(() => {
    if (info && !shown) void run(READY[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info]);

  const ready = READY.find((r) => r.key === shown?.key);
  return (
    <section aria-labelledby="draw" style={{ display: "grid", gap: 16 }}>
      <SectionHead id="draw" title="Draw the graph">
        Queries that answer with nodes, relationships and paths, drawn as Neo4j Browser draws them: drag a node, zoom, pick anything to read its properties. Each is a file in queries/ and runs on the graph in this tab. Any console query that returns nodes, relationships or paths gets the same Graph tab.
      </SectionHead>
      <div className="gq">
        <div className="gq-picks" role="group" aria-label="Ready-made graph queries">
          {READY.map((r) => (
            <button key={r.key} type="button" className="gq-pick" aria-pressed={shown?.key === r.key} onClick={() => void run(r)} disabled={!info}>
              <b>{r.title}</b>
              <span>queries/{r.file}.cypher</span>
            </button>
          ))}
        </div>
        {ready && shown && (
          <Card>
            <VStack gap={3}>
              <Heading level={3}>{ready.title}</Heading>
              <Text color="secondary">{ready.what}</Text>
              {shown.busy && <Text color="secondary" role="status">Asking Relate…</Text>}
              {shown.error && <Note tone="caution" title="The query failed">{shown.error}</Note>}
              {shown.result && (shown.result.rows.length ? <ResultView result={shown.result} initial="graph" /> : <Note title="No rows">{ready.empty ?? "Relate found nothing to draw."}</Note>)}
              {shown.result && <QueryStrip result={shown.result} />}
              {!shown.result && !shown.busy && <Cypher code={ready.query} title={`queries/${ready.file}.cypher`} />}
              {shown.also?.map((t, i) => (
                <VStack key={t.name} gap={2}>
                  <Heading level={4}>{ready.also![i].title}</Heading>
                  <ResultTable result={t} max={40} />
                  <QueryStrip result={t} />
                </VStack>
              ))}
            </VStack>
          </Card>
        )}
      </div>
    </section>
  );
}
