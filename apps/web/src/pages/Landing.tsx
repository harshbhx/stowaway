import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { engine, useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import { SplitFlap } from "../fx/SplitFlap";
import { useScorecard, type Scorecard } from "../lib/data";
import { A, Chip, SectionHead, Stamp, Tally, Verdict } from "../ui/kit";
import { Mark } from "../ui/Mark";
import { Scene, Yard } from "../ui/Scene";
import { Story } from "../ui/Story";
import { LiveGraph } from "../ui/LiveGraph";
import { BoardCols, GROUP_NAME } from "../ui/WatchCard";
import { QuickBoard } from "../ui/QuickBoard";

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
          <SplitFlap text="ES" label="Spain" />
          <SplitFlap text="2000" label="as of 2000" />
          <h2 id="hero-board">Was it right before? Spain, 2000</h2>
          <p className="board-sub">
            The same query, run on the graph as it stood at the end of 2000: the five insects most likely to be recorded in Spain next. {arrived ? "The stamps are what really happened by 2010." : "Then the next ten years are opened."}
          </p>
        </div>
        <Button label="Open this board" href="/watch?place=80&year=2000&group=insects" />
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
                      <span className="bmeta"><Chip group={r.group}>{r.fine || GROUP_NAME[r.group]}</Chip><span>in {r.spread} places</span></span>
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
        <p className="small quiet" style={{ margin: 0, padding: "10px clamp(14px, 2vw, 22px)", borderTop: "1px solid var(--board-line)" }}>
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
      <h3 className="h3">Lists made with records up to {y.year}, graded on {y.window[0]} to {y.window[1]}</h3>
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

export function Landing() {
  const card = useScorecard();
  useEngine(); // start loading the graph while the visitor reads
  const y90 = card?.years["1990"];
  const y00 = card?.years["2000"];
  return (
    <>
      <Scene>
        <div className="scene-copy">
          <h1 className="sign">Which invasive species reaches your country next?</h1>
          <p className="lede">
            STOWAWAY turns 79,621 first sightings of foreign species into a graph of the routes they travel, ranks what is likely to turn up in your country next, and then checks its own past warnings against what really arrived.
          </p>
          <HStack gap={3} wrap="wrap">
            <Button variant="primary" size="lg" label="Ask the agent" href="/ask" />
            <Button size="lg" label="Open the watch list" href="/watch" />
            <Button size="lg" variant="ghost" label="See how it was graded" href="/scorecard" />
          </HStack>
        </div>
        <Yard
          stacks={[
            [{ paint: "cobalt", to: 79621, label: "first sightings" }],
            [
              y00 ? { paint: "signal", to: y00.relate.p100 / y00.methods.size.p100, decimals: 1, suffix: "×", label: "the size rule's hits, 2000" } : { paint: "signal", value: "…", label: "the size rule's hits, 2000" },
              { paint: "kelp", to: 267, label: "countries and islands" },
            ],
            [
              { paint: "reefer", value: "0", label: "servers: Relate runs in your tab" },
              { paint: "mustard", to: 26303, label: "species" },
            ],
          ]}
        />
      </Scene>

      <div className="wrap">
        <QuickBoard />
        <div style={{ marginTop: "clamp(28px, 3.4vw, 44px)" }}><HeroBoard /></div>
        <div className="page">
          <section aria-labelledby="problem" className="two">
            <h2 className="h2" id="problem">Every season, someone decides which few pests to watch for.</h2>
            <p className="body" style={{ fontSize: 18 }}>
              Plant-protection officers, port inspectors and farm advisers can't watch for everything, and new species keep coming: invasive species cost the world more than $423 billion in 2019 (IPBES, 2023). They need a short list, a reason for each name on it, and a way to tell whether the list was any good.
            </p>
          </section>

          <section aria-labelledby="agent" className="two">
            <h2 className="h2" id="agent">Or just ask.</h2>
            <div style={{ display: "grid", gap: 16 }}>
              <p className="body" style={{ fontSize: 18 }}>
                Ask STOWAWAY why a species is on your list, whether last decade's list was right, or what happens if a pest turns up next door. An agent answers from the Relate graph in this tab, lists every query it ran, and can act for you: run a what-if, prepare a CSV, keep a shortlist. It works without a key; bring your own Anthropic key to let Claude drive.
              </p>
              <HStack gap={3} wrap="wrap">
                <Button variant="primary" label="Ask why the tiger mosquito reached Spain" href={`/ask?q=${encodeURIComponent("Why is the Asian tiger mosquito on Spain's list in 2000?")}`} />
                <Button variant="ghost" label="Use it from your own agent" href="/docs/agents" />
              </HStack>
            </div>
          </section>

          <Story />

          <section aria-labelledby="graph" style={{ display: "grid", gap: 20 }}>
            <SectionHead id="graph" title="The graph behind the board">
              This is the Relate graph itself, as Spain's insect board was scored with records up to 2000: the species on the left, the places they were already recorded in, and the routes from those places into Spain. It is the exact pattern the watch-list query matches, drawn from the rows it returned in this tab.
            </SectionHead>
            <div className="board graph-pane">
              <LiveGraph place={80} placeName="Spain" year={2000} group="insects" />
            </div>
            <div><Button label="Draw it for any country" href="/engine#graph" /></div>
          </section>

          <section aria-labelledby="proof" style={{ display: "grid", gap: 28 }}>
            <SectionHead id="proof" title="We wrote down the test first. Then we ran it.">
              The graph is cut at the end of 1990 and 2000 with nothing after it, then graded on the ten years that followed, against two simple rules: species already in the most places, and species already in your neighbours. Each container is one species per hundred at the top of a list that really was recorded within ten years.
            </SectionHead>
            {y90 && y00 && (
              <div className="proof-panel">
                {card && <Verdict result={card.verdict.result} />}
                <div className="proof">
                  <Graded y={y90} />
                  <Graded y={y00} />
                </div>
              </div>
            )}
            <p className="body">
              Then we tried to break it: it passes at 75 other settings, and routes pointed from random places fall to the level of the simple rules. Most picks still miss, and we show the misses. <A href="/scorecard">Read the full scorecard</A>, including where the method fails.
            </p>
          </section>

          <section aria-labelledby="do" style={{ display: "grid", gap: 20 }}>
            <SectionHead id="do" title="A list you can question, check and take away." />
            <ul className="lanes">
              {[
                ["Watch list", "Pick a place, a year and a group. Press Reveal to see what really arrived, next to two simple rules.", "/watch", "Open the watch list"],
                ["Checked against GBIF", "Today's lists set aside species GBIF already holds records of in that country, and show the count.", "/watch?place=67&year=2023&group=all", "See Germany today"],
                ["One species", "Search by scientific or common name and see where it is likely to turn up next.", "/species", "Follow a species"],
                ["Take it with you", "Download a list as CSV with its routes and credits, or copy a link that reopens it.", "/watch?place=80&year=2000&group=insects&reveal=1", "Open a revealed list"],
              ].map(([title, body, href, cta]) => (
                <li key={title}>
                  <RouterLink to={href} className="lane">
                    <b>{title}</b>
                    <span className="quiet">{body}</span>
                    <span className="go">{cta}</span>
                  </RouterLink>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="relate" style={{ display: "grid", gap: 20 }}>
            <SectionHead id="relate" title="One graph file. The same queries everywhere.">
              Relate is Neo4j's embedded graph database. STOWAWAY uses it for the whole job, from learning the routes to the answers on this page.
            </SectionHead>
            <table className="ledger">
              <thead><tr><th scope="col">Relate feature</th><th scope="col">What STOWAWAY does with it</th><th scope="col">Where</th></tr></thead>
              <tbody>
                {LEDGER.map(([feature, use, where]) => (
                  <tr key={feature}><td>{feature}</td><td>{use}</td><td><code>{where}</code></td></tr>
                ))}
              </tbody>
            </table>
            <div><Button label="See the engine at work" href="/engine" /></div>
          </section>

        </div>
      </div>

      <div style={{ marginTop: "clamp(48px, 7vw, 96px)" }}>
        <Scene close>
          <div className="scene-copy">
            <h2 className="sign" style={{ fontSize: "clamp(34px, 4.4vw, 58px)" }}>Pick your country. Pick a year. Press Reveal.</h2>
            <p className="lede">Everything runs in this tab. Nothing you look at leaves your browser.</p>
            <div><Button variant="primary" size="lg" label="Open the watch list" href="/watch" /></div>
          </div>
          <Mark size={176} play="loop" />
        </Scene>
      </div>
    </>
  );
}
