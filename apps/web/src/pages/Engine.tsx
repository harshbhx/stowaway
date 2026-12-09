import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useAnswer, useEngine } from "../engine/client";
import { QUERIES } from "../engine/graph";
import type { QueryName, QueryResult } from "../engine/types";
import { useJson, usePlaces } from "../lib/data";
import { GroupControl, PlacePicker, YearControl } from "../ui/controls";
import { LiveGraph } from "../ui/LiveGraph";
import { SchemaView } from "../ui/SchemaView";
import { Play } from "../ui/icons";
import { A, Hash, Loader, Note, PageHead, SectionHead } from "../ui/kit";
import { Stats } from "../ui/Stats";
import { Cypher, QueryStrip, ResultTable } from "../ui/query";

const EXAMPLES: { name: QueryName; title: string; params: Record<string, unknown>; needs?: number; genome?: boolean; seen?: boolean }[] = [
  { name: "watchlist", title: "Watch list: Spain, insects, as of 2000", params: { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null }, needs: 2000 },
  { name: "reveal", title: "Reveal: which of these arrived 2001 to 2010", params: { place: 80, asOf: 2000, ids: [] }, needs: 2000 },
  { name: "neighbour_rule", title: "Baseline: the neighbour rule", params: { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null } },
  { name: "where_next", title: "Where next for the Asian tiger mosquito, as of 2000", params: { taxon: 0, asOf: 2000, limit: 10 }, needs: 2000 },
  { name: "route_chains", title: "Variable-length paths: how the routes connect the Asian tiger mosquito to the United Kingdom, as of 2000", params: { taxon: 0, place: 91, asOf: 2000, sources: 40, limit: 8 }, needs: 2000 },
  { name: "routes_into", title: "Strongest routes into Spain", params: { place: 80, asOf: 2000, limit: 10 }, needs: 2000 },
  { name: "search_species", title: "Full-text search by common name: tiger mosquito", params: { text: "tiger mosquito", limit: 5 } },
  { name: "species_path", title: "A species' journey (Asian tiger mosquito)", params: { id: 0 } },
  { name: "near_border", title: "Within 800 km of Spain, as of 2000", params: { place: 80, asOf: 2000, km: 800, limit: 10 } },
  { name: "spreads_like", title: "Vector search: spreads like the Asian tiger mosquito", params: { id: 0, limit: 6 }, genome: true },
  { name: "seen_in", title: "GBIF evidence: Germany's list today", params: { place: 0, ids: [] }, needs: 2023, seen: true },
  { name: "capsule_info", title: "The capsules", params: {} },
];

