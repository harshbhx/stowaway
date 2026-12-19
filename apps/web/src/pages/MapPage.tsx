// Map of routes: where a place's new species could come from, on real country shapes. Every place with a route
// in is shaded in one of five named classes, and the ten strongest get a line (all of them on request). A note
// says what shading is not: where species are now, or that pale places are safe. Tap a place to see, in a
// sentence, what moved from there. Beside the map: the routes in a list; under it: what is already close by,
// and the stepping-stone places.
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useAnswer, useEngine } from "../engine/client";
import type { QueryResult } from "../engine/types";
import { yearLabel } from "../lib/data";
import { useHome } from "../lib/place";
import { revealPicked } from "../lib/reveal";
import { the } from "../lib/names";
import { hasCorrectedPoint } from "../lib/mapPoint";
import { NEAR_KM } from "../lib/near";
import { fewRecords, sourceRoutes, type ListSourceRow } from "../lib/listSources";
import { AppPage } from "../ui/app/AppPage";
import { CloseRoute } from "../ui/app/CloseRoute";
import { GroupToken } from "../ui/app/SpeciesList";
import { CountryMap } from "../ui/CountryMap";
import { GroupControl, YearControl } from "../ui/controls";
import { A, NextSteps, Pending, PendingRows } from "../ui/kit";
import { Layers, Pin } from "../ui/icons";
import { in100 } from "../ui/PerHundred";
import { Guide } from "../ui/pip/Guide";
import { Term, Tip } from "../ui/Term";
import { QueryStrip } from "../ui/query";
import { REPO } from "../ui/Shell";
import { listSources, mapView, type MapRoute as RouteRow } from "../lib/views";
import { verifyLater, warmAround } from "../lib/warm";
import { provenance } from "../lib/verify";

/** Routes learned from fewer species than this are mostly prior, so the list hides them unless asked. */
const MIN_EVIDENCE = 3;

