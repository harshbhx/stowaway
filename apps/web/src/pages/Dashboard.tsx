// Overview: the visitor's place at a glance, written for someone who has never seen a watch list.
// Pip's note says what the page is; a summary says the answer in a sentence; the track record is counted
// in squares; every species on the list shows where it would come from, in words, not a score.
// Then the map, what to do if you see one, a question for the agent and the shortlist.
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Link } from "@astryxdesign/core/Link";
import { List, ListItem } from "@astryxdesign/core/List";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StackItem } from "@astryxdesign/core/Stack";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { localShortlist } from "../agent/shortlist";
import { engine } from "../engine/client";
import { download, watchListCsv } from "../lib/csv";
import { the } from "../lib/names";
import { fetchList, rankList, SHOW, TODAY } from "../lib/lists";
import { countList } from "../lib/pulse";
import { sharePath } from "../lib/share-page";
import { AppPage } from "../ui/app/AppPage";
import { CountryMap } from "../ui/CountryMap";
import { Download, LinkIcon, Pin, Route as RouteIcon } from "../ui/icons";
import { Squares } from "../ui/PerHundred";
import { SeenOne } from "../ui/SeenOne";
import { Guide } from "../ui/pip/Guide";
import { Pip } from "../ui/pip/Pip";
import { Term, Tip } from "../ui/Term";
import type { WatchRow } from "../engine/types";
import { useQuick } from "../ui/QuickBoard";
import { ShortlistButton } from "../ui/ShortlistButton";
import { FeedbackLink } from "../ui/app/FeedbackLink";
import { GROUP_NAME, GroupToken } from "../ui/app/SpeciesList";
import { GROUP_PAINT } from "../ui/paints";
import { CountUp } from "../fx/CountUp";

interface RouteRow { id: number; name: string; group: string; q: number; moved: number; eligible: number }
/** Routes learned from fewer species than this are mostly prior; the map page shows them on request. */
const MIN_EVIDENCE = 3;
interface Track { hits: number; of: number }

/** The parts of the overview that need the graph: today's routes, what is close by, and last time's score. */
function useDetails(place: number | null, ready: boolean) {
  const [routes, setRoutes] = useState<RouteRow[] | null>(null);
  const [near, setNear] = useState<number | null>(null);
  const [track, setTrack] = useState<Track | null | "none">(null);
  useEffect(() => {
    if (!ready || place == null) return;
    let live = true;
    setRoutes(null);
    setNear(null);
    setTrack(null);
    (async () => {
      await engine.routes(TODAY);
      const [r, n] = await Promise.all([
        engine.query<RouteRow>("routes_into", { place, asOf: TODAY, limit: 200 }),
        engine.query<{ id: number }>("near_border", { place, asOf: TODAY, km: 800, limit: 2000 }),
      ]);
      if (!live) return;
      setRoutes(r.rows);
      setNear(n.rows.length);
      // how the list made with records up to 2000 did over 2001 to 2010
      await engine.routes(2000);
      const got = await fetchList({ place, year: 2000, group: null });
      const { ranked } = rankList(got.rows, got.seen);
      if (!ranked.length) return live && setTrack("none");
      const rev = await engine.query<{ id: number }>("reveal", { place, asOf: 2000, ids: ranked.map((x) => x.id) });
      if (live) setTrack({ hits: rev.rows.length, of: ranked.length });
    })().catch(() => live && setTrack("none"));
    return () => {
      live = false;
    };
  }, [place, ready]);
  return { routes, near, track };
}

/** Where a species would come from, in words: its two strongest routes in, and how many more. */
function fromWhere(r: WatchRow): string | null {
  if (!r.via?.length) return null;
  const by = [...r.via].sort((a, b) => b.q - a.q);
  const names = by.slice(0, 2).map((v) => the(v.place));
  const more = by.length - names.length;
  return more > 0 ? `Already in ${names.join(", ")} and ${more} more place${more > 1 ? "s" : ""} with routes here` : `Already in ${names.join(" and ")}, with ${names.length > 1 ? "routes" : "a route"} here`;
}

