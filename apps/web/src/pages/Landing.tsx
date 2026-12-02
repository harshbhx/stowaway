import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { engine, useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import { RouteMap } from "../components/RouteMap";
import { Icon, Stamp, Verdict } from "../components/ui";
import { common } from "../lib/common";
import { fmt, usePlaces, useScorecard } from "../lib/data";

const SPAIN = 80;

/** Live hero: Spain's insect watch list as of 2000, then the stamps of what really arrived. */
function HeroDemo() {
  const { info, stage } = useEngine();
  const places = usePlaces();
  const [rows, setRows] = useState<WatchRow[] | null>(null);
  const [arrived, setArrived] = useState<Map<number, number> | null>(null);
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!info) return;
    let live = true;
    (async () => {
      await engine.routes(2000);
      const wl = await engine.query<WatchRow>("watchlist", { place: SPAIN, asOf: 2000, limit: 20, group: "insects" });
      const top = wl.rows.filter((r) => !r.possiblyNative).slice(0, 5);
      if (!live) return;
      setRows(top);
      setMs(wl.ms);
      await new Promise((r) => setTimeout(r, 1400));
      const rev = await engine.query<{ id: number; arrived: number }>("reveal", { place: SPAIN, asOf: 2000, ids: top.map((r) => r.id) });
      if (live) setArrived(new Map(rev.rows.map((r) => [r.id, r.arrived])));
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [info]);

  return (
    <div className="panel pad stack gap-16 hero-card" aria-live="polite">
      <div className="row gap-8" style={{ justifyContent: "space-between" }}>
        <span className="label">Spain · insects · as of 2000</span>
        <span className="chip live"><span className="dot" />{info ? `live · ${ms ? `${ms.toFixed(0)} ms` : "querying"}` : `loading ${Math.round(stage.pct * 100)}%`}</span>
      </div>
      {places && <RouteMap places={places} target={SPAIN} arcs={rows ? rows[0].via.slice(0, 10).map((v) => ({ from: v.placeId, weight: v.q })) : []} />}
      {!rows ? (
        <div className="stack gap-8">
          {Array.from({ length: 5 }, (_, i) => <div key={i} className="skel" style={{ height: 44 }} />)}
          <p className="muted" style={{ fontSize: 13 }}>{info ? "Asking the graph" : stage.label}</p>
        </div>
      ) : (
        <ol className="stack gap-8" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {rows.map((r, i) => (
            <li key={r.id} className="row gap-12" style={{ justifyContent: "space-between", padding: "8px 0", borderTop: i ? "1px solid var(--line)" : undefined, minHeight: 44 }}>
              <span className="row gap-12" style={{ minWidth: 0 }}>
                <span className="num muted">{i + 1}</span>
                <span style={{ minWidth: 0 }}>
                  <span className="sci">{r.name}</span>
                  {common(r.name) && <span className="muted" style={{ fontSize: 14 }}> · {common(r.name)}</span>}
                </span>
              </span>
              {arrived ? (arrived.has(r.id) ? <Stamp year={arrived.get(r.id)!} delay={i * 120} /> : <span className="muted num" style={{ fontSize: 13 }}>not yet</span>) : <span className="muted num" style={{ fontSize: 13 }}>{r.score.toFixed(3)}</span>}
            </li>
          ))}
        </ol>
      )}
      <Link className="btn" to="/watch?place=80&year=2000&group=insects">Open this watch list <Icon name="arrow" size={16} /></Link>
    </div>
  );
}

export function Landing() {
  const card = useScorecard();
  useEngine(); // start loading the graph while the visitor reads
  const y90 = card?.years["1990"];
  const y00 = card?.years["2000"];
  return (
    <div className="wrap">
      <section className="hero">
        <div>
          <span className="label">Relate by Neo4j Hackathon 2026</span>
          <h1 style={{ marginTop: 16 }}>Which invasive species reaches your country <em>next?</em></h1>
          <p className="lede">
            STOWAWAY turns 79,621 first sightings of foreign species into a graph of the routes they travel, ranks what is likely to turn up in your country next, and then checks its own past warnings against what really arrived.
          </p>
          <div className="ctas">
            <Link className="btn btn-primary" to="/watch">Open the watch list <Icon name="arrow" size={16} /></Link>
            <Link className="btn" to="/scorecard">See the scorecard</Link>
            <a className="btn btn-ghost" href="/docs/">Read the docs</a>
          </div>
          <div className="stats">
            <div className="stat"><b>79,621</b><span className="muted">first sightings</span></div>
            <div className="stat"><b>267</b><span className="muted">countries and islands</span></div>
            <div className="stat accent"><b>{y00 ? `${fmt(y00.relate.p100 / y00.methods.size.p100)}×` : "…"}</b><span className="muted">the size rule's hits, 2000</span></div>
            <div className="stat"><b>0</b><span className="muted">servers: Relate runs in your tab</span></div>
          </div>
        </div>
        <HeroDemo />
      </section>

      <section className="section" aria-labelledby="problem">
        <span className="label">The problem</span>
        <h2 id="problem">Every season, someone decides which few pests to watch for.</h2>
        <p className="intro">
          Plant-protection officers, port inspectors and farm advisers can't watch for everything. Invasive species cost the world more than $423 billion in 2019 alone (IPBES, 2023), and new ones keep coming. They need a short list, and a reason for each name on it.
        </p>
      </section>

      <section className="section" aria-labelledby="how">
        <span className="label">How it works</span>
        <h2 id="how">Species travel along routes. The graph learns them from the past.</h2>
        <div className="grid-3">
          <div className="step">
            <span className="n">01 · Sightings</span>
            <h3>A record of every first arrival</h3>
            <p className="muted">FirstRecords lists the year each foreign species was first found in each place: 79,621 records after cleaning, up to 2023.</p>
          </div>
          <div className="step">
            <span className="n">02 · Routes</span>
            <h3>Where species went next</h3>
            <p className="muted">If species that were in place A kept turning up in place B over the last ten years, that is a route. The graph keeps the 40 strongest routes into each place, for plants, insects and everything else.</p>
          </div>
          <div className="step">
            <span className="n">03 · Watch list</span>
            <h3>What is already one step away</h3>
            <p className="muted">A species scores high when it already sits in places with strong routes into yours. Every name comes with the routes that put it there.</p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="proof">
        <span className="label">The proof</span>
        <div className="row gap-24 wrap-row" style={{ alignItems: "center" }}>
          <h2 id="proof" style={{ flex: "1 1 420px" }}>We wrote down the test first. Then we ran it.</h2>
          {card && <Verdict result={card.verdict.result} />}
        </div>
        <p className="intro">
          The graph is cut at the end of 1990 and 2000 with nothing after it, then scored on the ten years that followed, against two simple rules: species already in the most places, and species already in your neighbours.
        </p>
        {y90 && y00 && (
          <div className="grid-2">
            {[y90, y00].map((y) => (
              <div className="step" key={y.year}>
                <span className="n">As of {y.year} · scored on {y.window[0]} to {y.window[1]}</span>
                <p style={{ fontSize: 18 }}>
                  Of every 100 species at the top of a watch list, <b className="num" style={{ color: "var(--good)" }}>{fmt(y.relate.p100)}</b> were really recorded within ten years.
                </p>
                <p className="muted">Size rule {fmt(y.methods.size.p100)} · neighbour rule {fmt(y.methods.neighbour.p100)} · chance {fmt(y.chance_per_100, 2)}</p>
              </div>
            ))}
          </div>
        )}
        <p className="muted" style={{ marginTop: 16, fontSize: 15 }}>
          Most picks still miss, and we show the misses. A first sighting needs a species to arrive, survive and be noticed and published. <Link to="/scorecard">Read the full scorecard</Link>.
        </p>
      </section>

      <section className="section" aria-labelledby="relate">
        <span className="label">Built on Relate</span>
        <h2 id="relate">One graph file. The same queries everywhere.</h2>
        <p className="intro">Relate is Neo4j's embedded graph database. STOWAWAY uses it for the whole job, from building the store to the answers on this page.</p>
        <div className="grid-2" style={{ gap: "0 40px" }}>
          {[
            ["file", "A single file you can open", "data/stowaway.rl holds 26,595 nodes and 240,100 relationships in 6 MB. Sealed capsules for 1980 to 2010 hold nothing after their year."],
            ["bolt", "WebAssembly in this tab", "The site rebuilds the same graph in a worker and keeps it in browser storage. No server, no account, no tracking."],
            ["route", "Multi-hop, time-ordered Cypher", "Species → places it's in → routes into yours, filtered by year, in one query shared by the site, the CLI and the test."],
            ["search", "Full-text and vector search", "Find a species by any part of its name; find species whose spread across the world looks like another's."],
            ["pin", "Geospatial queries", "Point indexes and distances: what is already within 800 km of your border."],
            ["undo", "Transactions", "The what-if writes a sighting, re-scores and deletes it inside one statement, so the graph never changes."],
            ["agent", "Agents over MCP", "Claude Code forecasts from a sealed capsule through Relate's read-only MCP server, and the forecasts are graded."],
            ["lock", "Pre-registered, in the open", "The test's rules were committed before it ran. The hash is in the README."],
          ].map(([icon, title, body]) => (
            <div className="feature" key={title}>
              <Icon name={icon} size={24} />
              <div>
                <h3 style={{ fontSize: 17 }}>{title}</h3>
                <p>{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="who">
        <span className="label">Who it's for</span>
        <h2 id="who">For the people who choose what to look for.</h2>
        <div className="grid-3">
          <div className="step"><h3>Plant protection and biosecurity officers</h3><p className="muted">A ranked, explained shortlist for the next surveillance season, by species group.</p></div>
          <div className="step"><h3>Farm advisers and extension workers</h3><p className="muted">What is already one step away, in plain words, with the places it would come through.</p></div>
          <div className="step"><h3>Students and researchers</h3><p className="muted">An open graph, open queries and an honest back-test to build on or argue with.</p></div>
        </div>
      </section>

      <div className="cta-band">
        <div className="stack gap-8" style={{ maxWidth: 560 }}>
          <h2 style={{ fontSize: 28 }}>Pick your country. Pick a year. Press Reveal.</h2>
          <p className="muted">Everything runs in this tab. Nothing you look at leaves your browser.</p>
        </div>
        <img src="/brand/gif/mark-peek.gif" alt="" width={120} height={120} style={{ borderRadius: 24 }} />
        <Link className="btn btn-primary" to="/watch">Open the watch list <Icon name="arrow" size={16} /></Link>
      </div>
    </div>
  );
}