export function MapPage() {
  const { info } = useEngine();
  const home = useHome();
  const places = home.places;
  const [sp, setSp] = useSearchParams();
  const wantPlace = Number(sp.get("place") ?? home.id ?? 0) || null;
  const wantYear = Number(sp.get("year") ?? 2023);
  const group = sp.get("group") ?? "all";
  const from = sp.get("from") ? Number(sp.get("from")) : null;
  const set = (k: string, v: string | null) => {
    const n = new URLSearchParams(sp);
    if (v === null) n.delete(k);
    else n.set(k, v);
    setSp(n, { replace: true });
  };
  const [showThin, setShowThin] = useState(false);
  const [sort, setSort] = useState<"list" | "moved" | "q">("list");
  const [allArcs, setAllArcs] = useState(false);

  // The routes on screen (lib/views.ts): kept for the visit, so a place or year seen before draws at once; a new one
  // keeps the last map up (dimmed, marked busy) until its routes arrive, and the page describes the map it shows.
  const ask = wantPlace == null ? null : { place: wantPlace, year: wantYear };
  // asked at once: routes computed ahead of time show before the tab's graph is open (lib/views.ts)
  const a = useAnswer(ask ? `${ask.place} ${ask.year}` : null, () => mapView.get(ask!), () => (ask ? mapView.peek(ask) : undefined));
  const place = a.data?.place ?? wantPlace;
  const year = a.data?.year ?? wantYear;
  const routes = a.data?.routes ?? null;
  const near = a.data?.near ?? null;
  const hubs = a.data?.hubs ?? null;
  const error = a.error;
  const firstShown = routes != null;
  useEffect(() => {
    if (firstShown) warmAround(home.id);
  }, [firstShown, home.id]);

  // where the watch list comes from: each place's share of the list's score, so the map explains the list. Kept for
  // the visit (lib/views.ts); until this place's shares are in, the map and list show its routes instead
  const srcAsk = place == null ? null : { place, year, group: group === "all" ? null : group };
  const src = useAnswer(
    srcAsk ? `${srcAsk.place} ${srcAsk.year} ${srcAsk.group}` : null,
    () => listSources.get(srcAsk!).catch((): QueryResult<ListSourceRow> => ({ name: "list_sources", query: "", params: {}, rows: [], columns: [], ms: 0 })),
    () => (srcAsk ? listSources.peek(srcAsk) : undefined),
  );
  const sources = src.stale ? null : src.data;
  // another group's or year's list shown from the precomputed answers is checked live too, once the graph is open
  useEffect(() => {
    if (sources?.precomputed) verifyLater();
  }, [sources]);

  const target = places?.find((p) => p.id === place);
  const name = target ? the(target.name) : "this place";
  const rows = useMemo(() => (routes?.rows ?? []).filter((r) => group === "all" || r.group === group), [routes, group]);
  const best = useMemo(() => {
    const m = new Map<number, RouteRow>();
    for (const r of rows) if (r.eligible >= MIN_EVIDENCE || showThin) if (!m.has(r.id) || m.get(r.id)!.q < r.q) m.set(r.id, r);
    return [...m.values()].sort((a, b) => b.q - a.q);
  }, [rows, showThin]);
  const thin = rows.filter((r) => r.eligible < MIN_EVIDENCE).length;
  // the list: by the number of species that came (what most people mean by "biggest"), or by strength
  const bySource = sort === "list" && !!sources;
  const mapRoutes = useMemo(() => (bySource ? sourceRoutes(sources?.rows ?? []) : best.map((r) => ({ from: r.id, q: r.q }))), [bySource, sources, best]);
  const listed = useMemo(() => {
    if (bySource) return (sources?.rows ?? []).filter((s) => s.contribution > 0).map((s) => ({ id: s.id, name: s.name, group: "all", q: s.contribution, moved: s.species, eligible: s.moves, lat: s.lat, lon: s.lon }));
    if (sort === "q") return best;
    const m = new Map<number, RouteRow>();
    for (const r of rows) if (r.eligible >= MIN_EVIDENCE || showThin) {
      const cur = m.get(r.id);
      m.set(r.id, cur ? { ...cur, moved: cur.moved + r.moved, eligible: cur.eligible + r.eligible, q: Math.max(cur.q, r.q) } : { ...r });
    }
    return [...m.values()].sort((a, b) => b.moved - a.moved || b.q - a.q);
  }, [bySource, sources, sort, best, rows, showThin]);
  const maxMoved = Math.max(1, ...listed.map((r) => r.moved));
  const picked = from != null ? (routes?.rows ?? []).filter((r) => r.id === from && r.eligible > 0) : [];
  const pickedPlace = from != null ? places?.find((p) => p.id === from) : undefined;
  const learnFrom = year === 2023 ? 2001 : year - 9;
  const learnTo = year === 2023 ? 2010 : year;
  const maxQ = bySource ? (listed[0]?.q ?? 1) : (best[0]?.q ?? 1);

  const routeList = (
    <VStack gap={4}>
      {pickedPlace && (
        <div className="picked">
          <Card variant="muted">
            <VStack gap={3}>
              <HStack hAlign="between" vAlign="center">
                <Heading level={4} accessibilityLevel={2}>From {the(pickedPlace.name)}</Heading>
                <Button size="sm" variant="ghost" label="Close" onClick={() => set("from", null)} />
              </HStack>
              {picked.length === 0 ? (
                <Text type="body">No route from {the(pickedPlace.name)} into {name} was learned for {yearLabel(year)}: none of its species could have moved here in those years, or too few records exist.</Text>
              ) : (
                <>
                  {picked.map((r) => (
                    <HStack key={r.group} gap={2} vAlign="start">
                      <span className="no-shrink"><GroupToken group={r.group} /></span>
                      <StackItem size="fill"><Text type="body"><b>{r.moved} of {r.eligible}</b> {r.group === "other" ? "other species" : r.group} found in {the(pickedPlace.name)} but not in {name} by {learnFrom - 1} were recorded in {name} by {learnTo}.{fewRecords(r.moved) ? " Few records: this route rests on fewer than 3 species that moved." : ""}</Text></StackItem>
                    </HStack>
                  ))}
                  <CloseRoute key={`${from}-${place}-${year}-${group}`} from={pickedPlace.id} fromName={pickedPlace.name} place={place!} placeName={name} year={year} group={group === "all" ? null : group} />
                  <Collapsible defaultIsOpen={false} trigger={<Text type="body" weight="medium">Route strength, as the model scores it</Text>}>
                    <VStack gap={2}>
                      <MetadataList>
                        {picked.map((r) => <MetadataListItem key={r.group} label={r.group}>{in100(r.q)} in every 100</MetadataListItem>)}
                      </MetadataList>
                      <Text type="supporting" color="secondary">The map shades a place by how much it adds to your list: the list's score, split by the place each species is already in. The strength above is this one route's share, smoothed toward the average route; a route seen in few species can still be noisy. The <A href="/docs/model">model page</A> has the formula.</Text>
                    </VStack>
                  </Collapsible>
                </>
              )}
              <div><Button size="sm" label={`Make ${the(pickedPlace.name)} your place`} onClick={() => { home.setHome(pickedPlace.id); setSp(new URLSearchParams({ place: String(pickedPlace.id), ...(year !== 2023 ? { year: String(year) } : {}) }), { replace: true }); }} /></div>
            </VStack>
          </Card>
        </div>
      )}

      <VStack gap={2}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <HStack gap={1} vAlign="center"><Heading level={4} accessibilityLevel={2}>Routes in</Heading><Tip k="moved" /></HStack>
          <SegmentedControl label="Sort the routes by" value={sort} onChange={(v) => setSort(v === "q" ? "q" : v === "moved" ? "moved" : "list")} size="sm">
            <SegmentedControlItem value="list" label="Your list" />
            <SegmentedControlItem value="moved" label="Most species" />
            <SegmentedControlItem value="q" label="Strongest" />
          </SegmentedControl>
        </HStack>
        {!routes ? (
          <PendingRows rows={7} height={30} note={info ? `Learning the routes into ${name}` : "The routes appear here once the graph in this tab is open."} />
        ) : listed.length === 0 ? (
          <EmptyState title="No routes" description={`No routes into ${name} for this year and group.`} isCompact />
        ) : (
          <div className="route-list">
            <List hasDividers>
              {listed.slice(0, 12).map((r, i) => (
                <ListItem
                  key={r.id}
                  itemKey={r.id}
                  isSelected={from === r.id}
                  onClick={() => set("from", String(r.id))}
                  align="first-line"
                  startContent={<span className="rank">{i + 1}</span>}
                  label={r.name}
                  description={<Text type="supporting" color="secondary">{bySource ? `holds ${r.moved.toLocaleString("en")} listed species${fewRecords(r.eligible) ? " (few records)" : ""}` : sort === "q" ? `${r.group === "other" ? "other species" : r.group}: about ${in100(r.q)} in every 100${fewRecords(r.moved) ? " (few records)" : ""}` : `${r.moved.toLocaleString("en")} of ${r.eligible.toLocaleString("en")} moved${fewRecords(r.moved) ? " (few records)" : ""}`}</Text>}
                  endContent={<div className="compare"><ProgressBar label={`${r.name}, compared with number 1`} value={Math.max(3, Math.round((sort === "moved" ? r.moved / maxMoved : r.q / maxQ) * 100))} isLabelHidden /></div>}
                />
              ))}
            </List>
          </div>
        )}
        {routes && !bySource && thin > 0 && (
          <HStack gap={1} vAlign="center" wrap="wrap">
            <Text type="supporting" color="secondary">{showThin ? "Showing" : "Hiding"} {thin} routes learned from fewer than {MIN_EVIDENCE} species.</Text>
            <Button size="sm" variant="ghost" label={showThin ? "Hide them" : "Show them"} onClick={() => setShowThin((v) => !v)} />
          </HStack>
        )}
      </VStack>
    </VStack>
  );

  const askedPlace = wantPlace !== place ? places?.find((p) => p.id === wantPlace) : undefined;
  return (
    <AppPage
      source={provenance(routes as unknown as QueryResult, bySource ? (sources as unknown as QueryResult) : null)}
      busy={a.stale ? (askedPlace ? `Opening ${the(askedPlace.name)}` : `Loading ${wantYear === 2023 ? "today's" : `the ${wantYear}`} routes`) : undefined}
      title={<>Where could new species reach {target ? name : "your place"} from?</>}
      description={bySource
        ? <>The darker a country, the more it adds to the watch list for {name}: its species that are not in {name} yet, weighed by how strong each route in was in the ten years {learnFrom} to {learnTo}. Tap a country to see what moved.</>
        : <>Single routes: the darker a country, the larger the share of its species that turned up in {name} in the ten years {learnFrom} to {learnTo}. Few records make a route noisy.</>}
      context={[
        target && { icon: Pin, label: target.name },
        { icon: "calendar", label: year === 2023 ? `Today's routes, learned from ${learnFrom} to ${learnTo}` : `As of the end of ${year}: routes learned from ${learnFrom} to ${learnTo}` },
        { icon: Layers, label: group === "all" ? "All species groups" : group === "other" ? "Other species" : `${group.charAt(0).toUpperCase()}${group.slice(1)} only` },
      ]}
      controls={
        <Grid columns={{ minWidth: 300 }} gap={4}>
          <YearControl value={wantYear} onChange={(y) => set("year", String(y))} />
          <GroupControl value={group === "all" ? null : group} onChange={(g) => set("group", g)} />
        </Grid>
      }
      panel={{ label: `Routes into ${name}`, content: routeList, isOpen: false, onClose: () => {}, inlineOnNarrow: true }}
    >
      <VStack gap={4} padding={4}>
        {error && <Banner status="error" title="The query failed" description={error} />}
        <Guide id="map" title="How to read this map">
          <Text type="body">{bySource ? <>Shaded countries hold the species on the watch list for {name}; the darker, the more of the list's score they supply through their <Term k="route">routes</Term>, and the lines show the ten largest. Pale doesn't mean safe: it may just mean fewer records.</> : <>Shaded countries have sent foreign species to {name} before, and the lines show the ten strongest <Term k="route">routes</Term>. A route learned from few records can look strong by chance.</>}</Text>
        </Guide>
        <Card padding={0}>
          <div className="map-frame" aria-label={`Map of routes into ${name}`}>
            <CountryMap
              places={places}
              target={place}
              routes={mapRoutes}
              arcs={allArcs ? mapRoutes.length : 10}
              onPick={(id) => { if (id === place) return set("from", null); set("from", String(id)); revealPicked(); }}
              wheel="always"
              label={`Map of the routes into ${name}${listed.length ? `. ${bySource ? "The list comes mostly" : sort === "q" ? "Strongest" : "Most species came"} from ${listed.slice(0, 5).map((r) => r.name).join(", ")}` : ""}. The list of routes beside the map says the same in words.`}
            />
            {!routes && info && <div className="map-veil" role="status">Learning the routes into {name}</div>}
            {!info && !routes && <div className="map-veil" role="status">The routes appear when the graph is ready</div>}
          </div>
        </Card>
        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          <StackItem size="fill"><Text type="supporting" color="secondary">{bySource ? <>Shading is each country's part of the watch list's score for {name}, split by where its species already are. Switch to "Strongest" for single routes, which can be noisy when they rest on few records.</> : <>Shading shows the past: how strongly each country sent species to {name}. Single routes from few records are noisy. It is not where species are today.</>}</Text></StackItem>
          {mapRoutes.length > 10 && <Button size="sm" variant="ghost" label={allArcs ? "Show the ten strongest lines" : `Draw all ${mapRoutes.length} routes`} onClick={() => setAllArcs((v) => !v)} />}
        </HStack>

        <Grid columns={{ minWidth: 340, max: 2, repeat: "fit" }} gap={4} align="start">
          <Card>
            <VStack gap={3}>
              <HStack gap={1} vAlign="center"><Heading level={4} accessibilityLevel={2}>Already within {NEAR_KM} km</Heading><Tip k="nearby" /></HStack>
              {place != null && hasCorrectedPoint(place) ? (
                <Text type="body" color="secondary">Not shown for {name}: its stored point is off the mainland, so the distances would be wrong.</Text>
              ) : !near ? (
                <PendingRows rows={5} height={26} />
              ) : near.rows.length === 0 ? (
                <Text type="body" color="secondary">Nothing recorded within {NEAR_KM} km that isn't already here.</Text>
              ) : (
                // one row per species: its name (scientific, so in italics), where it is, and how far, set as a number
                <div className="near-list">
                  <List hasDividers density="compact">
                    {near.rows.map((r) => (
                      <ListItem
                        key={r.id}
                        label={<span className="sci">{r.name}</span>}
                        description={<Text type="supporting" color="secondary">in {the(r.near[0])}</Text>}
                        endContent={<Text type="body" hasTabularNumbers>{r.km.toLocaleString("en")} km</Text>}
                      />
                    ))}
                  </List>
                </div>
              )}
            </VStack>
          </Card>
          <Card>
            <VStack gap={3}>
              <HStack gap={1} vAlign="center"><Heading level={4} accessibilityLevel={2}>Stepping-stone places, {learnFrom} to {learnTo}</Heading><Tip k="hub" /></HStack>
              <Text type="supporting" color="secondary">The places the world's new species most often came through on their way somewhere else. A description of the past, not a warning: the early-warning effect held for 2000 but not for 1990 (<A href={`${REPO}/blob/main/results/HUBS.md`}>the check</A>).</Text>
              {!hubs ? <Pending height={120} /> : (
                <List hasDividers>
                  {hubs.rows.slice(0, 8).map((h, i) => (
                    <ListItem
                      key={h.id}
                      align="first-line"
                      startContent={<span className="rank">{i + 1}</span>}
                      label={h.name}
                      description={<Text type="supporting" color="secondary">{h.moved} species, on to {h.reach} places</Text>}
                      endContent={<div className="compare"><ProgressBar label={`${h.name}, compared with number 1`} value={Math.max(3, Math.round((h.moved / Math.max(hubs.rows[0].moved, 1)) * 100))} isLabelHidden variant="neutral" /></div>}
                    />
                  ))}
                </List>
              )}
            </VStack>
          </Card>
        </Grid>

        <QueryStrip result={routes as QueryResult | null} />

        {place != null && (
          <NextSteps
            quiet
            title={`The species these routes would bring to ${target ? target.name : "this place"}`}
            actions={
              <>
                <Button variant="primary" label="Open the watch list" href={`/watch?place=${place}&year=${year}&group=${group}`} />
                <Button variant="ghost" label="Follow one species" href="/species" />
              </>
            }
          >
            The watch list ranks them by these routes, and says for each one which places it would come from.
          </NextSteps>
        )}
      </VStack>
    </AppPage>
  );
}
