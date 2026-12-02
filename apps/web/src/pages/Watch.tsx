import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import type { QueryResult, SeenRow, WatchRow } from "../engine/types";
import { GROUP_LABEL, usePlaces, yearLabel, type PlaceRow } from "../lib/data";
import { GroupControl, PlacePicker, YearControl } from "../ui/controls";
import { Layers } from "../ui/icons";
import { A, Eyebrow, Loader, Note, QueryStrip, Tally } from "../ui/kit";
import { RouteMap } from "../ui/RouteMap";
import { WatchCard } from "../ui/WatchCard";

const SHOW = 20;

type RevealState = { arrived: Map<number, number>; tally: { graph: number; size: number; neighbour: number }; result: QueryResult } | null;
type Evidence = { rows: Map<number, SeenRow>; result: QueryResult } | null;

export function Watch() {
  const places = usePlaces();
  const { info } = useEngine();
  const [sp, setSp] = useSearchParams();
  const place = Number(sp.get("place") ?? 80); // Spain: the Asian tiger mosquito story
  const year = Number(sp.get("year") ?? 2000);
  const group = sp.get("group") === "all" ? null : sp.get("group") ?? "insects";
  const today = year === 2023;
  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(sp);
    if (v === null) next.delete(k);
    else next.set(k, v);
    setSp(next, { replace: true });
  };

  const [rows, setRows] = useState<WatchRow[] | null>(null);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [reveal, setReveal] = useState<RevealState>(null);
  const [revealing, setRevealing] = useState(false);
  const [showNative, setShowNative] = useState(false);
  const [seen, setSeen] = useState<Evidence>(null);
  const [showThere, setShowThere] = useState(false);

  useEffect(() => {
    if (!info) return;
    let live = true;
    setLoading(true);
    setError(null);
    setReveal(null);
    engine
      .routes(year)
      // Today's list asks for more rows: some will turn out to be in the country already, per GBIF
      .then(() => engine.query<WatchRow>("watchlist", { place, asOf: year, limit: today ? 140 : 60, group, fine: null }))
      .then(async (r) => {
        let ev: Evidence = null;
        if (today) {
          await engine.seen();
          const s = await engine.query<SeenRow>("seen_in", { place, ids: r.rows.map((x) => x.id) });
          ev = { rows: new Map(s.rows.map((x) => [x.id, x])), result: s as unknown as QueryResult };
        }
        if (!live) return;
        setRows(r.rows);
        setSeen(ev);
        setResult(r as unknown as QueryResult);
        setSelected(r.rows.find((x) => !x.possiblyNative && !(ev?.rows.get(x.id)?.records))?.id ?? null);
        setLoading(false);
      })
      .catch((e: Error) => live && (setError(e.message), setLoading(false)));
    return () => {
      live = false;
    };
  }, [info, place, year, group, today]);

  const lists = useMemo(() => {
    const isThere = (r: WatchRow) => (seen?.rows.get(r.id)?.records ?? 0) > 0;
    const all = (rows ?? []).filter((r) => !r.possiblyNative);
    const ranked = all.filter((r) => !isThere(r)).slice(0, SHOW);
    // species that would have made the list, but GBIF already holds records of them here
    const cut = ranked.length ? all.findIndex((r) => r.id === ranked[ranked.length - 1].id) : all.length;
    return {
      ranked,
      there: all.slice(0, cut + 1).filter(isThere),
      natives: (rows ?? []).filter((r) => r.possiblyNative && !isThere(r)).slice(0, 40),
    };
  }, [rows, seen]);
  const { ranked, there, natives } = lists;
  const max = ranked[0]?.score ?? 1;
  const target = places?.find((p) => p.id === place);
  const sel = rows?.find((r) => r.id === selected) ?? null;

  async function doReveal() {
    setRevealing(true);
    try {
      const ids = ranked.map((r) => r.id);
      const [rev, size, nb] = await Promise.all([
        engine.query<{ id: number; arrived: number }>("reveal", { place, asOf: year, ids }),
        engine.query<{ id: number }>("size_rule", { place, asOf: year, limit: SHOW, group, fine: null }),
        engine.query<{ id: number }>("neighbour_rule", { place, asOf: year, limit: SHOW, group, fine: null }),
      ]);
      const [revS, revN] = await Promise.all([
        engine.query<{ id: number }>("reveal", { place, asOf: year, ids: size.rows.map((r) => r.id) }),
        engine.query<{ id: number }>("reveal", { place, asOf: year, ids: nb.rows.map((r) => r.id) }),
      ]);
      const arrived = new Map(rev.rows.map((r) => [r.id, r.arrived]));
      setReveal({ arrived, tally: { graph: arrived.size, size: revS.rows.length, neighbour: revN.rows.length }, result: rev as QueryResult });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRevealing(false);
    }
  }

  if (!info || !places) return <div className="wrap" style={{ paddingBlock: 48 }}><Loader /></div>;

  return (
    <div className="wrap split">
      <aside aria-label="Watch list settings">
        <VStack gap={2}>
          <Eyebrow>Watch list</Eyebrow>
          <Heading level={1}>What reaches {target?.name ?? "here"} next?</Heading>
        </VStack>
        <PlacePicker places={places} value={place} onChange={(id) => set("place", String(id))} />
        <YearControl value={year} onChange={(y) => set("year", String(y))} />
        <GroupControl value={group} onChange={(g) => set("group", g ?? "all")} />
        {today ? (
          <>
            <Note title="Today's list can't be revealed yet">Its ten years haven't happened. It uses routes learned from 2001 to 2010, the last full decade of records.</Note>
            {target?.gbif ? (
              <Note title="Checked against GBIF">
                Species GBIF already holds 10 or more occurrence records of in {target.name} are moved off the list{there.length ? ` (${there.length} here)` : ""}. GBIF counts by country, so islands and territories under the same country code are included.
              </Note>
            ) : (
              <Note tone="caution" title={`No GBIF check for ${target?.name}`}>GBIF counts records by country, and this place shares its country code with others. Some species listed may already be here.</Note>
            )}
          </>
        ) : (
          <Button
            variant="primary"
            size="lg"
            width="100%"
            label={reveal ? "Revealed" : `Reveal ${year + 1} to ${year + 10}`}
            icon={<Icon icon={Layers} />}
            isLoading={revealing}
            isDisabled={!ranked.length || !!reveal}
            onClick={doReveal}
          />
        )}
        {reveal && (
          <Card>
            <VStack gap={3}>
              <Eyebrow>Top {SHOW}, arrived by {year + 10}</Eyebrow>
              <Text as="p" display="block"><b className="num">{reveal.tally.graph}</b> of {SHOW} on this list were first recorded in {target?.name} within ten years.</Text>
              <Tally
                max={Math.max(reveal.tally.graph, reveal.tally.size, reveal.tally.neighbour, 1)}
                rows={[
                  { label: "Route graph", value: reveal.tally.graph, series: "graph" },
                  { label: "Neighbour rule", value: reveal.tally.neighbour, series: "neighbour" },
                  { label: "Size rule", value: reveal.tally.size, series: "size" },
                ]}
              />
              <Text type="supporting" color="secondary">One place, one year. The pooled, pre-registered test is on the <A href="/scorecard">scorecard</A>.</Text>
            </VStack>
          </Card>
        )}
        {year === 2010 && <Note tone="caution" title="2010 is a partial capsule">Records after 2010 are thin, so fewer arrivals show up for every method.</Note>}
        {target && target.records < 200 && <Note tone="caution" title="Thin data for this place">Only {target.records} first records exist for {target.name}, so its routes are learned from little.</Note>}
      </aside>

      <section className="results" aria-label="Results">
        <VStack gap={4}>
          <Heading level={2}>{group ? GROUP_LABEL[group] : "All species"} likely to be recorded next · as of {yearLabel(year)}</Heading>
          {error && <Note tone="caution" title="The query failed">{error}</Note>}
          {loading && !rows ? (
            <VStack gap={2}>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={92} index={i} />)}</VStack>
          ) : ranked.length === 0 ? (
            <Note title="Nothing on this list">No foreign {group ?? ""} species have a route into {target?.name} by {yearLabel(year)}.</Note>
          ) : (
            <ol className="cards" aria-busy={loading}>
              {ranked.map((r, i) => (
                <WatchCard
                  key={r.id}
                  row={r}
                  rank={i + 1}
                  max={max}
                  selected={selected === r.id}
                  onSelect={() => setSelected(r.id)}
                  revealed={!!reveal}
                  arrived={reveal?.arrived.get(r.id) ?? null}
                  stampDelay={i * 90}
                  windowEnd={year + 10}
                  seen={seen?.rows.get(r.id)}
                  country={target?.name}
                />
              ))}
            </ol>
          )}
          {there.length > 0 && (
            <VStack gap={2}>
              <div><Button variant="ghost" size="sm" label={`${showThere ? "Hide" : "Show"} ${there.length} species GBIF already holds records of in ${target?.name}`} onClick={() => setShowThere((s) => !s)} /></div>
              {showThere && (
                <ol className="cards">
                  {there.map((r) => <WatchCard key={r.id} row={r} rank={null} max={max} selected={selected === r.id} onSelect={() => setSelected(r.id)} revealed={false} arrived={null} stampDelay={0} seen={seen?.rows.get(r.id)} country={target?.name} />)}
                </ol>
              )}
            </VStack>
          )}
          {natives.length > 0 && (
            <VStack gap={2}>
              <div><Button variant="ghost" size="sm" label={`${showNative ? "Hide" : "Show"} ${natives.length} species that are possibly native here`} onClick={() => setShowNative((s) => !s)} /></div>
              {showNative && (
                <ol className="cards">
                  {natives.map((r) => <WatchCard key={r.id} row={r} rank={null} max={max} selected={selected === r.id} onSelect={() => setSelected(r.id)} revealed={false} arrived={null} stampDelay={0} />)}
                </ol>
              )}
            </VStack>
          )}
          <QueryStrip result={result} />
          {seen && <QueryStrip result={seen.result} note="GBIF evidence" />}
          {reveal && <QueryStrip result={reveal.result} />}
        </VStack>
        <Detail row={sel} rank={sel ? ranked.findIndex((r) => r.id === sel.id) + 1 : 0} places={places} place={place} year={year} group={group} />
      </section>
    </div>
  );
}