/** What a list is made of, in words, by its finer groups: "fishes (3), birds (2), fungi (2) and 3 more". */
function mix(rows: WatchRow[]): string {
  const n = new Map<string, number>();
  for (const r of rows) {
    const kind = (r.fine || `${GROUP_NAME[r.group]}s`).toLowerCase();
    n.set(kind, (n.get(kind) ?? 0) + 1);
  }
  const kinds = [...n].sort((a, b) => b[1] - a[1]);
  const shown = kinds.length <= 4 ? kinds : kinds.slice(0, 3);
  const rest = rows.length - shown.reduce((t, [, c]) => t + c, 0);
  const parts = shown.map(([k, c]) => `${k} (${c})`);
  if (rest > 0) parts.push(`${rest} more`);
  return parts.join(", ").replace(/, ([^,]*)$/, " and $1");
}

/** What the list is made of, as one bar in the groups' label colours, each part as wide as its share. */
function Mix({ rows }: { rows: WatchRow[] }) {
  const n = new Map<string, number>();
  for (const r of rows) n.set(r.group, (n.get(r.group) ?? 0) + 1);
  const parts = [...n].sort((a, b) => b[1] - a[1]);
  return (
    <span className="mix" aria-hidden="true">
      {parts.map(([g, c]) => <i key={g} style={{ flexGrow: c, "--paint": `var(--sw-paint-${GROUP_PAINT[g] ?? "grey"})` } as CSSProperties} />)}
    </span>
  );
}

/** A species' everyday name when it has one, else its scientific name (set in italics, as names are). */
function Named({ r }: { r: WatchRow }) {
  return r.common ? <>{r.common}</> : <i>{r.name}</i>;
}

