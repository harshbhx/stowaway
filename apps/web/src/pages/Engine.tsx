import { useState } from "react";
import { engine, useEngine } from "../engine/client";
import { QUERIES } from "../engine/graph";
import type { QueryName, QueryResult } from "../engine/types";
import { CypherBlock, EngineStrip, Loader, Note } from "../components/ui";
import { useJson } from "../lib/data";

const EXAMPLES: { name: QueryName; title: string; params: Record<string, unknown>; needs?: number; genome?: boolean; seen?: boolean }[] = [
  { name: "watchlist", title: "Watch list: Spain, insects, as of 2000", params: { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null }, needs: 2000 },
  { name: "reveal", title: "Reveal: which of these arrived 2001 to 2010", params: { place: 80, asOf: 2000, ids: [] }, needs: 2000 },
  { name: "neighbour_rule", title: "Baseline: the neighbour rule", params: { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null } },
  { name: "routes_into", title: "Strongest routes into Spain", params: { place: 80, asOf: 2000, limit: 10 }, needs: 2000 },
  { name: "search_species", title: "Full-text search: Harmonia", params: { text: "Harmonia", limit: 5 } },
  { name: "species_path", title: "A species' journey (Asian tiger mosquito)", params: { id: 0 } },
  { name: "near_border", title: "Within 800 km of Spain, as of 2000", params: { place: 80, asOf: 2000, km: 800, limit: 10 } },
  { name: "spreads_like", title: "Vector search: spreads like the Asian tiger mosquito", params: { id: 0, limit: 6 }, genome: true },
  { name: "where_next", title: "Where next for the Asian tiger mosquito, as of 2000", params: { taxon: 0, asOf: 2000, limit: 10 }, needs: 2000 },
  { name: "seen_in", title: "GBIF evidence: Germany's list today", params: { place: 2, ids: [] }, needs: 2023, seen: true },
  { name: "capsule_info", title: "The capsules", params: {} },
];

export function Engine() {
  const { info } = useEngine();
  const build = useJson<{ sha256: string; builtAt: string; counts: Record<string, number> }>("manifest.json");
  const [results, setResults] = useState<Record<string, QueryResult | string>>({});
  const [text, setText] = useState("MATCH (t:Taxon)-[r:RECORDED_IN]->(p:Region {name: 'India'})\nRETURN t.name AS species, r.year AS year\nORDER BY year DESC\nLIMIT 10");
  const [consoleResult, setConsoleResult] = useState<QueryResult | null>(null);
  const [consoleError, setConsoleError] = useState<string | null>(null);

  if (!info) return <div className="wrap" style={{ paddingTop: 48 }}><Loader /></div>;

  async function run(ex: (typeof EXAMPLES)[number]) {
    try {
      if (ex.needs) await engine.routes(ex.needs);
      if (ex.genome) await engine.genome();
      const params = { ...ex.params };
      if (ex.seen) await engine.seen();
      if ("id" in params || "taxon" in params) {
        const s = await engine.query<{ id: number }>("search_species", { text: "Aedes albopictus", limit: 1 });
        if ("id" in params) params.id = s.rows[0]?.id;
        else params.taxon = s.rows[0]?.id;
      }
      if (ex.name === "seen_in") {
        const de = await engine.query<{ id: number }>("search_place", { text: "Germany", limit: 1 });
        params.place = de.rows[0]?.id;
        const wl = await engine.query<{ id: number }>("watchlist", { place: params.place, asOf: 2023, limit: 12, group: null, fine: null });
        params.ids = wl.rows.map((r) => r.id);
      }
      if (ex.name === "reveal") {
        const wl = await engine.query<{ id: number }>("watchlist", { place: 80, asOf: 2000, limit: 10, group: "insects", fine: null });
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
    <div className="wrap stack gap-48" style={{ paddingTop: 48 }}>
      <section className="stack gap-16">
        <span className="label">Engine</span>
        <h1>Relate, running in this tab</h1>
        <div className="stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <div className="stat"><b>{info.nodes.toLocaleString()}</b><span className="muted">nodes</span></div>
          <div className="stat"><b>{info.relationships.toLocaleString()}</b><span className="muted">relationships</span></div>
          <div className="stat"><b>{(info.loadMs / 1000).toFixed(1)} s</b><span className="muted">{info.fromCache ? "opened from browser storage" : "built from the export"}</span></div>
          <div className="stat"><b style={{ fontSize: 20 }}>{info.storage}</b><span className="muted">where the graph lives</span></div>
        </div>
        <p className="muted">
          Relate {info.version} (WebAssembly). The graph is rebuilt from an export of <span className="mono">data/stowaway.rl</span>, SHA-256 <span className="mono" style={{ fontSize: 13, wordBreak: "break-all" }}>{build?.sha256 ?? info.sha256}</span>, built {new Date(info.builtAt).toUTCString()}. Routes for each capsule load when you first pick its year.
        </p>
        <Note>The same .cypher files run here, in the Python pipeline and in the CLI. A test in CI checks that the browser graph returns exactly the same rows as the .rl file.</Note>
      </section>

      <section className="stack gap-16">
        <h2>The queries</h2>
        <div className="stack gap-24">
          {EXAMPLES.map((ex) => {
            const r = results[ex.title];
            return (
              <div className="panel pad stack gap-12" key={ex.title}>
                <div className="row gap-12 wrap-row" style={{ justifyContent: "space-between" }}>
                  <h3>{ex.title}</h3>
                  <button type="button" className="btn btn-sm" onClick={() => run(ex)}>Run it</button>
                </div>
                <CypherBlock code={QUERIES[ex.name]} label={`queries/${ex.name}.cypher`} />
                {typeof r === "string" && <Note tone="caution">{r}</Note>}
                {r && typeof r !== "string" && (
                  <>
                    <ResultTable r={r} />
                    <EngineStrip result={r} />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="stack gap-16">
        <h2>Console</h2>
        <p className="muted">Ask the graph anything, in Cypher. Read queries only: writes are refused so the graph stays as published. Labels: Taxon, Region, Subregion, Capsule, Meta. Relationships: RECORDED_IN {"{year}"}, ROUTE {"{asOf, group, q}"}, IN.</p>
        <label className="label" htmlFor="console">Cypher</label>
        <textarea id="console" className="input" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        <div><button type="button" className="btn btn-primary" onClick={runConsole}>Run</button></div>
        {consoleError && <Note tone="caution">{consoleError}</Note>}
        {consoleResult && <><ResultTable r={consoleResult} /><EngineStrip result={consoleResult} /></>}
      </section>
    </div>
  );
}

function ResultTable({ r }: { r: QueryResult }) {
  if (!r.rows.length) return <p className="muted">No rows.</p>;
  const cols = r.columns.length ? r.columns : Object.keys(r.rows[0]);
  const show = (v: unknown) => (v == null ? "" : typeof v === "object" ? JSON.stringify(v).slice(0, 120) : typeof v === "number" && !Number.isInteger(v) ? v.toFixed(4) : String(v));
  return (
    <div className="table-box" style={{ maxHeight: 360 }}>
      <table>
        <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>
          {r.rows.slice(0, 50).map((row, i) => (
            <tr key={i}>{cols.map((c) => <td key={c}>{show((row as Record<string, unknown>)[c])}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
