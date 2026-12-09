// The panel beside a watch list, from Astryx parts: one species, why the routes put it there (a table of
// routes, strengths in every 100), its journey a line per year, a what-if, and species that spread like it.
// Everyday name first. On a phone the same content opens in a bottom sheet (ui/app/AppPage.tsx).
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useAnswer } from "../engine/client";
import type { WatchRow } from "../engine/types";
import type { PlaceRow } from "../lib/data";
import { fewNote, griisChecklist, onGriis } from "../lib/lists";
import { the } from "../lib/names";
import { RoutesTable } from "./app/RoutesTable";
import { GroupToken } from "./app/SpeciesList";
import { CountryMap } from "./CountryMap";
import { ShortlistButton } from "./ShortlistButton";
import { Tip } from "./Term";
import { Pending } from "./kit";

type Stop = { id: number; name: string; year: number };
type Similar = { id: number; name: string; similarity: number; goneWhereThisHasNot: string[] };

/** The places a species reached, a line per year: "2008: Canary Islands, France and Italy". */
export function journeyByYear(stops: Stop[]): { year: number; places: string[] }[] {
  const out: { year: number; places: string[] }[] = [];
  for (const s of [...stops].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name))) {
    const last = out[out.length - 1];
    if (last && last.year === s.year) last.places.push(s.name);
    else out.push({ year: s.year, places: [s.name] });
  }
  return out;
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function WatchDetail({ row, rank, places, place, year, group, few }: {
  row: WatchRow | null;
  rank: number;
  places: PlaceRow[];
  place: number;
  year: number;
  group: string | null;
  /** Today's lists: GBIF records of this species in the country, when there are a few (1 to 9) */
  few?: number;
}) {
  const [whatAt, setWhatAt] = useState<string | null>(null);
  const [what, setWhat] = useState<{ rank: number | null; ms: number } | null>(null);
  // kept for the visit: a species looked at before opens at once (another species' answer is never shown for it)
  const journey = useAnswer(row ? `${row.id}` : null, () => engine.query<Stop>("species_path", { id: row!.id }), () => (row ? engine.peek<Stop>("species_path", { id: row.id }) : undefined));
  const path = journey.stale ? null : (journey.data?.rows ?? null);
  // spread profiles use every record up to 2023, so they would leak the future into a past capsule
  const like = useAnswer(
    row && year === 2023 ? `${row.id}` : null,
    () => engine.genome().then(() => engine.query<Similar>("spreads_like", { id: row!.id, limit: 6 })),
    () => (row ? engine.peek<Similar>("spreads_like", { id: row.id, limit: 6 }) : undefined),
  );
  const similar = like.stale ? null : like.error ? [] : (like.data?.rows ?? null);

  useEffect(() => {
    setWhat(null);
    setWhatAt(null);
  }, [row, year]);

  if (!row) return <EmptyState title="Pick a species" description="Its routes, its journey and a what-if open here." isCompact headingLevel={2} />;
  const placeName = places.find((p) => p.id === place)?.name ?? "this place";
  const inPlace = the(placeName);
  const arcs = [...row.via].sort((a, b) => b.q - a.q).slice(0, 14).map((v) => ({ from: v.placeId, q: v.q }));
  const before = path?.filter((p) => p.year <= year) ?? [];
  const after = path?.filter((p) => p.year > year) ?? [];
  const years = journeyByYear(before);
  // eight years of stops, or all of them when only one more would be left over
  const shown = years.length <= 9 ? years.length : 8;
  const rest = years.slice(shown).reduce((n, y) => n + y.places.length, 0);
  const candidates = places.filter((p) => p.id !== place && !before.some((b) => b.id === p.id));
  const learned = year === 2023 ? [2001, 2010] : [year - 9, year];
  const name = row.common ?? row.name;

  async function runWhatIf(at: string) {
    setWhatAt(at);
    setWhat(null);
    const r = await engine.query<{ ranked: { id: number }[] }>("whatif", { taxon: row!.id, at: Number(at), place, asOf: year, limit: 200 });
    const ranked = r.rows[0]?.ranked ?? [];
    const idx = ranked.findIndex((x) => x.id === row!.id);
    setWhat({ rank: idx >= 0 ? idx + 1 : null, ms: r.ms });
  }

  return (
    <VStack gap={6}>
      <VStack gap={3}>
        <VStack gap={1}>
          <Text type="supporting" color="secondary">{rank > 0 ? `Number ${rank} on the list` : "Set aside"}</Text>
          <Heading level={2}>{row.common ?? <i>{row.name}</i>}</Heading>
          {row.common && <Text type="body" color="secondary"><i>{row.name}</i></Text>}
        </VStack>
        <MetadataList>
          <MetadataListItem label="Group"><GroupToken group={row.group} fine={row.fine} /></MetadataListItem>
          <MetadataListItem label="Recorded in">{row.spread} {row.spread === 1 ? "place" : "places"} by {year === 2023 ? "today" : year}</MetadataListItem>
          <MetadataListItem label="First record">{row.firstSeen}</MetadataListItem>
          {year === 2023 && onGriis(place, row.id) && griisChecklist(place) ? <MetadataListItem label="GRIIS"><a href={griisChecklist(place)!.url} target="_blank" rel="noreferrer">On the {placeName} GRIIS checklist</a>, so it counts as already present.</MetadataListItem> : null}
          {few ? <MetadataListItem label="GBIF"><span className="gbif-few">{fewNote(few)}</span></MetadataListItem> : null}
        </MetadataList>
        <HStack gap={2} wrap="wrap">
          <ShortlistButton row={row} place={place} placeName={placeName} year={year} />
          <Button size="sm" label="Where it could go next" href={`/species?taxon=${row.id}&year=${year}`} />
          <Button size="sm" variant="ghost" label="Ask why" href={`/ask?q=${encodeURIComponent(`Why is ${row.common ? `the ${row.common}` : row.name} on ${inPlace}'s list${year === 2023 ? "" : ` in ${year}`}?`)}`} />
          {row.gbifKey && <Button size="sm" variant="ghost" label="Open in GBIF" href={`https://www.gbif.org/species/${row.gbifKey}`} target="_blank" rel="noopener noreferrer" />}
        </HStack>
      </VStack>

      <Card padding={0}>
        <CountryMap places={places} target={place} routes={arcs} label={`Map of the places ${name} would ride in from`} />
      </Card>

      <Collapsible trigger={<Heading level={4} accessibilityLevel={3}>Why it is on the list</Heading>}>
        <VStack gap={3}>
          <Text type="body">
            It is already in {row.via.length} {row.via.length === 1 ? "place" : "places"} with a route into {inPlace}. For each, the number is roughly how many of every 100 species found there (and not yet in {inPlace}) were first recorded in {inPlace} from {learned[0]} to {learned[1]}.
          </Text>
          <RoutesTable via={row.via} />
          <Text type="supporting" color="secondary">
            Each route is a separate chance; together they give its score, {row.score.toFixed(3)} <Tip k="score" />
          </Text>
        </VStack>
      </Collapsible>

      <Collapsible trigger={<Heading level={4} accessibilityLevel={3}>Its journey so far</Heading>}>
        {!path ? <Pending height={40} /> : (
          <VStack gap={2}>
            <MetadataList label={{ width: 56 }}>
              {years.slice(0, shown).map((y) => (
                <MetadataListItem key={y.year} label={String(y.year)}>{list(y.places)}</MetadataListItem>
              ))}
            </MetadataList>
            {(rest > 0 || after.length > 0) && (
              <Text type="supporting" color="secondary">
                {rest > 0 && <>Then {rest} more {rest === 1 ? "place" : "places"}. </>}
                {after.length > 0 && <>{after.length} later {after.length === 1 ? "record stays" : "records stay"} hidden until Reveal.</>}
              </Text>
            )}
          </VStack>
        )}
      </Collapsible>

      <Collapsible trigger={<Heading level={4} accessibilityLevel={3}>What if it turns up somewhere new?</Heading>}>
        <VStack gap={2}>
          <Selector
            label="Suppose it is found in"
            placeholder="Pick a place"
            options={candidates.map((p) => ({ value: String(p.id), label: p.name }))}
            value={whatAt ?? undefined}
            onChange={(v) => v && runWhatIf(v)}
            hasSearch
            width="100%"
          />
          {what && (
            <Text type="body">
              <b>It would rank {what.rank ? `number ${what.rank}` : "outside the top 200"}</b>{rank > 0 ? ` (now number ${rank})` : ""}{group ? ` among ${group}` : ""}. The sighting was written, scored and removed inside one Relate statement ({what.ms.toFixed(0)} ms), so the graph is unchanged.
            </Text>
          )}
        </VStack>
      </Collapsible>

      <Collapsible trigger={<Heading level={4} accessibilityLevel={3}>Spreads like this one</Heading>} defaultIsOpen={false}>
        <VStack gap={2}>
          {year !== 2023 ? (
            <Text type="body">Shown for Today only: spread patterns use every record up to 2023, which would give away what happened after {year}.</Text>
          ) : !similar ? <Pending height={60} /> : similar.length === 0 ? <Text type="body">No close matches.</Text> : (
            <MetadataList>
              {similar.slice(0, 5).map((s) => (
                <MetadataListItem key={s.id} label={s.similarity.toFixed(2)}>
                  <i>{s.name}</i>{s.goneWhereThisHasNot.length > 0 && <Text type="supporting" color="secondary"> has reached {list(s.goneWhereThisHasNot.slice(0, 2))}</Text>}
                </MetadataListItem>
              ))}
            </MetadataList>
          )}
          <Text type="supporting" color="secondary">Species whose spread across the world's 12 regions looks most like this one's, found by a vector search in Relate. 1.00 would be the same pattern.</Text>
        </VStack>
      </Collapsible>
    </VStack>
  );
}
