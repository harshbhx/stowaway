import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import { QUERIES } from "../engine/graph";
import type { QueryName, QueryResult } from "../engine/types";
import { useJson } from "../lib/data";
import { Play } from "../ui/icons";
import { Loader, Note, PageHeader, SectionHeader, Stat } from "../ui/kit";
import { Cypher, QueryStrip, ResultTable } from "../ui/query";

const EXAMPLES: { name: QueryName; title: string; params: Record<string, unknown>; needs?: number; genome?: boolean; seen?: boolean }[] = [
  { name: "watchlist", title: "Watch list: Spain, insects, as of 2000", params: { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null }, needs: 2000 },
  { name: "reveal", title: "Reveal: which of these arrived 2001 to 2010", params: { place: 80, asOf: 2000, ids: [] }, needs: 2000 },
  { name: "neighbour_rule", title: "Baseline: the neighbour rule", params: { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null } },
  { name: "where_next", title: "Where next for the Asian tiger mosquito, as of 2000", params: { taxon: 0, asOf: 2000, limit: 10 }, needs: 2000 },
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
  const build = useJson<{ sha256: string; builtAt: string; counts: Record<string, number> }>("manifest.json");
  const [results, setResults] = useState<Record<string, QueryResult | string>>({});
  const [text, setText] = useState("MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region {name: 'India'})\nRETURN t.name AS species, t.common AS commonName, r.year AS year\nORDER BY year DESC\nLIMIT 10");
  const [consoleResult, setConsoleResult] = useState<QueryResult | null>(null);
  const [consoleError, setConsoleError] = useState<string | null>(null);

  if (!info) return <div className="wrap" style={{ paddingBlock: 48 }}><Loader /></div>;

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
    <div className="wrap page">
      <VStack gap={5}>
        <PageHeader eyebrow="Engine" title="Relate, running in this tab">
          Relate {info.version} as WebAssembly, in a worker. The graph is rebuilt from an export of data/stowaway.rl and kept in browser storage. Routes for each capsule load when you first pick its year.
        </PageHeader>
        <div className="cols-4">
          <Stat value={info.nodes.toLocaleString()} label="nodes" />
          <Stat value={info.relationships.toLocaleString()} label="relationships" />
          <Stat value={`${(info.loadMs / 1000).toFixed(1)} s`} label={info.fromCache ? "to open from browser storage" : "to build from the export"} />
          <Stat value={info.storage === "memory" ? "memory" : "OPFS"} label={info.storage === "memory" ? "this tab only: storage was unavailable" : "browser storage, kept between visits"} />
        </div>
        <Text type="code" size="xsm" color="secondary" wordBreak="break-all">data/stowaway.rl SHA-256 {build?.sha256 ?? info.sha256} · built {new Date(info.builtAt).toUTCString()}</Text>
        <Note title="One set of queries everywhere">The same .cypher files run here, in the Python pipeline and in the CLI. A test checks that the browser graph returns exactly the same rows as the .rl file.</Note>
      </VStack>

      <section aria-labelledby="queries">
        <VStack gap={4}>
          <SectionHeader id="queries" title="The queries">Each one is a file in queries/. Run it and Relate answers from the graph in this tab.</SectionHeader>
          {EXAMPLES.map((ex) => {
            const r = results[ex.title];
            return (
              <Card key={ex.title}>
                <VStack gap={3}>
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
                </VStack>
              </Card>
            );
          })}
        </VStack>
      </section>

      <section aria-labelledby="console">
        <VStack gap={3}>
          <SectionHeader id="console" title="Console">
            Ask the graph anything, in Cypher. Read queries only: writes are refused so the graph stays as published. Labels: Taxon, Region, Subregion, Capsule, Meta. Relationships: RECORDED_IN {"{year}"}, ROUTE {"{asOf, group, q}"}, IN.
          </SectionHeader>
          <label className="visually-hidden" htmlFor="console-input">Cypher query</label>
          <textarea id="console-input" className="console" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
          <div><Button variant="primary" label="Run" icon={<Icon icon={Play} />} clickAction={runConsole} /></div>
          {consoleError && <Note tone="caution" title="Relate refused or failed">{consoleError}</Note>}
          {consoleResult && <><ResultTable result={consoleResult} /><QueryStrip result={consoleResult} /></>}
        </VStack>
      </section>
    </div>
  );
}
