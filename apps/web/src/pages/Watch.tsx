import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { engine, useEngine } from "../engine/client";
import type { QueryResult, SeenRow, WatchRow } from "../engine/types";
import { CountryPicker, GroupTabs, YearRail } from "../components/controls";
import { RouteMap } from "../components/RouteMap";
import { WatchCard } from "../components/WatchCard";
import { EngineStrip, Icon, Loader, Note, Tally } from "../components/ui";
import { GROUP_LABEL, usePlaces, yearLabel, type PlaceRow } from "../lib/data";

const SHOW = 20;

type RevealState = { arrived: Map<number, number>; tally: { graph: number; size: number; neighbour: number }; result: QueryResult } | null;

export function Watch() {
  const places = usePlaces();
  const { info } = useEngine();
  const [sp, setSp] = useSearchParams();
  const place = Number(sp.get("place") ?? 80); // Spain: the Asian tiger mosquito story
  const year = Number(sp.get("year") ?? 2000);
  const group = sp.get("group") === "all" ? null : sp.get("group") ?? "insects";
  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(sp);
    if (v === null) next.delete(k);
    else next.set(k, v);
    next.delete("reveal");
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
  const [seen, setSeen] = useState<{ rows: Map<number, SeenRow>; result: QueryResult } | null>(null);
  const [showThere, setShowThere] = useState(false);
  const today = year === 2023;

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
        let ev: typeof seen = null;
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
  }, [info, place, year, group]);

  const isThere = (r: WatchRow) => (seen?.rows.get(r.id)?.records ?? 0) > 0;
  const ranked = useMemo(() => (rows ?? []).filter((r) => !r.possiblyNative && !isThere(r)).slice(0, SHOW), [rows, seen]);
  const natives = useMemo(() => (rows ?? []).filter((r) => r.possiblyNative && !isThere(r)).slice(0, 40), [rows, seen]);
  // species that would have made the top of the list, but GBIF already holds records of them here
  const there = useMemo(() => {
    const all = (rows ?? []).filter((r) => !r.possiblyNative);
    const cut = ranked.length ? all.findIndex((r) => r.id === ranked[ranked.length - 1].id) : all.length;
    return all.slice(0, cut + 1).filter(isThere);
  }, [rows, seen, ranked]);
  const scoped = !!target_gbif(places, place);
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
      const sizeIds = size.rows.map((r) => r.id);
      const nbIds = nb.rows.map((r) => r.id);
      const [revS, revN] = await Promise.all([
        engine.query<{ id: number }>("reveal", { place, asOf: year, ids: sizeIds }),
        engine.query<{ id: number }>("reveal", { place, asOf: year, ids: nbIds }),
      ]);
      const arrived = new Map(rev.rows.map((r) => [r.id, r.arrived]));
      setReveal({ arrived, tally: { graph: arrived.size, size: revS.rows.length, neighbour: revN.rows.length }, result: rev as QueryResult });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRevealing(false);
    }
  }

  if (!info || !places) return <div className="wrap" style={{ paddingTop: 48 }}><Loader /></div>;

  const partial = year >= 2010;
  return (
    <div className="wrap app">
      <aside className="rail-col" aria-label="Watch list settings">
        <div>
          <span className="label">Watch list</span>
          <h1 style={{ fontSize: 30, marginTop: 6 }}>What reaches {target?.name ?? "here"} next?</h1>
        </div>
        <CountryPicker places={places} value={place} onChange={(id) => set("place", String(id))} />
        <YearRail value={year} onChange={(y) => set("year", String(y))} />
        <GroupTabs value={group} onChange={(g) => set("group", g ?? "all")} />
        {year === 2023 ? (
          <>
            <Note>Today's list can't be revealed yet: its ten years haven't happened. It uses routes learned from 2001 to 2010, the last full decade of records.</Note>
            {scoped ? (
              <Note>Checked against <a href="https://www.gbif.org">GBIF</a>: species it already holds 10 or more occurrence records of in {target?.name} are moved off the list{there.length ? ` (${there.length} here)` : ""}. GBIF counts by country, so islands and territories under the same country code are included.</Note>
            ) : (
              <Note tone="caution">No GBIF check for {target?.name}: GBIF counts records by country, and this place shares its country code with others. Some species listed may already be here.</Note>
            )}
          </>
        ) : (
          <button type="button" className="btn btn-primary" onClick={doReveal} disabled={!ranked.length || revealing || !!reveal}>
            <Icon name="layers" /> {reveal ? "Revealed" : revealing ? "Checking the record" : `Reveal ${year + 1} to ${year + 10}`}
          </button>
        )}
        {reveal && (
          <div className="panel pad stack gap-16" aria-live="polite">
            <div>
              <span className="label">Top {SHOW}, arrived by {year + 10}</span>
              <p style={{ marginTop: 6 }}><b className="num">{reveal.tally.graph}</b> of {SHOW} on this list were first recorded in {target?.name} within ten years.</p>
            </div>
            <Tally
              max={Math.max(reveal.tally.graph, reveal.tally.size, reveal.tally.neighbour, 1)}
              rows={[
                { label: "Route graph", value: reveal.tally.graph, color: "var(--good)" },
                { label: "Size rule", value: reveal.tally.size, color: "var(--muted)" },
                { label: "Neighbour rule", value: reveal.tally.neighbour, color: "var(--warn)" },
              ]}
            />
            <p className="muted" style={{ fontSize: 13 }}>One place, one year. The pooled, pre-registered test is on the <a href="/scorecard">scorecard</a>.</p>
          </div>
        )}
        {partial && year !== 2023 && <Note tone="caution">Records after 2010 are thin, so fewer arrivals show up for every method.</Note>}
        {target && target.records < 200 && <Note tone="caution">Only {target.records} first records exist for {target.name}, so its routes are learned from little data.</Note>}
      </aside>

      <section className="split" aria-label="Results">
        <div className="stack gap-16">
          <div className="row gap-12 wrap-row" style={{ justifyContent: "space-between" }}>
            <h2 style={{ fontSize: 22 }}>
              {group ? GROUP_LABEL[group] : "All species"} likely to be recorded next · as of {yearLabel(year)}
            </h2>
          </div>
          {error && <Note tone="caution">{error}</Note>}
          {loading && !rows ? (
            <div className="stack gap-12">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" />)}</div>
          ) : ranked.length === 0 ? (
            <Note>No foreign {group ?? ""} species have a route into {target?.name} by {yearLabel(year)}.</Note>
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
            <div className="stack gap-8">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowThere((s) => !s)} aria-expanded={showThere}>
                {showThere ? "Hide" : "Show"} {there.length} species GBIF already holds records of in {target?.name}
              </button>
              {showThere && (
                <ol className="cards">
                  {there.map((r) => (
                    <WatchCard key={r.id} row={r} rank={null} max={max} selected={selected === r.id} onSelect={() => setSelected(r.id)} revealed={false} arrived={null} stampDelay={0} seen={seen?.rows.get(r.id)} country={target?.name} />
                  ))}
                </ol>
              )}
            </div>
          )}
          {natives.length > 0 && (
            <div className="stack gap-8">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowNative((s) => !s)} aria-expanded={showNative}>
                {showNative ? "Hide" : "Show"} {natives.length} species that are possibly native here
              </button>
              {showNative && (
                <ol className="cards">
                  {natives.map((r) => (
                    <WatchCard key={r.id} row={r} rank={null} max={max} selected={selected === r.id} onSelect={() => setSelected(r.id)} revealed={false} arrived={null} stampDelay={0} />
                  ))}
                </ol>
              )}
            </div>
          )}
          <EngineStrip result={result} />
          {seen && <EngineStrip result={seen.result} extra="GBIF evidence" />}
          {reveal && <EngineStrip result={reveal.result} />}
        </div>
        <Detail row={sel} rank={sel ? ranked.findIndex((r) => r.id === sel.id) + 1 : 0} places={places} place={place} year={year} group={group} />
      </section>
    </div>
  );
}

