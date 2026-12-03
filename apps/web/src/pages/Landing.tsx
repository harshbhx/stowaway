import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { engine, useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import { useScorecard, type Scorecard } from "../lib/data";
import { A, Chip, Stamp, Tally, Verdict } from "../ui/kit";
import { Globe } from "../ui/Globe";
import { Story } from "../ui/Story";
import { LiveGraph } from "../ui/LiveGraph";
import { BoardCols, GROUP_NAME } from "../ui/WatchCard";
import { QuickBoard, useQuick } from "../ui/QuickBoard";

const SPAIN = 80;

/** The live board under the hero: Spain's insects as forecast with records up to 2000, then what really arrived. */
function HeroBoard() {
  const { info, stage } = useEngine();
  const [rows, setRows] = useState<WatchRow[] | null>(null);
  const [arrived, setArrived] = useState<Map<number, number> | null>(null);
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!info) return;
    let live = true;
    (async () => {
      await engine.routes(2000);
      const wl = await engine.query<WatchRow>("watchlist", { place: SPAIN, asOf: 2000, limit: 20, group: "insects", fine: null });
      const top = wl.rows.filter((r) => !r.possiblyNative).slice(0, 5);
      if (!live) return;
      setRows(top);
      setMs(wl.ms);
      await new Promise((r) => setTimeout(r, 1500));
      const rev = await engine.query<{ id: number; arrived: number }>("reveal", { place: SPAIN, asOf: 2000, ids: top.map((r) => r.id) });
      if (live) setArrived(new Map(rev.rows.map((r) => [r.id, r.arrived])));
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [info]);
  const max = rows?.[0]?.score ?? 1;

  return (
    <section className="board" aria-labelledby="hero-board">
      <div className="board-head">
        <div className="board-title">
          <h3 id="hero-board">Spain's insect list, made with records up to 2000</h3>
          <p className="board-sub">
            The same query, run on the graph as it stood at the end of 2000: the five insects most likely to be recorded in Spain next. {arrived ? "The green marks are what was recorded there by 2010." : "Then the next ten years are opened."}
          </p>
        </div>
        <Button size="sm" label="Open this list" href="/watch?place=80&year=2000&group=insects" />
      </div>
      <BoardCols />
      <div aria-live="polite">
        {!rows ? (
          <div style={{ padding: 16, display: "grid", gap: 8 }}>
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={52} index={i} />)}
            <span className="small quiet">{info ? "Asking the graph" : stage.label}</span>
          </div>
        ) : (
          <ol className="cards">
            {rows.map((r, i) => {
              const top = [...r.via].sort((a, b) => b.q - a.q).slice(0, 3);
              return (
                <li key={r.id}>
                  <div className="brow static">
                    <span className="brank">{i + 1}</span>
                    <span>
                      <span className="bname sci">{r.name}</span>
                      {r.common && <span className="bcommon">{r.common}</span>}
                      <span className="bmeta"><Chip group={r.group}>{r.fine || GROUP_NAME[r.group]}</Chip><span>in {r.spread} {r.spread === 1 ? "place" : "places"}</span></span>
                    </span>
                    <span className="bfrom">{top.map((v, k) => <span key={v.placeId}>{k > 0 && (k === top.length - 1 ? " and " : ", ")}<b>{v.place}</b></span>)}</span>
                    <span className="bodds">
                      <span className="scorebar" aria-hidden="true"><i style={{ width: `${Math.max(4, (r.score / max) * 100)}%` }} /></span>
                      <span className="num">score {r.score.toFixed(3)}</span>
                    </span>
                    <span className="bout">{arrived && <Stamp year={arrived.get(r.id) ?? null} by={2010} delay={i * 140} />}</span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {rows && (
        <p className="small quiet" style={{ margin: 0, padding: "12px clamp(16px, 2vw, 24px)", borderTop: "1px solid var(--line)" }}>
          Asked of Relate in this tab: <code>queries/watchlist.cypher</code> answered in {ms.toFixed(0)} ms. No server was involved.
        </p>
      )}
    </section>
  );
}

const LEDGER: [string, string, string][] = [
  ["Single-file store", "The whole graph is one 7.6 MB file anyone can open. Sealed capsules for 1980 to 2010 hold nothing after their year.", "data/stowaway.rl"],
  ["Cypher", "Routes are learned and species are ranked by queries running inside Relate; each capsule learns from its own records.", "queries/learn/*.cypher"],
  ["WebAssembly and OPFS", "This site rebuilds the same graph in a worker and keeps it in browser storage. No server, no account.", "@relate/relate-wasm"],
  ["Full-text index", "Find a species by its scientific or common name.", "search_species.cypher"],
  ["Vector index", "Find species whose spread across the world looks like another's.", "spreads_like.cypher"],
  ["Point index", "What is already within 800 km of your border.", "near_border.cypher"],
  ["Transactions", "The what-if writes a sighting, re-scores and removes it inside one statement.", "whatif.cypher"],
  ["Agent tools", "Ask STOWAWAY: an agent answers in plain words by calling 13 tools on the graph in this tab, and shows every query. It can act too: a what-if, a shortlist, a CSV.", "src/agent/registry.ts"],
  ["MCP servers", "The same tools for Claude Code, Claude Desktop or Cursor; and Relate's own read-only MCP server on a sealed capsule, for an agent that can't see the future.", "agent/*.mcp.json"],
];

function Graded({ y }: { y: Scorecard["years"][string] }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <h3 className="h3">Made with records up to {y.year}, graded on {y.window[0]} to {y.window[1]}</h3>
      <Tally
        decimals={2}
        rows={[
          { label: "Route graph", value: y.relate.p100, series: "graph" },
          { label: "Neighbour rule", value: y.methods.neighbour.p100, series: "neighbour" },
          { label: "Size rule", value: y.methods.size.p100, series: "size" },
          { label: "Chance", value: y.chance_per_100, series: "chance" },
        ]}
      />
    </div>
  );
}

const DO: [string, string, string, string][] = [
  ["Watch list", "Pick a place, a year and a group. Press Reveal to see what really arrived, next to two simple rules.", "/watch", "Open the watch list"],
  ["Follow one species", "Search by scientific or common name and see where it is likely to turn up next.", "/species", "Follow a species"],
  ["Routes into a place", "The strongest routes in, the stepping-stone places, and what is already within 800 km.", "/routes", "See the routes"],
  ["Ask STOWAWAY", "An agent with 13 tools on the graph. It shows every query, and can run a what-if or build a CSV.", "/ask", "Ask a question"],
  ["The scorecard", "The pre-registered test, the 75 stress tests, and where the method fails.", "/scorecard", "Read the scorecard"],
  ["The engine room", "The schema, the live graph, and a Cypher console on Relate in this tab.", "/engine", "Open the engine"],
];

export function Landing() {
  const card = useScorecard();
  const q = useQuick(); // also starts loading the graph while the visitor reads
  const y90 = card?.years["1990"];
  const y00 = card?.years["2000"];
  const name = q.target?.name;
  const ratio = y00 ? y00.relate.p100 / y00.methods.size.p100 : null;
  const passed = card?.verdict.result === "PASS";
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            {card && (
              <RouterLink className="badge" to="/scorecard">
                <i className="dot" aria-hidden="true" />
                {passed ? "Passed the test it registered before it ran" : "Read how it was graded"}
              </RouterLink>
            )}
            <h1 className="sign" id="hero-title">Which invasive species reaches your country next?</h1>
            <p className="lede">
              STOWAWAY learns the routes foreign species travel from <b>79,621 first sightings</b>, ranks what is likely to turn up in your country next, then checks its own past warnings against what really arrived.
            </p>
            <div className="hero-cta">
              <Button variant="primary" size="lg" label={name ? `See ${name}'s list` : "See your country's list"} href="#list" />
              <Button size="lg" label="Ask STOWAWAY" href="/ask" />
            </div>
            <p className="small quiet" style={{ margin: 0 }}>Runs in your browser on Relate, Neo4j's embedded graph database. No account, no server.</p>
          </div>
          <div className="hero-globe">
            <Globe
              places={q.places}
              target={q.id}
              routes={q.routes}
              label={name ? `A globe turned to ${name}, with the routes into it from ${q.routes.slice(0, 5).map((r) => q.places?.find((p) => p.id === r.from)?.name).filter(Boolean).join(", ") || "the places species ride in from"}. Drag to turn it.` : "A globe of the places in the graph"}
            />
            {name && <span className="globe-cap" aria-hidden="true"><i /><span>Routes into <b>{name}</b>{q.live ? ", from the list below" : ""}</span></span>}
          </div>
        </div>
      </section>

      <div className="wrap frame-wrap" id="list">
        <div className="frame">
          <div className="frame-bar" aria-hidden="true">
            <span className="lights"><i /><i /><i /></span>
            <span className="path">stowaway / watch / {name ?? "…"} / today</span>
          </div>
          <QuickBoard q={q} />
        </div>
      </div>

      <div className="wrap page">
        <section className="section" aria-labelledby="proof">
          <div className="split-head">
            <h2 className="h2" id="proof">It was right before. We wrote the test down first.</h2>
            <p className="body">
              The graph is cut at the end of 1990 and of 2000 with nothing after it, and its lists are graded on the ten years that followed against two simple rules: the species already in the most places, and the species already in your neighbours.
            </p>
          </div>
          <div className="proof-grid">
            <div className="proof-panel">
              <div className="big-ratio">
                <span className="figure num">{ratio ? ratio.toFixed(1) : "…"}<span>×</span></span>
                <span className="body">as many species that really arrived, at the top of lists made in 2000, as the size rule found.</span>
              </div>
              {card && <div><Verdict result={card.verdict.result} /></div>}
              {y00 && <Graded y={y00} />}
              {y90 && <p className="small quiet" style={{ margin: 0 }}>Lists made in 1990: {y90.relate.p100.toFixed(2)} hits per 100 picks against {y90.methods.size.p100.toFixed(2)} for the size rule. <A href="/scorecard">The full scorecard</A> shows the 75 stress tests and the misses.</p>}
            </div>
            <HeroBoard />
          </div>
        </section>

        <Story />

        <section className="section" aria-labelledby="agent">
          <div className="split-head">
            <h2 className="h2" id="agent">Ask it. Watch it work.</h2>
            <p className="body">
              Ask why a species is on your list, whether last decade's list was right, or what happens if a pest turns up next door. An agent answers from the Relate graph in this tab, shows every query it ran, and can act: run a what-if, keep a shortlist, build a CSV. It works without a key; bring your own Anthropic key to let Claude drive.
            </p>
          </div>
          <div className="proof-grid">
            <div className="board ask-preview" aria-hidden="true">
              <p className="q" style={{ margin: 0 }}>Why is the Asian tiger mosquito on Spain's list in 2000?</p>
              <ol>
                <li><span className="n">1</span><span>Find the place</span><code>find_place</code></li>
                <li><span className="n">2</span><span>Was it already recorded there?</span><code>run_cypher</code></li>
                <li><span className="n">3</span><span>Rank the list as of 2000</span><code>watch_list</code></li>
                <li><span className="n">4</span><span>The routes behind its score</span><code>route_evidence</code></li>
              </ol>
              <p className="a" style={{ margin: 0 }}>Every step opens to the Cypher it ran and the rows it got back. The answer quotes only those rows.</p>
            </div>
            <div className="tiles" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
              <RouterLink className="tile" to={`/ask?q=${encodeURIComponent("Why is the Asian tiger mosquito on Spain's list in 2000?")}`}>
                <h3>Ask this question</h3>
                <p>The agent runs on the graph in your tab and shows its four steps.</p>
                <span className="go">Open Ask STOWAWAY</span>
              </RouterLink>
              <a className="tile" href="/docs/agents">
                <h3>Use it from your own agent</h3>
                <p>The same 13 tools as an MCP server for Claude Code, Claude Desktop or Cursor, and an llms.txt for anything that reads the web.</p>
                <span className="go">Set it up</span>
              </a>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="graph">
          <div className="split-head">
            <h2 className="h2" id="graph">One path through the graph.</h2>
            <p className="body">
              Spain's insect list as it was scored with records up to 2000: species on the left, the places they were already recorded in, and the routes from those places into Spain. The exact pattern the watch-list query matches, drawn from the rows it returned in this tab.
            </p>
          </div>
          <div className="board graph-pane">
            <LiveGraph place={80} placeName="Spain" year={2000} group="insects" />
          </div>
        </section>

        <section className="section" aria-labelledby="do">
          <div className="split-head">
            <h2 className="h2" id="do">A list you can question, check and take away.</h2>
            <p className="body">Every view runs the same Cypher files the pipeline and the tests run, on the graph in your tab. Lists download as CSV with their routes and credits, and every view has a link that reopens it.</p>
          </div>
          <div className="tiles">
            {DO.map(([title, body, href, cta]) => (
              <RouterLink key={title} className="tile" to={href}>
                <h3>{title}</h3>
                <p>{body}</p>
                <span className="go">{cta}</span>
              </RouterLink>
            ))}
          </div>
        </section>

        <section className="section" aria-labelledby="relate">
          <div className="split-head">
            <h2 className="h2" id="relate">One graph file. The same queries everywhere.</h2>
            <p className="body">Relate is Neo4j's embedded graph database. STOWAWAY uses it for the whole job, from learning the routes to every answer on this site.</p>
          </div>
          <table className="ledger">
            <thead><tr><th scope="col">Relate feature</th><th scope="col">What STOWAWAY does with it</th><th scope="col">Where</th></tr></thead>
            <tbody>
              {LEDGER.map(([feature, use, where]) => (
                <tr key={feature}><td>{feature}</td><td>{use}</td><td><code>{where}</code></td></tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="cta-band" aria-labelledby="close">
          <div style={{ display: "grid", gap: 12 }}>
            <h2 className="h2" id="close">Pick a country. Pick a year. Press Reveal.</h2>
            <p className="body">Everything runs in this tab. Nothing you look at leaves your browser.</p>
          </div>
          <HStack gap={3} wrap="wrap">
            <Button variant="primary" size="lg" label="Open the watch list" href="/watch" />
            <Button size="lg" label="Read the docs" href="/docs/" />
          </HStack>
        </section>
      </div>
    </>
  );
}