function Detail({ row, rank, places, place, year, group }: { row: WatchRow | null; rank: number; places: PlaceRow[]; place: number; year: number; group: string | null }) {
  const [path, setPath] = useState<{ id: number; name: string; year: number }[] | null>(null);
  const [similar, setSimilar] = useState<{ id: number; name: string; similarity: number; goneWhereThisHasNot: string[] }[] | null>(null);
  const [whatAt, setWhatAt] = useState<string | null>(null);
  const [what, setWhat] = useState<{ rank: number | null; ms: number } | null>(null);

  useEffect(() => {
    setPath(null);
    setSimilar(null);
    setWhat(null);
    setWhatAt(null);
    if (!row) return;
    let live = true;
    engine.query<{ id: number; name: string; year: number }>("species_path", { id: row.id }).then((r) => live && setPath(r.rows));
    // spread profiles use every record up to 2023, so they would leak the future into a past capsule
    if (year === 2023)
      engine
        .genome()
        .then(() => engine.query<{ id: number; name: string; similarity: number; goneWhereThisHasNot: string[] }>("spreads_like", { id: row.id, limit: 6 }))
        .then((r) => live && setSimilar(r.rows))
        .catch(() => live && setSimilar([]));
    return () => {
      live = false;
    };
  }, [row, year]);

  if (!row) return <aside><Card><Text color="secondary">Pick a species to see the routes behind it.</Text></Card></aside>;
  const via = [...row.via].sort((a, b) => b.q - a.q);
  const arcs = via.slice(0, 14).map((v) => ({ from: v.placeId, weight: v.q, label: `${v.place}: strength ${v.q.toFixed(3)}, there since ${v.since}` }));
  const before = path?.filter((p) => p.year <= year) ?? [];
  const after = path?.filter((p) => p.year > year) ?? [];
  const candidates = places.filter((p) => p.id !== place && !before.some((b) => b.id === p.id));

  async function runWhatIf(at: string) {
    setWhatAt(at);
    setWhat(null);
    const r = await engine.query<{ ranked: { id: number }[] }>("whatif", { taxon: row!.id, at: Number(at), place, asOf: year, limit: 200 });
    const list = r.rows[0]?.ranked ?? [];
    const idx = list.findIndex((x) => x.id === row!.id);
    setWhat({ rank: idx >= 0 ? idx + 1 : null, ms: r.ms });
  }

  return (
    <aside aria-label={`Details for ${row.name}`}>
      <Card>
        <VStack gap={5}>
          <VStack gap={1}>
            <Eyebrow>{rank > 0 ? `#${rank} on the list` : "Set aside"}</Eyebrow>
            <Heading level={3}><span className="sci">{row.name}</span></Heading>
            {row.common && <Text>{row.common}</Text>}
            <Text type="supporting" color="secondary">Recorded in {row.spread} places by {year === 2023 ? "today" : year}, first in {row.firstSeen}.</Text>
          </VStack>
          <RouteMap places={places} target={place} arcs={arcs} />
          <VStack gap={2}>
            <Eyebrow>Why it's here</Eyebrow>
            <Text as="p" display="block">
              In the ten years before {year === 2023 ? "2010" : year}, species found in these places often turned up next in your chosen place. This species is already in {row.via.length} of them.
            </Text>
            <Table
              density="compact"
              idKey="placeId"
              data={via.slice(0, 6).map((v) => ({ placeId: v.placeId, place: v.place, q: v.q.toFixed(3), since: String(v.since) }))}
              columns={[{ key: "place", header: "Route from" }, { key: "q", header: "Strength", align: "end" }, { key: "since", header: "There since", align: "end" }]}
            />
          </VStack>
          <VStack gap={2}>
            <Eyebrow>Its journey so far</Eyebrow>
            {!path ? <Skeleton height={40} /> : (
              <p className="journey">
                {before.slice(0, 12).map((p) => `${p.name} ${p.year}`).join(" → ")}
                {before.length > 12 && ` → … ${before.length - 12} more`}
                {after.length > 0 && <><br /><Text weight="medium">Hidden until Reveal:</Text> {after.length} later records</>}
              </p>
            )}
          </VStack>
          <VStack gap={2}>
            <Eyebrow>What if it turns up somewhere new?</Eyebrow>
            <Selector
              label="Suppose it is found in"
              isLabelHidden
              placeholder="Suppose it is found in…"
              options={candidates.map((p) => ({ value: String(p.id), label: p.name }))}
              value={whatAt ?? undefined}
              onChange={(v) => v && runWhatIf(v)}
              hasSearch
              width="100%"
            />
            {what && (
              <Text as="p" display="block" type="supporting">
                It would rank <b>{what.rank ? `#${what.rank}` : "outside the top 200"}</b> {rank > 0 ? <>(now #{rank})</> : null}{group ? ` among ${group}` : ""}.{" "}
                <Text type="supporting" color="secondary">The sighting was written, scored and removed inside one Relate statement ({what.ms.toFixed(0)} ms), so the graph is unchanged.</Text>
              </Text>
            )}
          </VStack>
          <VStack gap={2}>
            <Eyebrow>Spreads like this one</Eyebrow>
            {year !== 2023 ? (
              <Text type="supporting" color="secondary">Shown for Today only: spread profiles use every record up to 2023, which would give away what happened after {year}.</Text>
            ) : !similar ? <Skeleton height={60} /> : similar.length === 0 ? <Text type="supporting" color="secondary">No close matches.</Text> : (
              <VStack gap={1}>
                {similar.slice(0, 5).map((s) => (
                  <HStack key={s.id} gap={2} wrap="wrap">
                    <Text type="supporting"><span className="sci">{s.name}</span></Text>
                    <Text type="supporting" color="secondary" hasTabularNumbers>{s.similarity.toFixed(2)}{s.goneWhereThisHasNot.length > 0 ? ` · has reached ${s.goneWhereThisHasNot.slice(0, 2).join(", ")}` : ""}</Text>
                  </HStack>
                ))}
              </VStack>
            )}
            <Text type="supporting" color="secondary" size="xsm">Vector search over each species' spread across the 12 world regions.</Text>
          </VStack>
        </VStack>
      </Card>
    </aside>
  );
}
