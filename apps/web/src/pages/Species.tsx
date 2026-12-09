import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { List, ListItem } from "@astryxdesign/core/List";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { Typeahead } from "@astryxdesign/core/Typeahead";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useAnswer, useEngine } from "../engine/client";
import type { QueryResult, SearchRow, WhereRow } from "../engine/types";
import { usePlaces } from "../lib/data";
import { useHome } from "../lib/place";
import { speciesView } from "../lib/views";
import { warmAround } from "../lib/warm";
import { the } from "../lib/names";
import { toFulltext } from "../lib/search";
import { AppPage } from "../ui/app/AppPage";
import { RoutesTable } from "../ui/app/RoutesTable";
import { Compare, fromLine, GroupToken, Outcome } from "../ui/app/SpeciesList";
import { YearControl } from "../ui/controls";
import { CountryMap, type MapMark } from "../ui/CountryMap";
import { Layers, Pin } from "../ui/icons";
import { A, Loader } from "../ui/kit";
import { Guide } from "../ui/pip/Guide";
import { QueryStrip } from "../ui/query";
import { SeenOne } from "../ui/SeenOne";

const SHOW = 20;
const TIGER_MOSQUITO = 6178; // Aedes albopictus: reached 17 new places between 2001 and 2010

type Item = { id: string; label: string; row: SearchRow };
type Arrival = { id: number; name: string; arrived: number };

const STARTERS = ["Aedes albopictus", "Harmonia axyridis", "Lantana camara", "Halyomorpha halys", "Vespa velutina", "Bemisia tabaci"];

/** Everyday name first, as on every list: "Wild sage (Lantana camara)". */
const label = (row: SearchRow) => (row.common ? `${row.common} (${row.name})` : row.name);

/** The full-text score favours names that repeat the word (hybrids, cultivars). A species recorded in many
 *  places is the one people mean, so the score is weighed by how far each species has spread. */
const useful = (row: SearchRow) => row.score * Math.log2(2 + row.places);

async function find(text: string, limit: number): Promise<Item[]> {
  const r = await engine.query<SearchRow>("search_species", { text, limit: limit * 3 });
  return [...r.rows].sort((a, b) => useful(b) - useful(a)).slice(0, limit).map((row) => ({ id: String(row.id), label: label(row), row }));
}

const source = {
  /** Shown on focus, before anything is typed: a few species with well-known stories. */
  async bootstrap(): Promise<Item[]> {
    const lists = await Promise.all(STARTERS.map((name) => find(name.replace(" ", " AND "), 1)));
    return lists.flat();
  },
  async search(query: string): Promise<Item[]> {
    const text = toFulltext(query);
    return text ? find(text, 12) : [];
  },
};

/** The place picked on each species' list in this visit, so coming back keeps it. */
const picked = new Map<string, number>();

