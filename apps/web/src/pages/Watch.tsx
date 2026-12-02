import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useToast } from "@astryxdesign/core/Toast";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import type { QueryResult, SeenRow, WatchRow } from "../engine/types";
import { download, watchListCsv } from "../lib/csv";
import { GROUP_LABEL, useForecastSeal, usePlaces, yearLabel, type PlaceRow } from "../lib/data";
import { GroupControl, PlacePicker, YearControl } from "../ui/controls";
import { Download, Layers, LinkIcon } from "../ui/icons";
import { A, Eyebrow, Loader, Note, Tally } from "../ui/kit";
import { QueryStrip } from "../ui/query";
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
  const fine = sp.get("fine");
  const wantReveal = sp.get("reveal") === "1";
  const today = year === 2023;
  const showToast = useToast();
  const seal = useForecastSeal();
  /** Change one setting. Anything that changes the list also clears a narrower group and a shared reveal. */
  const set = (changes: Record<string, string | null>, keep: string[] = []) => {
    const next = new URLSearchParams(sp);
    for (const k of ["fine", "reveal"]) if (!keep.includes(k)) next.delete(k);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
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
  const [fines, setFines] = useState<{ fine: string; group: string; species: number }[]>([]);

  useEffect(() => {
    if (info) engine.query<{ fine: string; group: string; species: number }>("fine_groups", {}).then((r) => setFines(r.rows)).catch(() => {});
  }, [info]);

  useEffect(() => {
    if (!info) return;
    let live = true;
    setLoading(true);
    setError(null);
    setReveal(null);
    engine
      .routes(year)
      // Today's list asks for more rows: some will turn out to be in the country already, per GBIF
      .then(() => engine.query<WatchRow>("watchlist", { place, asOf: year, limit: today ? 140 : 60, group, fine }))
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
  }, [info, place, year, group, fine, today]);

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
        engine.query<{ id: number }>("size_rule", { place, asOf: year, limit: SHOW, group, fine }),
        engine.query<{ id: number }>("neighbour_rule", { place, asOf: year, limit: SHOW, group, fine }),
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

  // a shared link can ask for the list already revealed
  useEffect(() => {
    if (wantReveal && !today && ranked.length && !reveal && !revealing && !loading) void doReveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantReveal, today, ranked, loading]);

  if (!info || !places) return <div className="wrap" style={{ paddingBlock: 48 }}><Loader /></div>;

  const fineOptions = fines.filter((f) => !group || f.group === group);
  const what = fine ?? (group ? GROUP_LABEL[group] : "All species");

  function exportCsv() {
    const csv = watchListCsv({
      place: target?.name ?? String(place), asOf: yearLabel(year), group: what, rows: ranked, url: window.location.href,
      arrived: reveal?.arrived, windowEnd: year + 10, seen: seen?.rows,
    });
    download(`stowaway-${(target?.name ?? "place").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${year}-${what.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`, csv);
  }

  async function copyLink() {
    const url = new URL(window.location.href);
    if (reveal) url.searchParams.set("reveal", "1");
    try {
      await navigator.clipboard.writeText(url.toString());
      showToast({ body: reveal ? "Link copied. It opens this list already revealed." : "Link copied." });
    } catch {
      showToast({ body: "Couldn't copy. The address bar has the link.", type: "error" });
    }
  }

  return (
    <div className="wrap split">
      <aside aria-label="Watch list settings">
        <VStack gap={2}>
          <Eyebrow>Watch list</Eyebrow>
          <Heading level={1}>What reaches {target?.name ?? "here"} next?</Heading>
        </VStack>
        <PlacePicker places={places} value={place} onChange={(id) => set({ place: String(id) }, ["fine"])} />
        <YearControl value={year} onChange={(y) => set({ year: String(y) }, ["fine"])} />
        <GroupControl value={group} onChange={(g) => set({ group: g ?? "all" })} />
        {fineOptions.length > 1 && (
          <Selector
            label="Narrow to one group"
            placeholder={`All ${group ? GROUP_LABEL[group].toLowerCase() : "species"}`}
            options={fineOptions.map((f) => ({ value: f.fine, label: f.fine, description: `${f.species.toLocaleString()} species` }))}
            value={fine}
            onChange={(v) => set({ fine: v })}
            hasClear
            hasSearch={fineOptions.length > 8}
            width="100%"
          />
        )}
        {today ? (
          <>
            <Note title="Today's list can't be revealed yet">
              Its ten years haven't happened. It uses routes learned from 2001 to 2010, the last full decade of records.{seal && !fine ? <> The top {SHOW} here {group ? `for ${GROUP_LABEL[group].toLowerCase()}` : "for all species"} is on record: <A href="/scorecard#sealed" color="inherit" hasUnderline>sealed on {seal.sealedOn}</A>.</> : null}
            </Note>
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
            onClick={() => { void doReveal(); }}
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
          <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
            <Heading level={2}>{what} likely to be recorded next · as of {yearLabel(year)}</Heading>
            <HStack gap={2}>
              <Button size="sm" label="CSV" tooltip="Download this list as a CSV file" icon={<Icon icon={Download} />} isDisabled={!ranked.length} onClick={exportCsv} />
              <Button size="sm" label="Copy link" tooltip="Copy a link that reopens this list" icon={<Icon icon={LinkIcon} />} onClick={() => { void copyLink(); }} />
            </HStack>
          </HStack>
          {error && <Note tone="caution" title="The query failed">{error}</Note>}
          {loading && !rows ? (
            <VStack gap={2}>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={92} index={i} />)}</VStack>
          ) : ranked.length === 0 ? (
            <Note title="Nothing on this list">No {fine ? fine.toLowerCase() : `foreign ${group ?? ""} species`} have a route into {target?.name} by {yearLabel(year)}.</Note>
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
              <div><Button variant="ghost" size="sm" label={`${showThere ? "Hide" : "Show"} ${there.length} already recorded in ${target?.name}, per GBIF`} onClick={() => setShowThere((s) => !s)} /></div>
              {showThere && (
                <ol className="cards">
                  {there.map((r) => <WatchCard key={r.id} row={r} rank={null} max={max} selected={selected === r.id} onSelect={() => setSelected(r.id)} revealed={false} arrived={null} stampDelay={0} seen={seen?.rows.get(r.id)} country={target?.name} />)}
                </ol>
              )}
            </VStack>
          )}
          {natives.length > 0 && (
            <VStack gap={2}>
              <div><Button variant="ghost" size="sm" label={`${showNative ? "Hide" : "Show"} ${natives.length} possibly native here`} onClick={() => setShowNative((s) => !s)} /></div>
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
            <HStack gap={2} wrap="wrap" paddingBlockStart={1}>
              <Button size="sm" label="Where next for this species" href={`/species?taxon=${row.id}&year=${year}`} />
              {row.gbifKey && <Button size="sm" variant="ghost" label="Open in GBIF" href={`https://www.gbif.org/species/${row.gbifKey}`} target="_blank" rel="noopener noreferrer" />}
            </HStack>
          </VStack>
          <RouteMap places={places} target={place} arcs={arcs} />
          <VStack gap={2}>
            <Eyebrow>Why it's here</Eyebrow>
            <Text as="p" display="block">
              In the ten years before {year === 2023 ? "2010" : year}, species found in these places often turned up next in your chosen place. This species is already in {row.via.length} of them.
            </Text>
            <VStack gap={1}>
              <HStack hAlign="between" gap={3}>
                <Text type="label" color="secondary">Route from</Text>
                <Text type="label" color="secondary">Strength</Text>
              </HStack>
              {via.slice(0, 6).map((v) => (
                <HStack key={v.placeId} hAlign="between" gap={3}>
                  <Text>{v.place} <Text color="secondary" type="supporting">since {v.since}</Text></Text>
                  <span className="num">{v.q.toFixed(3)}</span>
                </HStack>
              ))}
            </VStack>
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
