import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { engine, useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import { SplitFlap } from "../fx/SplitFlap";
import { useScorecard, type Scorecard } from "../lib/data";
import { Agent, Bolt, FileIcon, Globe, Lock, Pin, Route, Undo } from "../ui/icons";
import { A, Chip, SectionHead, Stamp, Tally, Verdict } from "../ui/kit";
import { Mark } from "../ui/Mark";
import { Crate, Scene, Yard } from "../ui/Scene";
import { BoardCols, GROUP_NAME } from "../ui/WatchCard";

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
    <section className="board" aria-labelledby="hero-board" style={{ marginTop: -28, position: "relative" }}>
      <div className="board-head">
        <div className="board-title">
          <SplitFlap text="ES" label="Spain" />
          <SplitFlap text="2000" label="as of 2000" />
          <h2 id="hero-board">Expected in Spain</h2>
          <p className="board-sub">
            The five insects most likely to be recorded next, forecast with records up to 2000. {arrived ? "The stamps are what really happened by 2010." : "Then the next ten years are opened."}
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

const FEATURES: [typeof FileIcon, string, string][] = [
  [FileIcon, "A single file you can open", "data/stowaway.rl holds the whole graph in under 8 MB. Sealed capsules for 1980 to 2010 hold nothing after their year."],
  [Route, "The model is Cypher", "Routes are learned and species are ranked by queries running inside Relate. Each sealed capsule learns from its own records."],
  [Bolt, "WebAssembly in this tab", "The site rebuilds the same graph in a worker and keeps it in browser storage. No server, no account, no tracking."],
  [Globe, "Full-text and vector search", "Find a species by scientific or common name; find species whose spread across the world looks like another's."],
  [Pin, "Geospatial queries", "Point indexes and distances: what is already within 800 km of your border."],
  [Undo, "Transactions", "The what-if writes a sighting, re-scores and deletes it inside one statement, so the graph never changes."],
  [Agent, "Agents over MCP", "An AI agent forecasts from a sealed capsule through Relate's read-only MCP server, and its forecasts are graded."],
  [Lock, "Pre-registered, then stress-tested", "The test's rules were committed before it ran. Afterwards we tried to break it: 75 other settings, shuffled routes, more places."],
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
            <Button variant="primary" size="lg" label="Open the watch list" href="/watch" />
            <Button size="lg" label="See how it was graded" href="/scorecard" />
            <Button size="lg" variant="ghost" label="Read the docs" href="/docs/" />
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
        <HeroBoard />
        <div className="page">
          <section aria-labelledby="problem" className="two">
            <h2 className="h2" id="problem">Every season, someone decides which few pests to watch for.</h2>
            <div style={{ display: "grid", gap: 20 }}>
              <p className="body">
                Plant-protection officers, port inspectors and farm advisers can't watch for everything, and new species keep coming. They need a short list, and a reason for each name on it.
              </p>
              <div className="crates" style={{ maxWidth: 420 }}>
                <Crate paint="oxide" value="$423bn" label="what invasive species cost the world in 2019 (IPBES, 2023)" />
              </div>
            </div>
          </section>

          <section aria-labelledby="how" style={{ display: "grid", gap: 28 }}>
            <SectionHead id="how" title="Species travel along routes. The graph learns them from the past." />
            <div className="steps">
              {[
                ["A record of every first arrival", "FirstRecords lists the year each foreign species was first found in each place: 79,621 records after cleaning, up to 2023."],
                ["Where species went next", "If species that were in place A kept turning up in place B over the last ten years, that is a route. The graph keeps the 40 strongest routes into each place, for plants, insects and everything else."],
                ["What is already one step away", "A species scores high when it already sits in places with strong routes into yours. Every name comes with the routes that put it there."],
              ].map(([title, body]) => (
                <div className="step" key={title}>
                  <h3 className="h3">{title}</h3>
                  <p className="body small">{body}</p>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="proof" style={{ display: "grid", gap: 28 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 48px", alignItems: "center", justifyContent: "space-between" }}>
              <SectionHead id="proof" title="We wrote down the test first. Then we ran it.">
                The graph is cut at the end of 1990 and 2000 with nothing after it, then graded on the ten years that followed, against two simple rules: species already in the most places, and species already in your neighbours. Each container below is one species per hundred at the top of a list that really was recorded within ten years.
              </SectionHead>
              {card && <Verdict result={card.verdict.result} />}
            </div>
            {y90 && y00 && (
              <div className="proof">
                <Graded y={y90} />
                <Graded y={y00} />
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
            <div className="facts">
              {FEATURES.map(([icon, title, body]) => (
                <div className="fact" key={title}>
                  <Icon icon={icon} size="lg" color="secondary" />
                  <div>
                    <h3 className="h3">{title}</h3>
                    <p className="body small">{body}</p>
                  </div>
                </div>
              ))}
            </div>
            <div><Button label="See the engine at work" href="/engine" /></div>
          </section>

          <section aria-labelledby="who" style={{ display: "grid", gap: 20 }}>
            <SectionHead id="who" title="For the people who choose what to look for." />
            <div className="cols-3">
              {[
                ["Plant protection and biosecurity officers", "A ranked, explained shortlist for the next surveillance season, by species group."],
                ["Farm advisers and extension workers", "What is already one step away, in plain words, with the places it would come through."],
                ["Students and researchers", "An open graph, open queries and an honest back-test to build on or argue with."],
              ].map(([title, body]) => (
                <div key={title} style={{ borderTop: "4px solid var(--scene-quay)", paddingTop: 14 }}>
                  <h3 className="h3">{title}</h3>
                  <p className="body small" style={{ marginTop: 6 }}>{body}</p>
                </div>
              ))}
            </div>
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
