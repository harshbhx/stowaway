import { useEffect, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import { fmt, usePlaces, useScorecard } from "../lib/data";
import { Agent, ArrowRight, Bolt, FileIcon, Globe, Lock, Pin, Route, Shield, Undo } from "../ui/icons";
import { A, Eyebrow, SectionHeader, Stamp, Stat, Verdict } from "../ui/kit";
import { RouteMap } from "../ui/RouteMap";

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
      const wl = await engine.query<WatchRow>("watchlist", { place: SPAIN, asOf: 2000, limit: 20, group: "insects", fine: null });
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
    <Card elevation="med">
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <Eyebrow>Spain · insects · as of 2000</Eyebrow>
          <Badge variant={info ? "success" : "neutral"} label={info ? `live · ${ms ? `${ms.toFixed(0)} ms` : "querying"}` : `loading ${Math.round(stage.pct * 100)}%`} />
        </HStack>
        {places && <RouteMap places={places} target={SPAIN} arcs={rows ? rows[0].via.slice(0, 10).map((v) => ({ from: v.placeId, weight: v.q })) : []} />}
        <div aria-live="polite">
          {!rows ? (
            <VStack gap={2}>
              {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={40} index={i} />)}
              <Text type="supporting" color="secondary">{info ? "Asking the graph" : stage.label}</Text>
            </VStack>
          ) : (
            <ol className="cards">
              {rows.map((r, i) => (
                <li key={r.id}>
                  <HStack hAlign="between" vAlign="center" gap={3} paddingBlock={1.5}>
                    <HStack gap={3} vAlign="center">
                      <span className="num" style={{ color: "var(--color-text-secondary)" }}>{i + 1}</span>
                      <span><span className="sci">{r.name}</span>{r.common && <Text type="supporting" color="secondary"> · {r.common}</Text>}</span>
                    </HStack>
                    {arrived ? (arrived.has(r.id) ? <Stamp year={arrived.get(r.id)!} delay={i * 120} /> : <Text type="supporting" color="secondary">not yet</Text>) : <span className="num" style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>{r.score.toFixed(3)}</span>}
                  </HStack>
                </li>
              ))}
            </ol>
          )}
        </div>
        <Button label="Open this watch list" href="/watch?place=80&year=2000&group=insects" endContent={<Icon icon={ArrowRight} />} />
      </VStack>
    </Card>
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