export function Species() {
  const places = usePlaces();
  const home = useHome();
  const { info } = useEngine();
  const [sp, setSp] = useSearchParams();
  const wantTaxon = Number(sp.get("taxon") ?? TIGER_MOSQUITO);
  const wantYear = Number(sp.get("year") ?? 2000);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(sp);
    next.set(k, v);
    setSp(next, { replace: true });
  };

  // The species on screen (lib/views.ts): kept for the visit, so one seen before draws at once; a new one keeps the
  // last answer up (dimmed, marked busy) until its own arrives, and the page describes the answer it shows.
  const ask = { taxon: wantTaxon, year: wantYear };
  const a = useAnswer(info ? `${wantTaxon} ${wantYear}` : null, () => speciesView.get(ask), () => speciesView.peek(ask));
  const taxon = a.data?.taxon ?? wantTaxon;
  const year = a.data?.year ?? wantYear;
  const today = year === 2023;
  const card = a.data?.card ?? null;
  const rows = a.data?.rows ?? null;
  const result = a.data?.result ?? null;
  const shownKey = `${taxon} ${year}`;
  const [actionError, setError] = useState<string | null>(null);
  const error = a.error ?? actionError;
  const [, setPickedOne] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [revealed, setReveal] = useState<{ key: string; rows: Arrival[]; result: QueryResult } | null>(null);
  const reveal = revealed?.key === shownKey ? revealed : null;
  const [revealing, setRevealing] = useState(false);
  const firstShown = rows != null;
  useEffect(() => {
    if (firstShown) warmAround(home.id);
  }, [firstShown, home.id]);

  async function doReveal() {
    setRevealing(true);
    try {
      const r = await engine.query<Arrival>("arrivals_of", { taxon, asOf: year });
      setReveal({ key: shownKey, rows: r.rows, result: r as unknown as QueryResult });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRevealing(false);
    }
  }

  const top = useMemo(() => (rows ?? []).slice(0, SHOW), [rows]);
  const arrivedAt = useMemo(() => new Map((reveal?.rows ?? []).map((a) => [a.id, a.arrived])), [reveal]);
  const hits = top.filter((r) => arrivedAt.has(r.id)).length;
  const rankOf = useMemo(() => new Map((rows ?? []).map((r, i) => [r.id, i + 1])), [rows]);
  const missed = (reveal?.rows ?? []).filter((a) => !top.some((r) => r.id === a.id));

  if (!info || !places)
    return (
      <AppPage title="Follow one species" description="Search appears as soon as Relate has built the graph in this tab.">
        <VStack padding={4}><Loader title="Preparing the species search" /></VStack>
      </AppPage>
    );

  // the place picked on this species' list before, else the top one
  const selected = picked.get(shownKey) ?? top[0]?.id ?? null;
  const sel = top.find((r) => r.id === selected) ?? null;
  const max = top[0]?.score ?? 1;
  const marks: MapMark[] = [
    ...(card?.places ?? []).map((id) => ({ id, kind: "here" as const })),
    ...top.filter((r) => !arrivedAt.has(r.id)).map((r) => ({ id: r.id, kind: "cand" as const, label: `${r.name}: #${rankOf.get(r.id)}` })),
    ...(reveal?.rows ?? []).map((a) => ({ id: a.id, kind: (top.some((r) => r.id === a.id) ? "hit" : "miss") as MapMark["kind"], label: `${a.name}: arrived ${a.arrived}` })),
  ];
  const named = card ? (card.common ? `the ${card.common}` : card.name) : "this species";
  const homeName = home.id != null ? places.find((p) => p.id === home.id)?.name : undefined;
  const pick = (id: number) => {
    picked.set(shownKey, id);
    setPickedOne((n) => n + 1);
    setSheet(true);
  };

  const controls = (
    <Grid columns={{ minWidth: 300 }} gap={4}>
      <Typeahead<Item>
        label="Species"
        placeholder="Scientific or common name"
        description="Try tiger mosquito, lantana or Harmonia"
        startIcon="search"
        searchSource={source}
        value={null}
        onChange={(item) => item && set("taxon", item.id)}
        hasClear={false}
        hasEntriesOnFocus
        maxMenuItems={12}
        width="100%"
      />
      <YearControl value={wantYear} onChange={(y) => set("year", String(y))} />
    </Grid>
  );
  const actions = (
    <>
      {!today && <Button variant="primary" label={reveal ? "Revealed" : `Reveal ${year + 1} to ${year + 10}`} icon={<Icon icon={Layers} />} isLoading={revealing} isDisabled={!top.length || !!reveal} onClick={doReveal} />}
      {card?.gbifKey && <Button label="GBIF page" href={`https://www.gbif.org/species/${card.gbifKey}`} target="_blank" rel="noopener noreferrer" />}
    </>
  );

  return (
    <AppPage
      busy={a.stale ? (wantTaxon !== taxon ? "Opening the species" : "Ranking the places") : undefined}
      title={card ? <span className={`sp-title${card.common ? "" : " sci"}`}>{card.common ?? card.name}</span> : "Follow one species"}
      description={
        card ? (
          <>
            <GroupToken group={card.group} fine={card.fine} />{" "}
            {card.common && <><i className="sp-latin">{card.name}</i>. </>}
            {card.spread > 0 ? <>Recorded as a foreign species in {card.spread} {card.spread === 1 ? "place" : "places"} by {today ? "today" : year}, the first in {card.firstSeen}. Where will it be recorded next?</> : <>Not recorded anywhere as a foreign species by {year}. Pick a later year.</>}
          </>
        ) : "One species, every place: where it is recorded already, and where it is most likely to be recorded next."
      }
      context={[
        { icon: "calendar", label: today ? "Today's routes, learned from 2001 to 2010" : `As of the end of ${year}: nothing after it is used` },
        // the visitor's own place on this species' list: the first thing someone following a species asks
        !!(card && rows && homeName) && {
          icon: Pin,
          label: card.places?.includes(home.id!) ? `Already recorded in ${homeName}` : rankOf.has(home.id!) ? `${homeName}: number ${rankOf.get(home.id!)} of the ${rows.length} places ranked` : `${homeName}: not among the ${rows.length} places ranked`,
        },
      ]}
      actions={actions}
      controls={controls}
      panel={{
        label: sel ? `Routes into ${the(sel.name)}` : "Details",
        content: <PlaceDetail sel={sel} rank={sel ? rankOf.get(sel.id) ?? 0 : 0} named={named} year={year} group={card?.group ?? "all"} />,
        isOpen: sheet && !!sel,
        onClose: () => setSheet(false),
      }}
    >
      <VStack gap={0}>
        <VStack gap={4} padding={4}>
          <Guide id="species" mood="searching" title="Look up any species">
            <Text type="body">Type a name, everyday or scientific. The map shows where the species has been recorded and the places its routes point to next; the list says when it first arrived in each place.</Text>
          </Guide>
          {error && <Banner status="error" title="The query failed" description={error} />}
          <Card padding={0}>
            <CountryMap
              places={places}
              target={sel?.id ?? null}
              routes={sel ? [...sel.via].sort((a, b) => b.q - a.q).slice(0, 12).map((v) => ({ from: v.placeId, q: v.q })) : []}
              marks={marks}
              onPick={(id) => top.some((r) => r.id === id) && pick(id)}
              label={card ? `Where ${named} is, and where it is likely to be recorded next` : "World map"}
            />
          </Card>
          <VStack gap={1}>
            <Heading level={2}>Most likely next places</Heading>
            <Text type="supporting" color="secondary">
              {today ? "Today's list can't be checked until its ten years have passed. It uses routes learned from 2001 to 2010." : `Ranked with records up to ${year}. Reveal opens the ten years that followed.`}
            </Text>
          </VStack>
          {/* the caveat sits with the ranking it is about, before the rows, not under twenty of them (DESIGN.md principle 5) */}
          <Banner status="warning" title="A weaker view than the watch list" description={<>This was not part of the registered test, and it is only a little better than ranking places by how many neighbours already have the species. Routes are pruned for one place's watch list, so arrivals in places with no kept route are missed. <A href="/docs/robustness" color="inherit" hasUnderline>The numbers</A>.</>} />
        </VStack>

        {reveal && card && (
          <Section dividers={["top"]} padding={4}>
            <VStack gap={2}>
              <Text type="large">From {year + 1} to {year + 10}, {named} was first recorded in <b>{reveal.rows.length}</b> new {reveal.rows.length === 1 ? "place" : "places"}. <b>{hits}</b> of them {hits === 1 ? "was" : "were"} in the top {SHOW} here.</Text>
              {missed.length > 0 && (
                <Text type="supporting" color="secondary">
                  Not in the top {SHOW}: {missed.map((a) => `${a.name} ${a.arrived}${rankOf.has(a.id) ? ` (ranked ${rankOf.get(a.id)})` : " (no route into it)"}`).join(", ")}.
                </Text>
              )}
            </VStack>
          </Section>
        )}

        <Divider />
        {!rows ? (
          <VStack gap={2} padding={4}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={64} index={i} />)}</VStack>
        ) : top.length === 0 ? (
          <EmptyState title="No candidates" description="None of the places this species is in has a kept route to a place it hasn't reached." />
        ) : (
          <div className="species-list">
            <List hasDividers density="spacious">
              {top.map((r, i) => (
                <ListItem
                  key={r.id}
                  itemKey={r.id}
                  isSelected={selected === r.id}
                  onClick={() => pick(r.id)}
                  align="first-line"
                  startContent={<span className={i < 3 ? "rank top" : "rank"}>{i + 1}</span>}
                  label={r.name}
                  description={
                    <VStack gap={1}>
                      <Text type="supporting" color="secondary">{r.subregion}</Text>
                      <Text type="supporting">Would come from {fromLine(r)}</Text>
                    </VStack>
                  }
                  endContent={reveal ? <Outcome year={arrivedAt.get(r.id) ?? null} by={year + 10} /> : <Compare score={r.score} max={max} rank={i + 1} />}
                />
              ))}
            </List>
          </div>
        )}

        <VStack gap={4} padding={4}>
          {card && <SeenOne name={card.common ?? card.name} />}
          <QueryStrip result={result} />
          {reveal && <QueryStrip result={reveal.result} />}
        </VStack>
      </VStack>
    </AppPage>
  );
}

