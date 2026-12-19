// The engine room: the graph behind every page, open to read. What is in it (counted by Relate in this tab), the
// part one watch list stands on, the site's own queries to run, and a console for your own Cypher. "Run it yourself"
// on any page's query strip lands in the console with that query and its parameters written in (ui/runLink.ts).
import { Fragment, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useAnswer, useEngine } from "../engine/client";
import { QUERIES } from "../engine/graph";
import type { QueryName, QueryResult } from "../engine/types";
import { useJson, usePlaces } from "../lib/data";
import { NEAR_KM } from "../lib/near";
import { GroupControl, PlacePicker, YearControl } from "../ui/controls";
import { LiveGraph } from "../ui/LiveGraph";
import { SchemaView } from "../ui/SchemaView";
import { Bolt, Chat, FileIcon, Layers, Play } from "../ui/icons";
import { A, Hash, NextSteps, Note, PageHead, SectionHead } from "../ui/kit";
import { REPO } from "../ui/Shell";
import { Stats } from "../ui/Stats";
import { Cypher, QueryStrip } from "../ui/query";
import { GraphQueries } from "../ui/graph/GraphQueries";
import { ResultView } from "../ui/graph/ResultView";

/** After this long, the console says the query is still running and how to start again. */
const SLOW_MS = 15_000;

const EXAMPLES: { name: QueryName; title: string; params: Record<string, unknown>; needs?: number; genome?: boolean; seen?: boolean }[] = [
  { name: "watchlist", title: "Watch list: Spain, insects, as of 2000", params: { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null }, needs: 2000 },
  { name: "reveal", title: "Reveal: which of these arrived 2001 to 2010", params: { place: 80, asOf: 2000, ids: [] }, needs: 2000 },
  { name: "neighbour_rule", title: "Baseline: the neighbour rule", params: { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null } },
  { name: "where_next", title: "Where next for the Asian tiger mosquito, as of 2000", params: { taxon: 0, asOf: 2000, limit: 10 }, needs: 2000 },
  { name: "route_chains", title: "Variable-length paths: how the routes connect the Asian tiger mosquito to the United Kingdom, as of 2000", params: { taxon: 0, place: 91, asOf: 2000, sources: 40, limit: 8 }, needs: 2000 },
  { name: "routes_into", title: "Strongest routes into Spain", params: { place: 80, asOf: 2000, limit: 10 }, needs: 2000 },
  { name: "search_species", title: "Full-text search by common name: tiger mosquito", params: { text: "tiger mosquito", limit: 5 } },
  { name: "species_path", title: "A species' journey (Asian tiger mosquito)", params: { id: 0 } },
  { name: "near_border", title: `Within ${NEAR_KM} km of Spain, as of 2000`, params: { place: 80, asOf: 2000, km: NEAR_KM, limit: 10 } },
  { name: "spreads_like", title: "Vector search: spreads like the Asian tiger mosquito", params: { id: 0, limit: 6 }, genome: true },
  { name: "seen_in", title: "GBIF evidence: Germany's list today", params: { place: 0, ids: [] }, needs: 2023, seen: true },
  { name: "capsule_info", title: "The capsules", params: {} },
];

const DEFAULT_CYPHER = "MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region {name: 'India'})\nRETURN t.name AS species, t.common AS commonName, r.year AS year\nORDER BY year DESC\nLIMIT 10";

