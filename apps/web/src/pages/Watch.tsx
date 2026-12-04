import { Fragment, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useToast } from "@astryxdesign/core/Toast";
import { Text } from "@astryxdesign/core/Text";
import { engine, useEngine } from "../engine/client";
import type { QueryResult, WatchRow } from "../engine/types";
import { download, watchListCsv } from "../lib/csv";
import { fetchList, rankList, SHOW, type Evidence } from "../lib/lists";
import { GROUP_LABEL, useForecastSeal, usePlaces, yearLabel, type PlaceRow } from "../lib/data";
import { GroupControl, YearControl } from "../ui/controls";
import { Download, Layers, LinkIcon } from "../ui/icons";
import { A, Loader, Note, PageHead, Tally } from "../ui/kit";
import { Guide } from "../ui/pip/Guide";
import { QueryStrip } from "../ui/query";
import { CountryMap } from "../ui/CountryMap";
import { useHome } from "../lib/place";
import { BoardCols, WatchCard } from "../ui/WatchCard";
import { ShortlistButton } from "../ui/ShortlistButton";
import { GraphView } from "../ui/GraphView";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";

type RevealState = { arrived: Map<number, number>; tally: { graph: number; size: number; neighbour: number }; result: QueryResult } | null;

export function Watch() {
  const places = usePlaces();
  const home = useHome();
  const { info } = useEngine();
  const [sp, setSp] = useSearchParams();
  // the visitor's place, today, all species, unless the address says otherwise (shared links keep working)
  const place = Number(sp.get("place") ?? home.id ?? 80);
  const year = Number(sp.get("year") ?? 2023);
  const group = sp.get("group") === "all" || !sp.get("group") ? null : sp.get("group");
  const fine = sp.get("fine");
  const wantReveal = sp.get("reveal") === "1";
  const view = sp.get("view") === "graph" ? "graph" : "board";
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
    fetchList({ place, year, group, fine })
      .then(({ rows: got, result: res, seen: ev }) => {
        if (!live) return;
        setRows(got);
        setSeen(ev);
        setResult(res);
        setSelected(got.find((x) => !x.possiblyNative && !(ev?.rows.get(x.id)?.records))?.id ?? null);
        setLoading(false);
      })
      .catch((e: Error) => live && (setError(e.message), setLoading(false)));
    return () => {
      live = false;
    };
  }, [info, place, year, group, fine, today]);

  const lists = useMemo(() => rankList(rows, seen), [rows, seen]);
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

  if (!info || !places) {
    const name = places?.find((p) => p.id === place)?.name ?? home.place?.name;
    return (
      <>
        <PageHead title={<>Expected in {name ?? "your place"}</>}>The list appears as soon as Relate has built the graph in this tab.</PageHead>
        <div className="app-page"><Loader title="Preparing your list" /></div>
      </>
    );
  }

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

  const elsewhere = sp.get("place") != null && home.id != null && place !== home.id ? home.place : null;
  const bar = (
    <div className="console-bar" style={{ gridTemplateColumns: "minmax(300px, 1.3fr) minmax(250px, 1.1fr) minmax(190px, 0.9fr)" }}>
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
    </div>
  );

  return (
    <>
      <PageHead title={<>Expected in {target?.name ?? "here"}</>} controls={bar} end={elsewhere ? <Button size="sm" label={`Back to ${elsewhere.name}`} onClick={() => set({ place: null }, [])} /> : undefined}>
        {what} most likely to be recorded {target ? `in ${target.name} ` : ""}next, {today ? "from every record up to 2023" : `forecast with records up to ${year} and nothing after`}.
      </PageHead>
      <div className={view === "graph" ? "wrap deck wide" : "wrap deck"}>
        <div className="deck-main">
          <Guide id="watch" title="How to read a watch list">
            <p>Each row is a foreign species not yet recorded in {target?.name ?? "this place"}, most likely first, with the places it would come from. To see how good a list is, pick a past year such as 2000: you get the list as it would have looked then, and Reveal shows which species really arrived over the next ten years.</p>
          </Guide>
          {today && (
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
          )}
          {year === 2010 && <Note tone="caution" title="2010 is a partial capsule">Records after 2010 are thin, so fewer arrivals show up for every method.</Note>}
          {target && target.records < 200 && <Note tone="caution" title="Thin data for this place">Only {target.records} first records exist for {target.name}, so its routes are learned from little.</Note>}
          {error && <Note tone="caution" title="The query failed">{error}</Note>}

          <section className="board" aria-label="Results">
            <div className="board-head">
              <div className="board-title">
                <h2>{what} expected next</h2>
                <p className="board-sub">
                  The top {SHOW}, ranked by the routes into {target?.name} learned from the ten years before {today ? "2011" : year + 1}.{" "}
                  {reveal ? `Marked with what was recorded by ${year + 10}.` : today ? "" : "Reveal opens the ten years that followed."}
                </p>
              </div>
              <HStack gap={2} wrap="wrap">
                {!today && (
                  <Button
                    variant="primary"
                    label={reveal ? "Revealed" : `Reveal ${year + 1} to ${year + 10}`}
                    icon={<Icon icon={Layers} />}
                    isLoading={revealing}
                    isDisabled={!ranked.length || !!reveal}
                    onClick={() => { void doReveal(); }}
                  />
                )}
                <Button label="CSV" tooltip="Download this list as a CSV file" icon={<Icon icon={Download} />} isDisabled={!ranked.length} onClick={exportCsv} />
                <Button label="Copy link" tooltip="Copy a link that reopens this list" icon={<Icon icon={LinkIcon} />} onClick={() => { void copyLink(); }} />
              </HStack>
            </div>
            {reveal && (
              <div style={{ padding: "18px clamp(14px, 2vw, 22px)", borderBottom: "1px solid var(--line)", display: "grid", gap: 14 }}>
                <p style={{ margin: 0, fontSize: 17 }}>
                  <b className="figure" style={{ fontSize: 38, marginRight: 8 }}>{reveal.tally.graph}</b> of {SHOW} on this list were first recorded in {target?.name} within ten years.
                </p>
                <Tally
                  slots={SHOW}
                  rows={[
                    { label: "Route graph", value: reveal.tally.graph, series: "graph" },
                    { label: "Neighbour rule", value: reveal.tally.neighbour, series: "neighbour" },
                    { label: "Size rule", value: reveal.tally.size, series: "size" },
                  ]}
                />
                <span className="small quiet">One place, one year. The pooled, pre-registered test is on the <A href="/scorecard">scorecard</A>.</span>
              </div>
            )}
            <div className="view-switch">
              <SegmentedControl label="Show the list as" value={view} onChange={(v) => set({ view: v === "graph" ? "graph" : null }, ["fine", "reveal"])} size="sm">
                <SegmentedControlItem value="board" label="List" />
                <SegmentedControlItem value="graph" label="Graph" />
              </SegmentedControl>
              <span className="small quiet">{view === "graph" ? "The Relate graph behind the top of this list" : "Ranked, with the routes behind each species"}</span>
            </div>
            {view === "graph" && rows ? (
              <div className="graph-pane"><GraphView rows={ranked} target={target?.name ?? "here"} /></div>
            ) : loading && !rows ? (
              <div style={{ padding: 16, display: "grid", gap: 8 }}>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={64} index={i} />)}</div>
            ) : ranked.length === 0 ? (
              <div style={{ padding: 16 }}>
                <Note title="Nothing on this list">No {fine ? fine.toLowerCase() : `foreign ${group ?? ""} species`} have a route into {target?.name} by {yearLabel(year)}.</Note>
              </div>
            ) : (
              <>
                <BoardCols outcome={reveal ? `Recorded by ${year + 10}?` : ""} />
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
              </>
            )}
          </section>

          {there.length > 0 && (
            <div style={{ display: "grid", gap: 8 }}>
              <div><Button variant="ghost" size="sm" label={`${showThere ? "Hide" : "Show"} ${there.length} already recorded in ${target?.name}, per GBIF`} onClick={() => setShowThere((s) => !s)} /></div>
              {showThere && (
                <div className="board">
                  <ol className="cards">
                    {there.map((r) => <WatchCard key={r.id} row={r} rank={null} max={max} selected={selected === r.id} onSelect={() => setSelected(r.id)} revealed={false} arrived={null} stampDelay={0} seen={seen?.rows.get(r.id)} country={target?.name} />)}
                  </ol>
                </div>
              )}
            </div>
          )}
          {natives.length > 0 && (
            <div style={{ display: "grid", gap: 8 }}>
              <div><Button variant="ghost" size="sm" label={`${showNative ? "Hide" : "Show"} ${natives.length} possibly native here`} onClick={() => setShowNative((s) => !s)} /></div>
              {showNative && (
                <div className="board">
                  <ol className="cards">
                    {natives.map((r) => <WatchCard key={r.id} row={r} rank={null} max={max} selected={selected === r.id} onSelect={() => setSelected(r.id)} revealed={false} arrived={null} stampDelay={0} />)}
                  </ol>
                </div>
              )}
            </div>
          )}
          <QueryStrip result={result} />
          {seen && <QueryStrip result={seen.result} note="GBIF evidence" />}
          {reveal && <QueryStrip result={reveal.result} />}
        </div>
        {view !== "graph" && <Detail row={sel} rank={sel ? ranked.findIndex((r) => r.id === sel.id) + 1 : 0} places={places} place={place} year={year} group={group} />}
      </div>
    </>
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

  if (!row) return <aside><div className="dossier"><span className="quiet">Pick a species to see the routes behind it.</span></div></aside>;
  const via = [...row.via].sort((a, b) => b.q - a.q);
  const arcs = via.slice(0, 14).map((v) => ({ from: v.placeId, q: v.q }));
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
      <div className="dossier">
        <div style={{ display: "grid", gap: 6 }}>
          <span className="small quiet">{rank > 0 ? `Number ${rank} on the list` : "Set aside"}</span>
          <h2 className="bname sci" style={{ margin: 0 }}>{row.name}</h2>
          {row.common && <span>{row.common}</span>}
          <span className="small quiet">Recorded in {row.spread} places by {year === 2023 ? "today" : year}, first in {row.firstSeen}.</span>
          <HStack gap={2} wrap="wrap" paddingBlockStart={1}>
            <Button size="sm" label="Where next for this species" href={`/species?taxon=${row.id}&year=${year}`} />
            <ShortlistButton row={row} place={place} placeName={places.find((p) => p.id === place)?.name ?? String(place)} year={year} />
            <Button size="sm" variant="ghost" label="Ask why" href={`/ask?q=${encodeURIComponent(`Why is ${row.common ? `the ${row.common}` : row.name} on ${places.find((p) => p.id === place)?.name ?? "this place"}'s list${year === 2023 ? "" : ` in ${year}`}?`)}`} />
            {row.gbifKey && <Button size="sm" variant="ghost" label="Open in GBIF" href={`https://www.gbif.org/species/${row.gbifKey}`} target="_blank" rel="noopener noreferrer" />}
          </HStack>
        </div>
        <div className="card map-card"><CountryMap places={places} target={place} routes={arcs} label={`Map of the places ${row.name} would ride in from`} /></div>
        <div>
          <h3>Why it is on the list</h3>
          <p className="body small" style={{ marginBottom: 12 }}>
            In the ten years before {year === 2023 ? "2011" : year + 1}, species found in these places often turned up next in your chosen place. This species is already in {row.via.length} of them.
          </p>
          <dl className="kv">
            <dt className="head">Route from</dt><dd className="head">Strength</dd>
            {via.slice(0, 6).map((v) => (
              <Fragment key={v.placeId}>
                <dt>{v.place} <span className="small quiet">since {v.since}</span></dt>
                <dd>{v.q.toFixed(3)}</dd>
              </Fragment>
            ))}
          </dl>
        </div>
        <div>
          <h3>Its journey so far</h3>
          {!path ? <Skeleton height={40} /> : (
            <p className="journey">
              {before.slice(0, 12).map((p) => `${p.name} ${p.year}`).join(", then ")}
              {before.length > 12 && `, then ${before.length - 12} more`}
              {after.length > 0 && <><br /><Text weight="medium">Hidden until Reveal:</Text> {after.length} later records</>}
            </p>
          )}
        </div>
        <div>
          <h3>What if it turns up somewhere new?</h3>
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
            <p className="body small" style={{ marginTop: 10 }}>
              <b style={{ color: "var(--color-text-primary)" }}>It would rank {what.rank ? `number ${what.rank}` : "outside the top 200"}</b>{rank > 0 ? ` (now number ${rank})` : ""}{group ? ` among ${group}` : ""}.{" "}
              The sighting was written, scored and removed inside one Relate statement ({what.ms.toFixed(0)} ms), so the graph is unchanged.
            </p>
          )}
        </div>
        <div>
          <h3>Spreads like this one</h3>
          {year !== 2023 ? (
            <p className="body small">Shown for Today only: spread profiles use every record up to 2023, which would give away what happened after {year}.</p>
          ) : !similar ? <Skeleton height={60} /> : similar.length === 0 ? <p className="body small">No close matches.</p> : (
            <dl className="kv">
              {similar.slice(0, 5).map((s) => (
                <Fragment key={s.id}>
                  <dt><span className="sci">{s.name}</span>{s.goneWhereThisHasNot.length > 0 && <span className="small quiet"> has reached {s.goneWhereThisHasNot.slice(0, 2).join(", ")}</span>}</dt>
                  <dd>{s.similarity.toFixed(2)}</dd>
                </Fragment>
              ))}
            </dl>
          )}
          <p className="body small" style={{ marginTop: 8 }}>Vector search over each species' spread across the 12 world regions.</p>
        </div>
      </div>
    </aside>
  );
}

/** Add the species to (or take it off) the person's shortlist for this place, the one the agent keeps too. */

