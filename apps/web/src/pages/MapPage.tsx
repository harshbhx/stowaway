// Map of routes: where a place's new species could come from, on real country shapes. Every place with a route
// in is shaded in one of five named classes, and the ten strongest get a line (all of them on request). A note
// says what shading is not: where species are now, or that pale places are safe. Tap a place to see, in a
// sentence, what moved from there. Beside the map: the routes in a list; under it: what is already close by,
// and the stepping-stone places.
import { Fragment, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { engine, useEngine } from "../engine/client";
import type { QueryResult } from "../engine/types";
import { yearLabel } from "../lib/data";
import { useHome } from "../lib/place";
import { the } from "../lib/names";
import { CountryMap } from "../ui/CountryMap";
import { YearControl } from "../ui/controls";
import { A, Chip, Note } from "../ui/kit";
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
const GROUPS: [string, string][] = [["all", "All"], ["insects", "Insects"], ["plants", "Plants"], ["other", "Other"]];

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

  return (
    <div className="app-page">
      <div className="app-head">
        <div className="app-head-text">
          <h1 className="app-title">Where could new species reach {target ? name : "your place"} from?</h1>
          <p className="quiet">The darker a country, the larger the share of its species that turned up in {name} in the ten years {learnFrom} to {learnTo}. Tap a country to see what moved.</p>
        </div>
        <div className="app-controls">
          <YearControl value={year} onChange={(y) => set("year", String(y))} />
          <div className="seg-field">
            <span className="seg-label" id="grp-l">Species</span>
            <SegmentedControl label="Species group" value={group} onChange={(v) => set("group", v === "all" ? null : v)} size="sm">
              {GROUPS.map(([v, l]) => <SegmentedControlItem key={v} value={v} label={l} />)}
            </SegmentedControl>
          </div>
        </div>
      </div>

      {error && <Note tone="caution" title="The query failed">{error}</Note>}

      <Guide id="map" title="How to read this map">
        <p>Shaded countries have sent foreign species to {name} before, and the lines show the ten strongest <Term k="route">routes</Term>. Pale doesn't mean safe: it may just mean fewer records.</p>
      </Guide>

      <div className="map-layout">
        <div className="map-main">
        <section className="card map-card big" aria-label={`Map of routes into ${name}`}>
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
        </section>
          <div className="map-under">
            <p className="small quiet">Shading shows the past: how strongly each country sent species to {name}. It is not where species are today, and a pale country is not a safe one.</p>
            {best.length > 10 && <button type="button" className="linklike small" onClick={() => setAllArcs((v) => !v)}>{allArcs ? "Show the ten strongest lines" : `Draw all ${best.length} routes`}</button>}
          </div>
          <section className="card" aria-labelledby="near-h">
            <div className="card-head"><div className="head-tip"><h2 id="near-h">Already within 800 km</h2><Tip k="nearby" /></div></div>
            {!near ? (
              <div className="mini-wait">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={26} index={i} />)}</div>
            ) : near.rows.length === 0 ? (
              <p className="empty">Nothing recorded within 800 km that isn't already here.</p>
            ) : (
              <ul className="near-list">
                {near.rows.map((r) => (
                  <li key={r.id}><span className="sci">{r.name}</span><span className="small quiet">{r.km} km, {r.near[0]}</span></li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="map-side">
          {pickedPlace && (
            <section className="card picked" aria-labelledby="picked-h">
              <div className="card-head">
                <h2 id="picked-h">From {pickedPlace.name}</h2>
                <button type="button" className="linklike small" onClick={() => set("from", null)}>Close</button>
              </div>
              {picked.length === 0 ? (
                <p className="card-body">No route from {the(pickedPlace.name)} into {name} was learned for {yearLabel(year)}: none of its species could have moved here in those years, or too few records exist.</p>
              ) : (
                <>
                  <ul className="picked-lines">
                    {picked.map((r) => (
                      <li key={r.group}>
                        <Chip group={r.group}>{r.group}</Chip>
                        <span><b>{r.moved} of {r.eligible}</b> {r.group === "other" ? "other species" : r.group} found in {the(pickedPlace.name)} but not in {name} by {learnFrom - 1} were recorded in {name} by {learnTo}.</span>
                      </li>
                    ))}
                  </ul>
                  <details className="more">
                    <summary>Route strength, as the model scores it</summary>
                    <dl className="kv">
                      <dt className="head">Species group</dt><dd className="head">In every 100</dd>
                      {picked.map((r) => (
                        <Fragment key={r.group}>
                          <dt>{r.group}</dt>
                          <dd>{in100(r.q)}</dd>
                        </Fragment>
                      ))}
                    </dl>
                    <p className="small quiet" style={{ margin: 0 }}>The same share, in every 100, smoothed toward the average route so a route seen in few species doesn't look stronger than it is. The <A href="/docs/model">model page</A> has the formula.</p>
                  </details>
                </>
              )}
              <div className="row-actions">
                <Button size="sm" label={`Make ${pickedPlace.name} your place`} onClick={() => { home.setHome(pickedPlace.id); setSp(new URLSearchParams({ place: String(pickedPlace.id), ...(year !== 2023 ? { year: String(year) } : {}) }), { replace: true }); }} />
              </div>
            </section>
          )}

          <section className="card" aria-labelledby="best-h">
            <div className="card-head">
              <div className="head-tip"><h2 id="best-h">Routes in</h2><Tip k="moved" /></div>
              <SegmentedControl label="Sort the routes by" value={sort} onChange={(v) => setSort(v === "q" ? "q" : "moved")} size="sm">
                <SegmentedControlItem value="moved" label="Most species" />
                <SegmentedControlItem value="q" label="Strongest" />
              </SegmentedControl>
            </div>
            {!routes ? (
              <div className="mini-wait">{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} height={30} index={i} />)}</div>
            ) : best.length === 0 ? (
              <p className="empty">No routes into {name} for this year and group.</p>
            ) : (
              <ol className="route-list">
                {listed.slice(0, 12).map((r, i) => (
                  <li key={r.id}>
                    <button type="button" aria-pressed={from === r.id} onClick={() => set("from", String(r.id))}>
                      <span className="mini-rank">{i + 1}</span>
                      <span className="rl-name">
                        {r.name}
                        <span className="small quiet">{sort === "q" ? `${r.group === "other" ? "other species" : r.group}: about ${in100(r.q)} in every 100` : `${r.moved.toLocaleString("en")} of ${r.eligible.toLocaleString("en")} moved`}</span>
                      </span>
                      <span className="rl-bar" aria-hidden="true"><i style={{ width: `${(sort === "q" ? r.q / maxQ : r.moved / maxMoved) * 100}%` }} /></span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            {routes && thin > 0 && (
              <p className="small quiet" style={{ margin: 0 }}>
                {showThin ? "Showing" : "Hiding"} {thin} routes learned from fewer than {MIN_EVIDENCE} species. <button type="button" className="linklike" onClick={() => setShowThin((v) => !v)}>{showThin ? "Hide them" : "Show them"}</button>
              </p>
            )}
          </section>


        </aside>
      </div>

      <section className="card" aria-labelledby="hubs">
        <div className="card-head"><div className="head-tip"><h2 id="hubs">Stepping-stone places, {learnFrom} to {learnTo}</h2><Tip k="hub" /></div></div>
        <p className="card-body">The places the world's new species most often came through on their way somewhere else: species recorded there that then turned up next in a place its routes lead to. A description of the past, not a warning: the early-warning effect held for 2000 but not for 1990 (<A href={`${REPO}/blob/main/results/HUBS.md`}>the check</A>).</p>
        {!hubs ? <Skeleton height={120} /> : (
          <ol className="hub-list">
            {hubs.rows.map((h, i) => (
              <li key={h.id}>
                <span className="brank">{i + 1}</span>
                <span><b>{h.name}</b><span className="small quiet"> {h.subregion}</span></span>
                <span className="hub-bar" aria-hidden="true"><i style={{ width: `${(h.moved / Math.max(hubs.rows[0].moved, 1)) * 100}%` }} /></span>
                <span className="num">{h.moved} species, to {h.reach} places</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <QueryStrip result={routes as QueryResult | null} />
    </div>
  );
}