// What a query does: the first sentence of its file's opening comment, less the short label the title already gives
// ("Watch list: foreign species not yet recorded in $place ..." reads "Foreign species not yet recorded in $place ...").
const firstLine = (cypher: string) => {
  const head: string[] = [];
  for (const l of cypher.split("\n")) {
    if (!l.trim().startsWith("//")) break;
    head.push(l.trim().replace(/^\/\/\s*/, ""));
  }
  const text = head.join(" ");
  const end = text.search(/\.(\s|$)/);
  const s = (end > 0 ? text.slice(0, end + 1) : text).replace(/^[^:$]{1,40}:\s+/, "");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const lines = (cypher: string) => cypher.trim().split("\n").length;

const toConsole = () => {
  const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById("console")?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
};

export function Engine() {
  const { info, stage, error } = useEngine();
  // counted here, when this page asks: counting walks the whole graph
  const size = useAnswer(info ? "size" : null, () => engine.stats()).data;
  const build = useJson<{ sha256: string; builtAt: string; counts: Record<string, number> }>("manifest.json");
  const [results, setResults] = useState<Record<string, QueryResult | string>>({});
  // "Run it yourself" from a page's query strip, or "Run it in the engine room" from an agent's lookup: its Cypher with
  // the parameters written in, and the routes, GBIF records or genome it needs loaded first. It runs once the graph is
  // open, and again whenever the address asks for another query (a strip on this page links here too).
  const [sp] = useSearchParams();
  const asked = sp.get("cypher");
  const from = /^[a-z_/]+$/.test(sp.get("from") ?? "") ? sp.get("from") : null;
  const [text, setText] = useState(asked ?? DEFAULT_CYPHER);
  const [filled, setFilled] = useState<string | null>(asked ? from ?? "" : null);
  const ran = useRef<string | null>(null);
  // "Plan" on a query strip lands in the console with the Plan view open (?view=plan)
  const [planFirst, setPlanFirst] = useState(false);
  const [consoleResult, setConsoleResult] = useState<QueryResult | null>(null);
  const [consoleError, setConsoleError] = useState<string | null>(null);
  // Relate's browser build can't stop a statement once it runs (relatedb/relate#1393): after a while, say so and offer a way out
  const [consoleSlow, setConsoleSlow] = useState(false);
  const places = usePlaces();
  const [gPlace, setGPlace] = useState(80);
  const [gYear, setGYear] = useState(2000);
  const [gGroup, setGGroup] = useState<string | null>("insects");
  const [gResult, setGResult] = useState<QueryResult | null>(null);
  // Run pressed before the graph is open: kept here and run once, the moment it is (a ref, so a second pass of the
  // effect finds it empty). The state beside it only drives the "waiting" look of the buttons.
  const queue = useRef<{ console: boolean; examples: (typeof EXAMPLES)[number][] }>({ console: false, examples: [] });
  const [waitingConsole, setWaitingConsole] = useState(false);
  const [waitingExamples, setWaitingExamples] = useState<string[]>([]);
  const textNow = useRef(text);
  textNow.current = text;
  const deepPending = !!asked && ran.current !== sp.toString();
  const opening = `Opening the graph${stage.pct >= 0.01 ? `… ${Math.round(stage.pct * 100)}%` : "…"}`;

  useEffect(() => {
    if (!info && !error) return;
    const q = queue.current;
    queue.current = { console: false, examples: [] };
    setWaitingConsole(false);
    setWaitingExamples([]);
    if (!info) return;
    // what is in the box now, not what was there when Run was pressed
    if (q.console) void runConsole(textNow.current);
    for (const ex of q.examples) void run(ex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, error]);

  useEffect(() => {
    const key = sp.toString();
    if (!info || !asked || ran.current === key) return;
    ran.current = key;
    const routes = Number(sp.get("routes")) || null;
    const seen = Number(sp.get("seen")) || null;
    const genome = sp.get("genome") === "1";
    setText(asked);
    setFilled(from ?? "");
    setPlanFirst(sp.get("view") === "plan");
    void (async () => {
      if (routes) await engine.routes(routes).catch(() => undefined);
      if (seen) await engine.seen(seen).catch(() => undefined);
      if (genome) await engine.genome().catch(() => undefined);
      await runConsole(asked);
      toConsole();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, sp]);

  const kind = { icon: Bolt, label: "Check it" };
  const lede = "The graph behind every page, open to read: what is in it, the queries the site runs, and a console for your own Cypher.";
  function queueExample(ex: (typeof EXAMPLES)[number]) {
    if (info) return void run(ex);
    if (queue.current.examples.includes(ex)) return;
    queue.current.examples.push(ex);
    setWaitingExamples((w) => [...w, ex.title]);
  }

  function queueConsole() {
    setPlanFirst(false);
    if (info) return void runConsole();
    queue.current.console = true;
    setWaitingConsole(true);
  }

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

  async function runConsole(query = text) {
    setConsoleError(null);
    setConsoleSlow(false);
    const slow = window.setTimeout(() => setConsoleSlow(true), SLOW_MS);
    try {
      setConsoleResult((await engine.cypher(query)) as QueryResult);
    } catch (e) {
      setConsoleResult(null);
      setConsoleError((e as Error).message);
    } finally {
      window.clearTimeout(slow);
      setConsoleSlow(false);
    }
  }

  return (
    <>
      <PageHead
        kind={kind}
        title="The engine room"
        end={
          <>
            <Button label="Open the console" icon={<Icon icon={Play} size="sm" />} onClick={toConsole} />
            <Button variant="ghost" label="The queries on GitHub" href={`${REPO}/tree/main/queries`} />
          </>
        }
        context={[
          { icon: Bolt, label: `Relate ${info ? `${info.version} ` : ""}as WebAssembly, in a worker in this tab` },
          { icon: FileIcon, label: "Rebuilt from an export of data/stowaway.rl, kept in browser storage" },
          { icon: Layers, label: "Routes for each capsule load when you first pick its year" },
        ]}
      >
        {lede}
      </PageHead>
      {/* data-graph says when the graph is open, for the browser tests: the page itself draws at once */}
      <div className="wrap page" data-graph={info ? "ready" : "opening"}>
        <section aria-label="The graph in this tab" style={{ display: "grid", gap: 16 }}>
          <Stats
            items={[
              info ? { to: size?.nodes ?? 0, label: "nodes in the graph now" } : { value: "…", label: "nodes in the graph now" },
              info ? { to: size?.relationships ?? 0, label: "relationships in the graph now" } : { value: "…", label: "relationships in the graph now" },
              info
                ? { to: info.loadMs / 1000, decimals: 1, suffix: " s", label: info.fromCache ? "to open from browser storage" : "to build from the export" }
                : { value: "…", label: "to open the graph" },
              info
                ? { value: info.storage === "memory" ? "memory" : "OPFS", label: info.storage === "memory" ? "this tab only: storage was unavailable" : "browser storage, kept between visits" }
                : { value: "…", label: "where the graph is kept" },
            ]}
          />
          <p className="small" style={{ margin: 0, color: "var(--t2)" }}>
            These counts are what this tab has loaded: the places and species, and one capsule's routes and GBIF evidence on demand, so they are a subset. The full store's counts are in <A href={`${REPO}/blob/main/JUDGE.md`}>JUDGE.md</A> and in <code>stowaway verify</code>.
          </p>
          {info ? (
            <Hash title={`SHA-256 of data/stowaway.rl, built ${new Date(info.builtAt).toUTCString()}`} value={build?.sha256 ?? info.sha256} />
          ) : (
            <div role="status" aria-live="polite">
              {error ? (
                <Note tone="caution" title="The graph did not open">{error}. Reload the page to try again. The queries below can still be read.</Note>
              ) : (
                <Note title={opening}>The numbers fill in when the graph is open. The queries and the console below work now: a query you run waits for it.</Note>
              )}
            </div>
          )}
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

        <GraphQueries />

        <section aria-labelledby="queries" style={{ display: "grid", gap: 16 }}>
          <SectionHead id="queries" title="The queries">Each one is a file in queries/. Run it and Relate answers from the graph in this tab. The pill in the top bar shows every query as it finishes.</SectionHead>
          {/* one card, one row per query: an index to scan, each with its Cypher a click away */}
          <Card padding={0}>
            <div className="query-index">
              {EXAMPLES.map((ex, i) => {
                const r = results[ex.title];
                const code = QUERIES[ex.name];
                return (
                  <Fragment key={ex.title}>
                    {i > 0 && <Divider />}
                    <VStack gap={3} padding={4}>
                      <HStack gap={3} vAlign="start" wrap="wrap">
                        <StackItem size="fill">
                          <VStack gap={1}>
                            <Heading level={3}>{ex.title}</Heading>
                            <Text type="supporting" color="secondary">{firstLine(code)}</Text>
                          </VStack>
                        </StackItem>
                        <Button
                          size="sm"
                          label={waitingExamples.includes(ex.title) ? "Waiting for the graph…" : "Run it"}
                          icon={<Icon icon={Play} />}
                          isDisabled={waitingExamples.includes(ex.title)}
                          clickAction={() => queueExample(ex)}
                        />
                      </HStack>
                      <Collapsible defaultIsOpen={false} chevronPosition="start" trigger={<Text type="code" size="sm" color="secondary">queries/{ex.name}.cypher, {lines(code)} lines</Text>}>
                        <div className="query-code"><Cypher code={code} title={`queries/${ex.name}.cypher`} /></div>
                      </Collapsible>
                      {typeof r === "string" && <Note tone="caution" title="The query failed">{r}</Note>}
                      {r && typeof r !== "string" && (
                        <>
                          <ResultView result={r} />
                          <QueryStrip result={r} />
                        </>
                      )}
                    </VStack>
                  </Fragment>
                );
              })}
            </div>
          </Card>
        </section>

        <section aria-labelledby="console" style={{ display: "grid", gap: 12 }}>
          <SectionHead id="console" title="Console">
            Ask the graph anything, in Cypher. Read queries only: writes are refused so the graph stays as published. Labels: Taxon, Region, Subregion, Capsule, Meta. Relationships: RECORDED_IN {"{year}"}, ROUTE {"{asOf, group, q}"}, IN. The <A href="/trail">agent's trail</A> is kept beside them: Session, ToolCall and Answer, with HAS_CALL, TOUCHED, ANSWERED and BASED_ON.
          </SectionHead>
          {filled != null && (
            <Note title={filled ? `Filled in from queries/${filled}.cypher` : "Filled in from a link"}>
              The query a page ran, with its parameters written in as values. Change anything and press Run: it runs again here, in this tab.
            </Note>
          )}
          <div className="console-field">
            <TextArea label="Cypher query" isLabelHidden rows={6} hasSpellCheck={false} value={text} onChange={(v) => setText(v)} />
          </div>
          <div>
            <Button
              variant="primary"
              label={waitingConsole || (!info && deepPending) ? "Waiting for the graph…" : "Run"}
              icon={<Icon icon={Play} />}
              isDisabled={waitingConsole || (!info && deepPending)}
              clickAction={queueConsole}
            />
          </div>
          <div role="status" aria-live="polite" style={{ minHeight: 24 }}>
            {!info && !error && (waitingConsole || deepPending) && (
              <Text type="supporting" color="secondary">{opening}. Your query runs by itself as soon as the graph is open.</Text>
            )}
          </div>
          {consoleSlow && (
            <Note tone="caution" title={`Still running after ${SLOW_MS / 1000} seconds`}>
              Relate's browser build can't stop a query once it has started (<A href="https://github.com/relatedb/relate/issues/1393">relatedb/relate#1393</A>), so this one keeps the graph busy and other pages wait for it. A query that walks every path without a limit can take minutes here. To start again, reload the page: the graph {info?.storage === "memory" ? "is rebuilt from the export" : "reopens from this browser's storage in a few seconds"}.{" "}
              <Button size="sm" label="Reload the page" onClick={() => window.location.reload()} />
            </Note>
          )}
          {consoleError && <Note tone="caution" title="Relate refused or failed">{consoleError}</Note>}
          {consoleResult && <><ResultView result={consoleResult} initial={planFirst ? "plan" : undefined} /><QueryStrip result={consoleResult} runnable={false} /></>}
        </section>

        <NextSteps
          title="Ask it in plain words"
          actions={
            <>
              <Button variant="primary" size="lg" label="Ask the agent" icon={<Icon icon={Chat} size="sm" />} href="/ask" />
              <Button size="lg" label="Read the scorecard" href="/scorecard" />
            </>
          }
        >
          The agent runs these same queries for you and shows each one with its Cypher. The scorecard grades what they produce.
        </NextSteps>
      </div>
    </>
  );
}
