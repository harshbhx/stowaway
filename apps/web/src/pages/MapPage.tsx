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
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import type { QueryResult } from "../engine/types";
import { yearLabel } from "../lib/data";
import { useHome } from "../lib/place";
import { the } from "../lib/names";
import { AppPage } from "../ui/app/AppPage";
import { CloseRoute } from "../ui/app/CloseRoute";
import { GroupToken } from "../ui/app/SpeciesList";
import { CountryMap } from "../ui/CountryMap";
import { GroupControl, YearControl } from "../ui/controls";
import { A } from "../ui/kit";
import { in100 } from "../ui/PerHundred";
import { Guide } from "../ui/pip/Guide";
import { Term, Tip } from "../ui/Term";
import { QueryStrip } from "../ui/query";
import { REPO } from "../ui/Shell";

interface RouteRow { id: number; name: string; group: string; q: number; moved: number; eligible: number; lat: number; lon: number }
interface NearRow { id: number; name: string; group: string; km: number; near: string[] }
interface HubRow { id: number; name: string; subregion: string; moved: number; reach: number }
/** Routes learned from fewer species than this are mostly prior, so the list hides them unless asked. */
const MIN_EVIDENCE = 3;

export function MapPage() {
  const { info } = useEngine();
  const home = useHome();
  const places = home.places;
  const [sp, setSp] = useSearchParams();
  const place = Number(sp.get("place") ?? home.id ?? 0) || null;
  const year = Number(sp.get("year") ?? 2023);
  const group = sp.get("group") ?? "all";
  const from = sp.get("from") ? Number(sp.get("from")) : null;
  const set = (k: string, v: string | null) => {
    const n = new URLSearchParams(sp);
    if (v === null) n.delete(k);
    else n.set(k, v);
    setSp(n, { replace: true });
  };
  const [routes, setRoutes] = useState<QueryResult<RouteRow> | null>(null);
  const [near, setNear] = useState<QueryResult<NearRow> | null>(null);
  const [hubs, setHubs] = useState<QueryResult<HubRow> | null>(null);
  const [showThin, setShowThin] = useState(false);
  const [sort, setSort] = useState<"moved" | "q">("moved");
  const [allArcs, setAllArcs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!info || place == null) return;
    let live = true;
    setError(null);
    setRoutes(null);
    setNear(null);
    engine
      .routes(year)
      .then(() => Promise.all([
        engine.query<RouteRow>("routes_into", { place, asOf: year, limit: 400 }),
        engine.query<NearRow>("near_border", { place, asOf: year, km: 800, limit: 10 }),
        engine.query<HubRow>("hubs", { asOf: year, group: null, limit: 12 }),
      ]))
      .then(([r, n, h]) => live && (setRoutes(r), setNear(n), setHubs(h)))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [info, place, year]);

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
  const listed = useMemo(() => {
    if (sort === "q") return best;
    const m = new Map<number, RouteRow>();
    for (const r of rows) if (r.eligible >= MIN_EVIDENCE || showThin) {
      const cur = m.get(r.id);
      m.set(r.id, cur ? { ...cur, moved: cur.moved + r.moved, eligible: cur.eligible + r.eligible, q: Math.max(cur.q, r.q) } : { ...r });
    }
    return [...m.values()].sort((a, b) => b.moved - a.moved || b.q - a.q);
  }, [sort, best, rows, showThin]);
  const maxMoved = Math.max(1, ...listed.map((r) => r.moved));
  const picked = from != null ? (routes?.rows ?? []).filter((r) => r.id === from && r.eligible > 0) : [];
  const pickedPlace = from != null ? places?.find((p) => p.id === from) : undefined;
  const learnFrom = year === 2023 ? 2001 : year - 9;
  const learnTo = year === 2023 ? 2010 : year;
  const maxQ = best[0]?.q ?? 1;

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
                      <StackItem size="fill"><Text type="body"><b>{r.moved} of {r.eligible}</b> {r.group === "other" ? "other species" : r.group} found in {the(pickedPlace.name)} but not in {name} by {learnFrom - 1} were recorded in {name} by {learnTo}.</Text></StackItem>
                    </HStack>
                  ))}
                  <CloseRoute key={`${from}-${place}-${year}-${group}`} from={pickedPlace.id} fromName={pickedPlace.name} place={place!} placeName={name} year={year} group={group === "all" ? null : group} />
                  <Collapsible defaultIsOpen={false} trigger={<Text type="body" weight="medium">Route strength, as the model scores it</Text>}>
                    <VStack gap={2}>
                      <MetadataList>
                        {picked.map((r) => <MetadataListItem key={r.group} label={r.group}>{in100(r.q)} in every 100</MetadataListItem>)}
                      </MetadataList>
                      <Text type="supporting" color="secondary">The same share, smoothed toward the average route so a route seen in few species doesn't look stronger than it is. The <A href="/docs/model">model page</A> has the formula.</Text>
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
          <SegmentedControl label="Sort the routes by" value={sort} onChange={(v) => setSort(v === "q" ? "q" : "moved")} size="sm">
            <SegmentedControlItem value="moved" label="Most species" />
            <SegmentedControlItem value="q" label="Strongest" />
          </SegmentedControl>
        </HStack>
        {!routes ? (
          <VStack gap={2}>{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} height={30} index={i} />)}</VStack>
        ) : best.length === 0 ? (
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
                  startContent={<Text type="supporting" color="secondary" hasTabularNumbers>{i + 1}</Text>}
                  label={r.name}
                  description={<Text type="supporting" color="secondary">{sort === "q" ? `${r.group === "other" ? "other species" : r.group}: about ${in100(r.q)} in every 100` : `${r.moved.toLocaleString("en")} of ${r.eligible.toLocaleString("en")} moved`}</Text>}
                  endContent={<div className="compare"><ProgressBar label={`${r.name}, compared with number 1`} value={Math.max(3, Math.round((sort === "q" ? r.q / maxQ : r.moved / maxMoved) * 100))} isLabelHidden /></div>}
                />
              ))}
            </List>
          </div>
        )}
        {routes && thin > 0 && (
          <HStack gap={1} vAlign="center" wrap="wrap">
            <Text type="supporting" color="secondary">{showThin ? "Showing" : "Hiding"} {thin} routes learned from fewer than {MIN_EVIDENCE} species.</Text>
            <Button size="sm" variant="ghost" label={showThin ? "Hide them" : "Show them"} onClick={() => setShowThin((v) => !v)} />
          </HStack>
        )}
      </VStack>
    </VStack>
  );

  return (
    <AppPage
      title={<>Where could new species reach {target ? name : "your place"} from?</>}
      description={<>The darker a country, the larger the share of its species that turned up in {name} in the ten years {learnFrom} to {learnTo}. Tap a country to see what moved.</>}
      controls={
        <Grid columns={{ minWidth: 300 }} gap={4}>
          <YearControl value={year} onChange={(y) => set("year", String(y))} />
          <GroupControl value={group === "all" ? null : group} onChange={(g) => set("group", g)} />
        </Grid>
      }
      panel={{ label: `Routes into ${name}`, content: routeList, isOpen: false, onClose: () => {}, inlineOnNarrow: true }}
    >
      <VStack gap={4} padding={4}>
        {error && <Banner status="error" title="The query failed" description={error} />}
        <Guide id="map" title="How to read this map">
          <Text type="body">Shaded countries have sent foreign species to {name} before, and the lines show the ten strongest <Term k="route">routes</Term>. Pale doesn't mean safe: it may just mean fewer records.</Text>
        </Guide>
        <Card padding={0}>
          <div className="map-frame" aria-label={`Map of routes into ${name}`}>
            <CountryMap
              places={places}
              target={place}
              routes={best.map((r) => ({ from: r.id, q: r.q }))}
              arcs={allArcs ? best.length : 10}
              onPick={(id) => (id === place ? set("from", null) : set("from", String(id)))}
              wheel="always"
              label={`Map of the routes into ${name}${listed.length ? `. ${sort === "q" ? "Strongest" : "Most species came"} from ${listed.slice(0, 5).map((r) => r.name).join(", ")}` : ""}. The list of routes beside the map says the same in words.`}
            />
            {!routes && info && <div className="map-veil" role="status">Learning the routes into {name}</div>}
            {!info && <div className="map-veil" role="status">The routes appear when the graph is ready</div>}
          </div>
        </Card>
        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          <StackItem size="fill"><Text type="supporting" color="secondary">Shading shows the past: how strongly each country sent species to {name}. It is not where species are today, and a pale country is not a safe one.</Text></StackItem>
          {best.length > 10 && <Button size="sm" variant="ghost" label={allArcs ? "Show the ten strongest lines" : `Draw all ${best.length} routes`} onClick={() => setAllArcs((v) => !v)} />}
        </HStack>

        <Grid columns={{ minWidth: 340, max: 2, repeat: "fit" }} gap={4} align="start">
          <Card>
            <VStack gap={3}>
              <HStack gap={1} vAlign="center"><Heading level={4} accessibilityLevel={2}>Already within 800 km</Heading><Tip k="nearby" /></HStack>
              {!near ? (
                <VStack gap={2}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={26} index={i} />)}</VStack>
              ) : near.rows.length === 0 ? (
                <Text type="body" color="secondary">Nothing recorded within 800 km that isn't already here.</Text>
              ) : (
                <MetadataList label={{ width: 200 }}>
                  {near.rows.map((r) => <MetadataListItem key={r.id} label={r.name}>{r.km} km, in {the(r.near[0])}</MetadataListItem>)}
                </MetadataList>
              )}
            </VStack>
          </Card>
          <Card>
            <VStack gap={3}>
              <HStack gap={1} vAlign="center"><Heading level={4} accessibilityLevel={2}>Stepping-stone places, {learnFrom} to {learnTo}</Heading><Tip k="hub" /></HStack>
              <Text type="supporting" color="secondary">The places the world's new species most often came through on their way somewhere else. A description of the past, not a warning: the early-warning effect held for 2000 but not for 1990 (<A href={`${REPO}/blob/main/results/HUBS.md`}>the check</A>).</Text>
              {!hubs ? <Skeleton height={120} /> : (
                <List hasDividers>
                  {hubs.rows.slice(0, 8).map((h, i) => (
                    <ListItem
                      key={h.id}
                      startContent={<Text type="supporting" color="secondary" hasTabularNumbers>{i + 1}</Text>}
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
      </VStack>
    </AppPage>
  );
}