const target_gbif = (places: PlaceRow[] | null, id: number) => places?.find((p) => p.id === id)?.gbif;

function Detail({ row, rank, places, place, year, group }: { row: WatchRow | null; rank: number; places: PlaceRow[]; place: number; year: number; group: string | null }) {
  const [path, setPath] = useState<{ id: number; name: string; year: number }[] | null>(null);
  const [similar, setSimilar] = useState<{ id: number; name: string; similarity: number; goneWhereThisHasNot: string[] }[] | null>(null);
  const [whatAt, setWhatAt] = useState<number | null>(null);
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

  if (!row) return <aside className="detail panel pad"><p className="muted">Pick a species to see the routes behind it.</p></aside>;
  const arcs = [...row.via].sort((a, b) => b.q - a.q).slice(0, 14).map((v) => ({ from: v.placeId, weight: v.q, label: `${v.place}: q ${v.q.toFixed(3)}, there since ${v.since}` }));
  const before = path?.filter((p) => p.year <= year) ?? [];
  const after = path?.filter((p) => p.year > year) ?? [];
  const candidates = places.filter((p) => p.id !== place && !before.some((b) => b.id === p.id));

  async function runWhatIf(at: number) {
    setWhatAt(at);
    setWhat(null);
    const r = await engine.query<{ ranked: { id: number }[] }>("whatif", { taxon: row!.id, at, place, asOf: year, limit: 200 });
    const list = r.rows[0]?.ranked ?? [];
    const idx = list.findIndex((x) => x.id === row!.id);
    setWhat({ rank: idx >= 0 ? idx + 1 : null, ms: r.ms });
  }

  return (
    <aside className="detail panel pad stack gap-16" aria-label={`Details for ${row.name}`}>
      <div>
        <span className="label">{rank > 0 ? `#${rank} on the list` : "Possibly native here"}</span>
        <h2 className="sci" style={{ fontSize: 24, marginTop: 4 }}>{row.name}</h2>
        {row.common && <p style={{ marginTop: 2 }}>{row.common}</p>}
        <p className="muted" style={{ fontSize: 14, marginTop: 4 }}>
          Recorded in {row.spread} places by {year === 2023 ? "today" : year}, first in {row.firstSeen}.
        </p>
      </div>
      <RouteMap places={places} target={place} arcs={arcs} />
      <div className="stack gap-8">
        <span className="label">Why it's here</span>
        <p style={{ fontSize: 15 }}>
          In the ten years before {year === 2023 ? "2010" : year}, species found in these places often turned up next in your chosen place. This species is already in {row.via.length} of them.
        </p>
        <div className="table-box">
          <table>
            <thead><tr><th>Route from</th><th className="n">Strength</th><th className="n">There since</th></tr></thead>
            <tbody>
              {[...row.via].sort((a, b) => b.q - a.q).slice(0, 6).map((v) => (
                <tr key={v.placeId}><td>{v.place}</td><td className="n">{v.q.toFixed(3)}</td><td className="n">{v.since}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="stack gap-8">
        <span className="label">Its journey so far</span>
        {!path ? <div className="skel" style={{ height: 40 }} /> : (
          <p style={{ fontSize: 14 }} className="muted">
            {before.slice(0, 12).map((p) => `${p.name} ${p.year}`).join(" → ")}
            {before.length > 12 && ` → … ${before.length - 12} more`}
            {after.length > 0 && <><br /><span style={{ color: "var(--text)" }}>Hidden until Reveal:</span> {after.length} later records</>}
          </p>
        )}
      </div>
      <div className="stack gap-8">
        <span className="label">What if it turns up somewhere new?</span>
        <select className="input" value={whatAt ?? ""} onChange={(e) => e.target.value && runWhatIf(Number(e.target.value))} aria-label="Suppose it is found in">
          <option value="">Suppose it is found in…</option>
          {candidates.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {what && (
          <p style={{ fontSize: 14 }}>
            It would rank <b>{what.rank ? `#${what.rank}` : "outside the top 200"}</b> {rank > 0 ? <>(now #{rank})</> : null}{group ? ` among ${group}` : ""}.{" "}
            <span className="muted">The sighting was written, scored and removed inside one Relate statement ({what.ms.toFixed(0)} ms), so the graph is unchanged.</span>
          </p>
        )}
      </div>
      <div className="stack gap-8">
        <span className="label">Spreads like this one</span>
        {year !== 2023 ? <p className="muted" style={{ fontSize: 14 }}>Shown for Today only: spread profiles use every record up to 2023, which would give away what happened after {year}.</p> : !similar ? <div className="skel" style={{ height: 60 }} /> : similar.length === 0 ? <p className="muted" style={{ fontSize: 14 }}>No close matches.</p> : (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
            {similar.slice(0, 5).map((s) => (
              <li key={s.id}><span className="sci">{s.name}</span> <span className="muted num">({s.similarity.toFixed(2)})</span>{s.goneWhereThisHasNot.length > 0 && <span className="muted"> · has reached {s.goneWhereThisHasNot.slice(0, 2).join(", ")}</span>}</li>
            ))}
          </ul>
        )}
        <p className="muted" style={{ fontSize: 12 }}>Vector search over each species' spread across the 12 world regions.</p>
      </div>
    </aside>
  );
}