/** The panel for one place on a species' list: the routes into it, and where to go from here. */
function PlaceDetail({ sel, rank, named, year, group }: { sel: WhereRow | null; rank: number; named: string; year: number; group: string }) {
  if (!sel) return <EmptyState title="Pick a place" description="The routes into it open here." isCompact headingLevel={2} />;
  const place = the(sel.name);
  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Text type="supporting" color="secondary">Number {rank}, {sel.subregion}</Text>
        <Heading level={2}>{sel.name}</Heading>
      </VStack>
      <Text type="body">
        {named.charAt(0).toUpperCase() + named.slice(1)} is already in {sel.via.length} {sel.via.length === 1 ? "place" : "places"} with a route into {place}. The number beside each is roughly how many of every 100 species found there, and not yet in {place}, were first recorded in {place} in the ten years its routes were learned from.
      </Text>
      <RoutesTable via={sel.via} limit={8} />
      <HStack gap={2} wrap="wrap">
        <Button size="sm" label={`${place.charAt(0).toUpperCase() + place.slice(1)}'s watch list`} href={`/watch?place=${sel.id}&year=${year}&group=${group}`} />
        <Button size="sm" variant="ghost" label="Routes into it" href={`/routes?place=${sel.id}&year=${year}`} />
      </HStack>
    </VStack>
  );
}