export function Landing() {
  const card = useScorecard();
  useEngine(); // start loading the graph while the visitor reads
  const y90 = card?.years["1990"];
  const y00 = card?.years["2000"];
  return (
    <div className="wrap">
      <section className="hero">
        <VStack gap={6}>
          <Eyebrow>Relate by Neo4j Hackathon 2026</Eyebrow>
          <h1>Which invasive species reaches your country <em>next?</em></h1>
          <p className="lede">
            STOWAWAY turns 79,621 first sightings of foreign species into a graph of the routes they travel, ranks what is likely to turn up in your country next, and then checks its own past warnings against what really arrived.
          </p>
          <HStack gap={3} wrap="wrap">
            <Button variant="primary" size="lg" label="Open the watch list" href="/watch" endContent={<Icon icon={ArrowRight} />} />
            <Button size="lg" label="See the scorecard" href="/scorecard" />
            <Button size="lg" variant="ghost" label="Read the docs" href="/docs/" />
          </HStack>
          <div className="cols-4">
            <Stat value="79,621" label="first sightings" />
            <Stat value="267" label="countries and islands" />
            <Stat accent value={y00 ? `${fmt(y00.relate.p100 / y00.methods.size.p100)}×` : "…"} label="the size rule's hits, 2000" />
            <Stat value="0" label="servers: Relate runs in your tab" />
          </div>
        </VStack>
        <HeroDemo />
      </section>

      <div className="page">
        <section aria-labelledby="problem">
          <SectionHeader eyebrow="The problem" id="problem" title="Every season, someone decides which few pests to watch for.">
            Plant-protection officers, port inspectors and farm advisers can't watch for everything. Invasive species cost the world more than $423 billion in 2019 alone (IPBES, 2023), and new ones keep coming. They need a short list, and a reason for each name on it.
          </SectionHeader>
        </section>

        <section aria-labelledby="how">
          <VStack gap={5}>
            <SectionHeader eyebrow="How it works" id="how" title="Species travel along routes. The graph learns them from the past." />
            <div className="cols-3">
              {[
                ["01 · Sightings", "A record of every first arrival", "FirstRecords lists the year each foreign species was first found in each place: 79,621 records after cleaning, up to 2023."],
                ["02 · Routes", "Where species went next", "If species that were in place A kept turning up in place B over the last ten years, that is a route. The graph keeps the 40 strongest routes into each place, for plants, insects and everything else."],
                ["03 · Watch list", "What is already one step away", "A species scores high when it already sits in places with strong routes into yours. Every name comes with the routes that put it there."],
              ].map(([n, title, body]) => (
                <Card key={n}>
                  <VStack gap={2}>
                    <Eyebrow>{n}</Eyebrow>
                    <Heading level={3}>{title}</Heading>
                    <Text color="secondary" as="p" display="block">{body}</Text>
                  </VStack>
                </Card>
              ))}
            </div>
          </VStack>
        </section>

        <section aria-labelledby="proof">
          <VStack gap={5}>
            <HStack gap={6} vAlign="center" hAlign="between" wrap="wrap">
              <SectionHeader eyebrow="The proof" id="proof" title="We wrote down the test first. Then we ran it.">
                The graph is cut at the end of 1990 and 2000 with nothing after it, then scored on the ten years that followed, against two simple rules: species already in the most places, and species already in your neighbours.
              </SectionHeader>
              {card && <Verdict result={card.verdict.result} />}
            </HStack>
            {y90 && y00 && (
              <div className="cols-2">
                {[y90, y00].map((y) => (
                  <Card key={y.year}>
                    <VStack gap={2}>
                      <Eyebrow>As of {y.year} · scored on {y.window[0]} to {y.window[1]}</Eyebrow>
                      <Text type="large" as="p" display="block">
                        Of every 100 species at the top of a watch list, <b className="num" style={{ color: "var(--color-icon-green)" }}>{fmt(y.relate.p100)}</b> were really recorded within ten years.
                      </Text>
                      <Text color="secondary" hasTabularNumbers>Size rule {fmt(y.methods.size.p100)} · neighbour rule {fmt(y.methods.neighbour.p100)} · chance {fmt(y.chance_per_100, 2)}</Text>
                    </VStack>
                  </Card>
                ))}
              </div>
            )}
            <div className="prose">
              <Text color="secondary" as="p" display="block">
                Then we tried to break it: it passes at 75 other settings, and routes pointed from random places fall to the level of the simple rules. Most picks still miss, and we show the misses. <A href="/scorecard">Read the full scorecard</A>, including where the method fails.
              </Text>
            </div>
          </VStack>
        </section>

        <section aria-labelledby="do">
          <VStack gap={5}>
            <SectionHeader eyebrow="What you can do" id="do" title="A list you can question, check and take away." />
            <div className="cols-4">
              {[
                ["Watch list", "Pick a place, a year and a group. Press Reveal to see what really arrived, next to two simple rules.", "/watch", "Open the watch list"],
                ["Checked against GBIF", "Today's lists set aside species GBIF already holds records of in that country, and show the count.", "/watch?place=67&year=2023&group=all", "See Germany today"],
                ["Follow one species", "Search by scientific or common name and see where it is likely to turn up next.", "/species", "Open a species"],
                ["Take it with you", "Download a list as CSV with its routes and credits, or copy a link that reopens it.", "/watch?place=80&year=2000&group=insects&reveal=1", "Open a revealed list"],
              ].map(([title, body, href, cta]) => (
                <Card key={title}>
                  <VStack gap={2}>
                    <Heading level={3}>{title}</Heading>
                    <Text color="secondary" as="p" display="block">{body}</Text>
                    <A href={href}>{cta}</A>
                  </VStack>
                </Card>
              ))}
            </div>
          </VStack>
        </section>

        <section aria-labelledby="relate">
          <VStack gap={4}>
            <SectionHeader eyebrow="Built on Relate" id="relate" title="One graph file. The same queries everywhere.">
              Relate is Neo4j's embedded graph database. STOWAWAY uses it for the whole job, from learning the routes to the answers on this page.
            </SectionHeader>
            <div className="cols-2" style={{ columnGap: "var(--spacing-8)", rowGap: 0 }}>
              {FEATURES.map(([icon, title, body]) => (
                <div className="feature" key={title}>
                  <Icon icon={icon} size="lg" color="accent" />
                  <VStack gap={1}>
                    <Heading level={3}>{title}</Heading>
                    <Text color="secondary" as="p" display="block">{body}</Text>
                  </VStack>
                </div>
              ))}
            </div>
            <div><Button label="See the engine at work" href="/engine" endContent={<Icon icon={ArrowRight} />} /></div>
          </VStack>
        </section>

        <section aria-labelledby="who">
          <VStack gap={5}>
            <SectionHeader eyebrow="Who it's for" id="who" title="For the people who choose what to look for." />
            <div className="cols-3">
              {[
                [Shield, "Plant protection and biosecurity officers", "A ranked, explained shortlist for the next surveillance season, by species group."],
                [Route, "Farm advisers and extension workers", "What is already one step away, in plain words, with the places it would come through."],
                [Globe, "Students and researchers", "An open graph, open queries and an honest back-test to build on or argue with."],
              ].map(([icon, title, body]) => (
                <Card key={title as string}>
                  <VStack gap={2}>
                    <Icon icon={icon as typeof Shield} size="lg" color="secondary" />
                    <Heading level={3}>{title as string}</Heading>
                    <Text color="secondary" as="p" display="block">{body as string}</Text>
                  </VStack>
                </Card>
              ))}
            </div>
          </VStack>
        </section>

        <Card variant="muted" padding={8}>
          <div className="band">
            <VStack gap={2}>
              <Heading level={2}>Pick your country. Pick a year. Press Reveal.</Heading>
              <Text color="secondary">Everything runs in this tab. Nothing you look at leaves your browser.</Text>
            </VStack>
            <img src="/brand/gif/mark-peek.gif" alt="" width={112} height={112} style={{ borderRadius: 24 }} />
            <Button variant="primary" size="lg" label="Open the watch list" href="/watch" endContent={<Icon icon={ArrowRight} />} />
          </div>
        </Card>
      </div>
    </div>
  );
}