export function Dashboard() {
  const q = useQuick();
  const { info, target, shown, live, places, id } = q;
  const d = useDetails(id, !!info);
  const nav = useNavigate();
  const toast = useToast();
  const short = useSyncExternalStore(localShortlist.subscribe, localShortlist.list, localShortlist.list);
  const [ask, setAsk] = useState("");
  const name = target ? the(target.name) : "your place";
  const best = useMemo(() => {
    const m = new Map<number, RouteRow>();
    for (const r of d.routes ?? []) if (r.eligible >= MIN_EVIDENCE && (!m.has(r.id) || m.get(r.id)!.q < r.q)) m.set(r.id, r);
    return [...m.values()].sort((a, b) => b.q - a.q);
  }, [d.routes]);
  /** the place that sent the most species here in the learning decade, all groups together */
  const source = useMemo(() => {
    const m = new Map<number, { name: string; moved: number }>();
    for (const r of d.routes ?? []) m.set(r.id, { name: r.name, moved: (m.get(r.id)?.moved ?? 0) + r.moved });
    return [...m.values()].sort((a, b) => b.moved - a.moved)[0];
  }, [d.routes]);
  const top = shown?.[0];
  /** the places the listed species would ride in from, heaviest first (the same routes the start page's globe draws) */
  const fromNames = q.routes.slice(0, 3).map((r) => places?.find((p) => p.id === r.from)?.name).filter((n): n is string => !!n).map(the);
  const mine = short.filter((s) => s.place_id === id);
  // the site's pulse counts this place's list once it is on screen (lib/pulse.ts: anonymous, once a day per place)
  const onScreen = target != null && !!shown?.length;
  useEffect(() => {
    if (onScreen && target) countList(target.id);
  }, [onScreen, target]);

  const share = async () => {
    if (id == null) return;
    // a link whose preview shows this place's own list, and which opens it (lib/share-page.ts)
    const url = `${location.origin}${sharePath(id)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ body: `Link copied. It opens ${name}'s list.` });
    } catch {
      toast({ body: url, type: "error" });
    }
  };
  const csv = () => {
    if (!shown || !live) return;
    download(`stowaway-${(target?.name ?? "place").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-today.csv`, watchListCsv({ place: target?.name ?? "place", asOf: "today", group: "All species", rows: shown, url: `${location.origin}/watch?place=${id}&year=${TODAY}&group=all` }));
  };
  const suggestions = [`What should ${name} watch for next?`, top ? `Why is ${top.common ? `the ${top.common}` : top.name} on ${name}'s list?` : null, `Which plants could reach ${name}?`].filter(Boolean) as string[];

  const stat = (label: ReactNode, value: ReactNode, note: ReactNode, extra?: ReactNode) => (
    <Card>
      <div className="tile">
        <Text type="supporting" color="secondary">{label}</Text>
        <span className="tile-n">{value}</span>
        {extra}
        <Text type="supporting" color="secondary">{note}</Text>
      </div>
    </Card>
  );

  return (
    <AppPage
      title={target ? target.name : <Skeleton height={34} width={220} />}
      description={<>What could turn up in {name} next, and where it would come from. Built from every first record up to 2023.</>}
      actions={
        <>
          <Button label="Copy link" icon={<Icon icon={LinkIcon} size="sm" />} onClick={() => void share()} isDisabled={id == null} />
          <Button label="CSV" tooltip={live ? "Download this list as a CSV file" : "Ready when the graph is"} icon={<Icon icon={Download} size="sm" />} onClick={csv} isDisabled={!live} />
          <Button variant="primary" label="Open the full list" href={`/watch?place=${id}&year=${TODAY}&group=all`} />
        </>
      }
    >
      <VStack gap={6} padding={4} className="stagger">
        <Guide
          id="dashboard"
          title={`What you're looking at: ${name}'s overview`}
          action={<><Button size="sm" label="Open the map" href="/map" /><Button size="sm" variant="ghost" label="How to read a list" href="/docs/guide" /></>}
        >
          <Text type="body">The list shows the foreign species most likely to be recorded in {name} next, most likely first. None of them is recorded here yet. The map shows where they would come from: the darker a country, the more species have moved from there to {name} before.</Text>
        </Guide>

        <div className="dash-hero">
          <Card>
            <div className="hero-answer">
              <div className="hero-glow" aria-hidden="true" />
              <Heading level={4} accessibilityLevel={2}>In short</Heading>
              {top ? (
                <div className="summary">
                  <p className="hero-kicker">The species most likely to be recorded in {name} next</p>
                  <p className="hero-name">
                    <span className="hero-name-main"><Named r={top} /></span>
                    <GroupToken group={top.group} fine={top.fine} />
                  </p>
                  {top.common && <p className="hero-sci"><i>{top.name}</i></p>}
                  {/* the name shows at once, from the sealed forecast; where the list comes from waits for the graph */}
                  {!(d.routes && live) ? (
                    <VStack gap={2}><Skeleton height={16} width="86%" /><Skeleton height={16} width="64%" index={1} /></VStack>
                  ) : (
                  <ul className="hero-facts">
                    <li>
                      <Icon icon={RouteIcon} size="sm" color="inherit" />
                      <span>{fromNames.length > 0 ? <>Most of the list would come by <Term k="route">routes</Term> from <b>{fromNames.join(", ").replace(/, ([^,]*)$/, " and $1")}</b>.</> : <>Too few records have been published for {name} to learn strong routes into it.</>}</span>
                    </li>
                    {d.near != null && d.near > 0 && (
                      <li>
                        <Icon icon={Pin} size="sm" color="inherit" />
                        <span><b>{d.near.toLocaleString()}</b> more foreign species are already recorded within 800 km.</span>
                      </li>
                    )}
                  </ul>
                  )}
                  <HStack gap={2} wrap="wrap">
                    <Button size="sm" variant="primary" label={`Why ${top.common ? `the ${top.common}` : top.name}?`} href={`/ask?q=${encodeURIComponent(`Why is ${top.common ? `the ${top.common}` : top.name} on ${name}'s list?`)}`} />
                    <Button size="sm" label="Follow it" href={`/species?taxon=${top.id}&year=${TODAY}`} />
                  </HStack>
                </div>
              ) : (
                <VStack gap={3}>
                  <Skeleton height={14} width="62%" />
                  <Skeleton height={34} width="48%" index={1} />
                  <Skeleton height={16} width="88%" index={2} />
                  <Skeleton height={16} width="70%" index={3} />
                </VStack>
              )}
            </div>
          </Card>

          <div className="track-card">
            <Card>
              <VStack gap={2}>
                <HStack gap={1} vAlign="center"><Text type="supporting" color="secondary">Last time, here</Text><Tip k="backtest" /></HStack>
                {d.track == null ? (
                  <VStack gap={3}><Skeleton height={30} width={100} /><Skeleton height={30} width={200} index={1} /><Skeleton height={16} width="80%" index={2} /></VStack>
                ) : d.track === "none" ? (
                  <Text type="body">Too few records here in 2000 to make a list then, so there is nothing to check yet.</Text>
                ) : (
                  <>
                    <span className="tile-n"><CountUp to={d.track.hits} /> <span className="tile-unit">of {d.track.of}</span></span>
                    <Squares filled={d.track.hits} of={d.track.of} label={`${d.track.hits} of ${d.track.of} species on ${name}'s list from 2000 were recorded by 2010`} />
                    <Text type="supporting" color="secondary">We made {name}'s list from the records up to 2000. {d.track.hits} of its {d.track.of} species were recorded here by 2010 (green). {d.track.hits <= 2 ? "Lists for places with few records miss more often." : "Most names still miss."}</Text>
                    <div><Button size="sm" label="See that list, checked" href={`/watch?place=${id}&year=2000&group=all&reveal=1`} /></div>
                  </>
                )}
              </VStack>
            </Card>
          </div>
        </div>

        <Grid columns={{ minWidth: 240, max: 3, repeat: "fit" }} gap={4}>
          {stat(
            <>In the top {shown?.length || 10}</>,
            shown?.length ? <><CountUp to={shown.length} /> <span className="tile-unit">species</span></> : <Skeleton height={30} width={110} />,
            shown?.length ? mix(shown) : "",
            shown?.length ? <Mix rows={shown} /> : null,
          )}
          {stat(<>Biggest <Term k="source">source</Term></>, !d.routes ? <Skeleton height={30} width={140} /> : source && source.moved > 0 ? source.name : "None yet", !d.routes ? "" : source && source.moved > 0 ? `${source.moved} species moved here, 2001 to 2010` : "No single place sent species here in 2001 to 2010")}
          {stat(<Term k="nearby">Within 800 km</Term>, d.near == null ? <Skeleton height={30} width={80} /> : <CountUp to={d.near} />, "species close by, not yet here")}
        </Grid>

        <Grid columns={{ minWidth: 380, max: 2, repeat: "fit" }} gap={4}>
          <Card padding={0}>
            <VStack gap={0}>
              <HStack hAlign="between" vAlign="center" padding={4}>
                <HStack gap={1} vAlign="center"><Heading level={4} accessibilityLevel={2}>Top {shown?.length || SHOW / 2} to watch</Heading><Tip k="watchlist" /></HStack>
                <span className={live ? "live-state on" : "live-state"}>
                  <HStack gap={1.5} vAlign="center">
                    <StatusDot variant={live ? "success" : "neutral"} label={live ? "Live" : "Sealed"} />
                    <Text type="supporting" color="secondary">{live ? "Live from Relate" : "Sealed forecast"}</Text>
                  </HStack>
                </span>
              </HStack>
              <Divider />
              {!shown ? (
                <VStack gap={2} padding={4}>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={44} index={i} />)}</VStack>
              ) : shown.length === 0 ? (
                <EmptyState title="Too few records here" description={`Too few first records have been published for ${name} to learn routes into it. That means fewer records, not less risk. Try a neighbour in the sidebar.`} icon={<Pip mood="curious" size={64} />} />
              ) : (
                <div className="mini-list">
                  <List hasDividers>
                    {shown.map((r, i) => (
                      <ListItem
                        key={r.id}
                        itemKey={r.id}
                        align="first-line"
                        startContent={<Text type="body" color="secondary" hasTabularNumbers>{i + 1}</Text>}
                        label={<Named r={r} />}
                        description={
                          <VStack gap={0.5}>
                            <Text type="supporting" color="secondary">{r.common && <i>{r.name}</i>}{r.common ? ", " : ""}{(r.fine || GROUP_NAME[r.group]).toLowerCase()}</Text>
                            {fromWhere(r) && <span className="mini-why"><Text type="supporting">{fromWhere(r)}</Text></span>}
                          </VStack>
                        }
                        endContent={
                          <HStack gap={1} vAlign="center">
                            <Button size="sm" variant="ghost" label={`Ask why ${r.common ?? r.name} is on the list`} href={`/ask?q=${encodeURIComponent(`Why is ${r.common ? `the ${r.common}` : r.name} on ${name}'s list?`)}`}>Why?</Button>
                            {id != null && <ShortlistButton compact row={r} place={id} placeName={target?.name ?? String(id)} year={TODAY} />}
                          </HStack>
                        }
                      />
                    ))}
                  </List>
                </div>
              )}
              {!!shown?.length && target && <FeedbackLink place={target.name} year={TODAY} group={null} padded />}
            </VStack>
          </Card>

          <VStack gap={4}>
            <Card padding={0}>
              <VStack gap={0}>
                <HStack hAlign="between" vAlign="center" padding={4}>
                  <Heading level={4} accessibilityLevel={2}>Where they would come from</Heading>
                  <Link href="/map">Open the map</Link>
                </HStack>
                <CountryMap
                  places={places}
                  target={id}
                  routes={best.map((r) => ({ from: r.id, q: r.q }))}
                  arcs={10}
                  onPick={(p) => nav(`/map?from=${p}`)}
                  label={target ? `Map of the routes into ${name}${fromNames.length ? `. Most of the list would come from ${fromNames.join(", ")}` : ""}. The list of species beside it says the same in words.` : "World map"}
                />
              </VStack>
            </Card>

            <Card>
              <VStack gap={3}>
                <Heading level={4} accessibilityLevel={2}>Ask about {name}</Heading>
                <form onSubmit={(e) => { e.preventDefault(); if (ask.trim()) nav(`/ask?q=${encodeURIComponent(ask.trim())}`); }}>
                  <HStack gap={2} vAlign="end">
                    <StackItem size="fill">
                      <TextInput label="Your question" isLabelHidden value={ask} onChange={setAsk} placeholder={`Ask anything about ${name}`} width="100%" />
                    </StackItem>
                    <Button type="submit" variant="primary" label="Ask" isDisabled={!ask.trim()} />
                  </HStack>
                </form>
                <HStack gap={2} wrap="wrap">
                  {suggestions.map((s) => <Token key={s} label={s} href={`/ask?q=${encodeURIComponent(s)}`} />)}
                </HStack>
              </VStack>
            </Card>

            <Card>
              <VStack gap={3}>
                <HStack hAlign="between" vAlign="center">
                  <Heading level={4} accessibilityLevel={2}>Your shortlist</Heading>
                  <Link href="/shortlist">{short.length ? `All ${short.length}` : "Open"}</Link>
                </HStack>
                {mine.length === 0 ? (
                  <Text type="body" color="secondary">Nothing saved for {name} yet. Press the bookmark beside a species to keep it here.</Text>
                ) : (
                  <List density="compact">
                    {mine.slice(0, 4).map((s) => <ListItem key={s.species_id} label={s.common ?? <i>{s.name}</i>} description={s.common ? <i>{s.name}</i> : undefined} />)}
                  </List>
                )}
              </VStack>
            </Card>
          </VStack>
        </Grid>

        <SeenOne />
      </VStack>
    </AppPage>
  );
}