export function Engine() {
  const { info } = useEngine();
  // counted here, when this page asks: counting walks the whole graph
  const size = useAnswer(info ? "size" : null, () => engine.stats()).data;
  const build = useJson<{ sha256: string; builtAt: string; counts: Record<string, number> }>("manifest.json");
  const [results, setResults] = useState<Record<string, QueryResult | string>>({});
  // "Run it in the engine room" from an agent's lookup (ui/agent/engineLink.ts): its Cypher with the parameters written
  // in, and the routes or GBIF records it needs loaded first; it runs once the graph is open
  const [sp] = useSearchParams();
  const given = useRef({ cypher: sp.get("cypher"), routes: Number(sp.get("routes")) || null, seen: Number(sp.get("seen")) || null, ran: false });
  const [text, setText] = useState(given.current.cypher ?? "MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region {name: 'India'})\nRETURN t.name AS species, t.common AS commonName, r.year AS year\nORDER BY year DESC\nLIMIT 10");
  const [consoleResult, setConsoleResult] = useState<QueryResult | null>(null);
  const [consoleError, setConsoleError] = useState<string | null>(null);
  const places = usePlaces();
  const [gPlace, setGPlace] = useState(80);
  const [gYear, setGYear] = useState(2000);
  const [gGroup, setGGroup] = useState<string | null>("insects");
  const [gResult, setGResult] = useState<QueryResult | null>(null);

  useEffect(() => {
    const g = given.current;
    if (!info || !g.cypher || g.ran) return;
    g.ran = true;
    void (async () => {
      if (g.routes) await engine.routes(g.routes).catch(() => undefined);
      if (g.seen) await engine.seen(g.seen).catch(() => undefined);
      await runConsole();
      document.getElementById("console")?.scrollIntoView({ block: "start" });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info]);

  if (!info) return <><PageHead title="The engine room">Relate 1.5.0 as WebAssembly, in a worker in this tab.</PageHead><div className="wrap"><Loader /></div></>;

  async function run(ex: (typeof EXAMPLES)[number]) {
    try {
      if (ex.needs) await engine.routes(ex.needs);
      if (ex.genome) await engine.genome();
      if (ex.seen) await engine.seen();
      const params = { ...ex.params };
      if ("id" in params || "taxon" in params) {
        const s = await engine.query<{ id: number }>("search_species", { text: "Aedes albopictus", limit: 1 });
        if ("id" in params) params.id = s.rows[0]?.id;
        else params.taxon = s.rows[0]?.id;
      }
      if (ex.name === "reveal") {
        const wl = await engine.query<{ id: number }>("watchlist", { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null });
        params.ids = wl.rows.map((r) => r.id);
      }
      if (ex.name === "seen_in") {
        const de = await engine.query<{ id: number }>("search_place", { text: "Germany", limit: 1 });
        params.place = de.rows[0]?.id;
        const wl = await engine.query<{ id: number }>("watchlist", { place: params.place, asOf: 2023, limit: 12, group: null, fine: null });
        params.ids = wl.rows.map((r) => r.id);
      }
      const r = await engine.query(ex.name, params);
      setResults((s) => ({ ...s, [ex.title]: r as QueryResult }));
    } catch (e) {
      setResults((s) => ({ ...s, [ex.title]: (e as Error).message }));
    }
  }

  async function runConsole() {
    setConsoleError(null);
    try {
      setConsoleResult((await engine.cypher(text)) as QueryResult);
    } catch (e) {
      setConsoleResult(null);
      setConsoleError((e as Error).message);
    }
  }

  return (
    <>
      <PageHead title="The engine room">
        Relate {info.version} as WebAssembly, in a worker in this tab. The graph is rebuilt from an export of data/stowaway.rl and kept in browser storage. Routes for each capsule load when you first pick its year.
      </PageHead>
      <div className="wrap page">
        <section aria-label="The graph in this tab" style={{ display: "grid", gap: 16 }}>
          <Stats
            items={[
              { to: size?.nodes ?? 0, label: "nodes in the graph now" },
              { to: size?.relationships ?? 0, label: "relationships in the graph now" },
              { to: info.loadMs / 1000, decimals: 1, suffix: " s", label: info.fromCache ? "to open from browser storage" : "to build from the export" },
              { value: info.storage === "memory" ? "memory" : "OPFS", label: info.storage === "memory" ? "this tab only: storage was unavailable" : "browser storage, kept between visits" },
            ]}
          />
          <Hash title={`SHA-256 of data/stowaway.rl, built ${new Date(info.builtAt).toUTCString()}`} value={build?.sha256 ?? info.sha256} />
          <Note title="One set of queries everywhere">The same .cypher files run here, in the Python pipeline and in the CLI. A test checks that the browser graph returns exactly the same rows as the .rl file.</Note>
        </section>

        <section aria-labelledby="graph" style={{ display: "grid", gap: 16 }}>
          <SectionHead id="graph" title="The graph">
            What is in the graph in this tab, counted by Relate, and the part of it one watch list stands on. Pick any country, year and group: the picture is drawn from the rows the watch-list query returns.
          </SectionHead>
          <Card><div><SchemaView /></div></Card>
          <Grid columns={{ minWidth: 260, max: 3 }} gap={4} align="end">
            <PlacePicker places={places ?? []} value={gPlace} onChange={setGPlace} />
            <YearControl value={gYear} onChange={setGYear} years={[1980, 1990, 2000, 2010]} />
            <GroupControl value={gGroup} onChange={setGGroup} />
          </Grid>
          <Card>
            <LiveGraph place={gPlace} placeName={places?.find((p) => p.id === gPlace)?.name ?? "here"} year={gYear} group={gGroup} onResult={setGResult} />
          </Card>
          <QueryStrip result={gResult} />
        </section>

        <section aria-labelledby="queries" style={{ display: "grid", gap: 16 }}>
          <SectionHead id="queries" title="The queries">Each one is a file in queries/. Run it and Relate answers from the graph in this tab. The pill in the top bar shows every query as it finishes.</SectionHead>
          {EXAMPLES.map((ex) => {
            const r = results[ex.title];
            return (
              <Card key={ex.title}><VStack gap={3}>
                <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                  <Heading level={3}>{ex.title}</Heading>
                  <Button size="sm" label="Run it" icon={<Icon icon={Play} />} clickAction={() => run(ex)} />
                </HStack>
                <Cypher code={QUERIES[ex.name]} title={`queries/${ex.name}.cypher`} />
                {typeof r === "string" && <Note tone="caution" title="The query failed">{r}</Note>}
                {r && typeof r !== "string" && (
                  <>
                    <ResultTable result={r} />
                    <QueryStrip result={r} />
                  </>
                )}
              </VStack></Card>
            );
          })}
        </section>

        <section aria-labelledby="console" style={{ display: "grid", gap: 12 }}>
          <SectionHead id="console" title="Console">
            Ask the graph anything, in Cypher. Read queries only: writes are refused so the graph stays as published. Labels: Taxon, Region, Subregion, Capsule, Meta. Relationships: RECORDED_IN {"{year}"}, ROUTE {"{asOf, group, q}"}, IN. The <A href="/trail">agent's trail</A> is kept beside them: Session, ToolCall and Answer, with HAS_CALL, TOUCHED, ANSWERED and BASED_ON.
          </SectionHead>
          <div className="console-field">
            <TextArea label="Cypher query" isLabelHidden rows={6} hasSpellCheck={false} value={text} onChange={(v) => setText(v)} />
          </div>
          <div><Button variant="primary" label="Run" icon={<Icon icon={Play} />} clickAction={runConsole} /></div>
          {consoleError && <Note tone="caution" title="Relate refused or failed">{consoleError}</Note>}
          {consoleResult && <><ResultTable result={consoleResult} /><QueryStrip result={consoleResult} /></>}
        </section>
      </div>
    </>
  );
}
