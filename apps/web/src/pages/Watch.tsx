import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useToast } from "@astryxdesign/core/Toast";
import { engine, useEngine } from "../engine/client";
import type { QueryResult, WatchRow } from "../engine/types";
import { download, watchListCsv } from "../lib/csv";
import { fetchList, rankList, SHOW, type Evidence } from "../lib/lists";
import { GROUP_LABEL, useForecastSeal, usePlaces, yearLabel } from "../lib/data";
import { GroupControl, YearControl } from "../ui/controls";
import { Download, Layers, LinkIcon } from "../ui/icons";
import { A, Loader, Note, PageHead, Tally } from "../ui/kit";
import { Guide } from "../ui/pip/Guide";
import { QueryStrip } from "../ui/query";
import { useHome } from "../lib/place";
import { the } from "../lib/names";
import { BoardCols, WatchCard } from "../ui/WatchCard";
import { GraphView } from "../ui/GraphView";
import { WatchDetail } from "../ui/WatchDetail";
import { Term } from "../ui/Term";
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
  /** the place as it reads in a sentence: "the United Kingdom" */
  const tn = target ? the(target.name) : "this place";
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
    const named = name ? the(name) : null;
    return (
      <>
        <PageHead title={<>Expected in {named ?? "your place"}</>}>The list appears as soon as Relate has built the graph in this tab.</PageHead>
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
      <PageHead title={<>Expected in {tn}</>} controls={bar} end={elsewhere ? <Button size="sm" label={`Back to ${the(elsewhere.name)}`} onClick={() => set({ place: null }, [])} /> : undefined}>
        {what} most likely to be recorded {target ? `in ${tn} ` : ""}next, {today ? "from every record up to 2023" : `forecast with records up to ${year} and nothing after`}.
      </PageHead>
      <div className={view === "graph" ? "wrap deck wide" : "wrap deck"}>
        <div className="deck-main">
          <Guide id="watch" title="How to read a watch list">
            <p>Each row is a foreign species not yet recorded in {tn}, most likely first. To test a list, pick a past year such as 2000, then press Reveal to see which species really arrived.</p>
          </Guide>
          {today && !target?.gbif && (
            <Note tone="caution" title={`No GBIF check for ${tn}`}>GBIF counts records by country, and this place shares its country code with others. Some species listed may already be here.</Note>
          )}
          {year === 2010 && <Note tone="caution" title="2010 is a partial capsule">Records after 2010 are thin, so fewer arrivals show up for every method.</Note>}
          {target && target.records < 200 && <Note tone="caution" title="Thin data for this place">Only {target.records} first records exist for {tn}, so its routes are learned from little.</Note>}
          {error && <Note tone="caution" title="The query failed">{error}</Note>}

          <section className="board" aria-label="Results">
            <div className="board-head">
              <div className="board-title">
                <h2>{what} expected next</h2>
                <p className="board-sub">
                  The top {SHOW}, ranked by the routes into {tn} learned from the ten years before {today ? "2011" : year + 1}.{" "}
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
            {today && (
              <ul className="board-notes">
                <li>
                  It can't be checked until its ten years have passed.
                  {seal && !fine ? <> So its top {SHOW} were <A href="/scorecard#sealed" color="inherit" hasUnderline>sealed on {seal.sealedOn}</A>, to be checked later.</> : null}
                </li>
                {target?.gbif && (
                  <li>
                    {there.length ? `${there.length} species` : "Species"} that <Term k="gbif" /> already holds 10 or more records of in {tn} {there.length ? "are set aside; they are under the list" : "would be set aside"}. GBIF counts by country, so territories with the same country code count too.
                  </li>
                )}
              </ul>
            )}
            {reveal && (
              <div style={{ padding: "18px clamp(14px, 2vw, 22px)", borderBottom: "1px solid var(--line)", display: "grid", gap: 14 }}>
                <p style={{ margin: 0, fontSize: 17 }}>
                  <b className="figure" style={{ fontSize: 38, marginRight: 8 }}>{reveal.tally.graph}</b> of {SHOW} on this list were first recorded in {tn} within ten years.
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
              <span className="small quiet">{view === "graph" ? "The Relate graph behind the top of this list" : "Ranked, with the routes behind each species. Each bar compares a species with number 1."}</span>
            </div>
            {view === "graph" && rows ? (
              <div className="graph-pane"><GraphView rows={ranked} target={tn} /></div>
            ) : loading && !rows ? (
              <div style={{ padding: 16, display: "grid", gap: 8 }}>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={64} index={i} />)}</div>
            ) : ranked.length === 0 ? (
              <div style={{ padding: 16 }}>
                <Note title="Nothing on this list">No {fine ? fine.toLowerCase() : `foreign ${group ?? ""} species`} have a route into {tn} by {yearLabel(year)}.</Note>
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
                      country={tn}
                    />
                  ))}
                </ol>
              </>
            )}
          </section>

          {there.length > 0 && (
            <div style={{ display: "grid", gap: 8 }}>
              <div><Button variant="ghost" size="sm" label={`${showThere ? "Hide" : "Show"} the ${there.length} set aside`} onClick={() => setShowThere((s) => !s)} /></div>
              {showThere && (
                <div className="board">
                  <ol className="cards">
                    {there.map((r) => <WatchCard key={r.id} row={r} rank={null} max={max} selected={selected === r.id} onSelect={() => setSelected(r.id)} revealed={false} arrived={null} stampDelay={0} seen={seen?.rows.get(r.id)} country={tn} />)}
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
        {view !== "graph" && <WatchDetail row={sel} rank={sel ? ranked.findIndex((r) => r.id === sel.id) + 1 : 0} places={places} place={place} year={year} group={group} />}
      </div>
    </>
  );
}
