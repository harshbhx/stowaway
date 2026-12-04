// Overview: the visitor's place at a glance, written for someone who has never seen a watch list.
// Pip's note says what the page is; a summary says the answer in a sentence; the track record is counted
// in squares; every species on the list shows where it would come from, in words, not a score.
// Then the map, what to do if you see one, a question for the agent and the shortlist.
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useToast } from "@astryxdesign/core/Toast";
import { localShortlist } from "../agent/shortlist";
import { engine } from "../engine/client";
import { download, watchListCsv } from "../lib/csv";
import { fetchList, rankList, SHOW, TODAY } from "../lib/lists";
import { CountryMap } from "../ui/CountryMap";
import { Download, LinkIcon } from "../ui/icons";
import { Squares } from "../ui/PerHundred";
import { Guide } from "../ui/pip/Guide";
import { Pip } from "../ui/pip/Pip";
import { Term } from "../ui/Term";
import type { WatchRow } from "../engine/types";
import { useQuick } from "../ui/QuickBoard";
import { ShortlistButton } from "../ui/ShortlistButton";
import { GROUP_NAME } from "../ui/WatchCard";

interface RouteRow { id: number; name: string; group: string; q: number; moved: number; eligible: number }
/** Routes learned from fewer species than this are mostly prior; the map page shows them on request. */
const MIN_EVIDENCE = 3;
interface Track { hits: number; of: number }

/** The parts of the overview that need the graph: today's routes, what is close by, and last time's score. */
function useDetails(place: number | null, ready: boolean) {
  const [routes, setRoutes] = useState<RouteRow[] | null>(null);
  const [near, setNear] = useState<number | null>(null);
  const [track, setTrack] = useState<Track | null | "none">(null);
  useEffect(() => {
    if (!ready || place == null) return;
    let live = true;
    setRoutes(null);
    setNear(null);
    setTrack(null);
    (async () => {
      await engine.routes(TODAY);
      const [r, n] = await Promise.all([
        engine.query<RouteRow>("routes_into", { place, asOf: TODAY, limit: 200 }),
        engine.query<{ id: number }>("near_border", { place, asOf: TODAY, km: 800, limit: 2000 }),
      ]);
      if (!live) return;
      setRoutes(r.rows);
      setNear(n.rows.length);
      // how the list made with records up to 2000 did over 2001 to 2010
      await engine.routes(2000);
      const got = await fetchList({ place, year: 2000, group: null });
      const { ranked } = rankList(got.rows, got.seen);
      if (!ranked.length) return live && setTrack("none");
      const rev = await engine.query<{ id: number }>("reveal", { place, asOf: 2000, ids: ranked.map((x) => x.id) });
      if (live) setTrack({ hits: rev.rows.length, of: ranked.length });
    })().catch(() => live && setTrack("none"));
    return () => {
      live = false;
    };
  }, [place, ready]);
  return { routes, near, track };
}

/** Where a species would come from, in words: its two strongest routes in, and how many more. */
function fromWhere(r: WatchRow): string | null {
  if (!r.via?.length) return null;
  const by = [...r.via].sort((a, b) => b.q - a.q);
  const names = by.slice(0, 2).map((v) => v.place);
  const more = by.length - names.length;
  return `Already in ${names.join(" and ")}${more > 0 ? ` and ${more} more place${more > 1 ? "s" : ""}` : ""} with routes here`;
}

/** What a list is made of, in words, by its finer groups: "fishes (3), birds (2), fungi (2) and 3 more". */
function mix(rows: WatchRow[]): string {
  const n = new Map<string, number>();
  for (const r of rows) {
    const kind = (r.fine || `${GROUP_NAME[r.group]}s`).toLowerCase();
    n.set(kind, (n.get(kind) ?? 0) + 1);
  }
  const kinds = [...n].sort((a, b) => b[1] - a[1]);
  const shown = kinds.length <= 4 ? kinds : kinds.slice(0, 3);
  const rest = rows.length - shown.reduce((t, [, c]) => t + c, 0);
  const parts = shown.map(([k, c]) => `${k} (${c})`);
  if (rest > 0) parts.push(`${rest} more`);
  return parts.join(", ").replace(/, ([^,]*)$/, " and $1");
}

/** A species' everyday name when it has one, else its scientific name (set in italics, as names are). */
function Named({ r }: { r: WatchRow }) {
  return r.common ? <>{r.common}</> : <i>{r.name}</i>;
}

export function Dashboard() {
  const q = useQuick();
  const { info, stage, target, shown, live, places, id } = q;
  const d = useDetails(id, !!info);
  const nav = useNavigate();
  const toast = useToast();
  const short = useSyncExternalStore(localShortlist.subscribe, localShortlist.list, localShortlist.list);
  const [ask, setAsk] = useState("");
  const name = target?.name ?? "your place";
  const best = useMemo(() => {
    const m = new Map<number, RouteRow>();
    for (const r of d.routes ?? []) if (r.eligible >= MIN_EVIDENCE && (!m.has(r.id) || m.get(r.id)!.q < r.q)) m.set(r.id, r);
    return [...m.values()].sort((a, b) => b.q - a.q);
  }, [d.routes]);
  /** the place that sent the most species here in the learning decade, all groups together */
  const source = useMemo(() => {
    const m = new Map<number, { name: string; moved: number }>();
    for (const r of d.routes ?? []) m.set(r.id, { name: r.name, moved: (m.get(r.id)?.moved ?? 0) + r.moved });
    return [...m.values()].sort((a, b) => b.moved - a.moved)[0];
  }, [d.routes]);
  const top = shown?.[0];
  /** the places the listed species would ride in from, heaviest first (the same routes the start page's globe draws) */
  const fromNames = q.routes.slice(0, 3).map((r) => places?.find((p) => p.id === r.from)?.name).filter((n): n is string => !!n);
  const mine = short.filter((s) => s.place_id === id);

  const share = async () => {
    const url = `${location.origin}/watch?place=${id}&year=${TODAY}&group=all`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ body: `Link copied. It opens ${name}'s list.` });
    } catch {
      toast({ body: url, type: "error" });
    }
  };
  const csv = () => {
    if (!shown || !live) return;
    download(`stowaway-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-today.csv`, watchListCsv({ place: name, asOf: "today", group: "All species", rows: shown, url: `${location.origin}/watch?place=${id}&year=${TODAY}&group=all` }));
  };
  const suggestions = [`What should ${name} watch for next?`, top ? `Why is ${top.common ? `the ${top.common}` : top.name} on ${name}'s list?` : null, `Which plants could reach ${name}?`].filter(Boolean) as string[];

  return (
    <div className="app-page">
      <div className="app-head">
        <div className="app-head-text">
          <h1 className="app-title">{target ? name : <Skeleton height={34} width={220} />}</h1>
          <p className="quiet">What could turn up in {name} next, and where it would come from. Built from every first record up to 2023.</p>
        </div>
        <div className="app-actions">
          <Button size="sm" label="Copy link" icon={<Icon icon={LinkIcon} size="sm" />} onClick={() => void share()} isDisabled={id == null} />
          <Button size="sm" label="CSV" tooltip={live ? "Download this list as a CSV file" : "Ready when the graph is"} icon={<Icon icon={Download} size="sm" />} onClick={csv} isDisabled={!live} />
          <Button size="sm" variant="primary" label="Open the full list" href={`/watch?place=${id}&year=${TODAY}&group=all`} />
        </div>
      </div>

      {!info && (
        <div className="first-visit" role="status">
          <span className="spinner" aria-hidden="true" />
          <span><b>Getting the records ready in your browser: {Math.round(stage.pct * 100)}%.</b> Until then the list shows the forecast we sealed on {q.quick?.sealedOn ?? "3 December"}; the map and the details fill in after. This happens on your first visit only.</span>
        </div>
      )}

      <Guide
        id="dashboard"
        title={`What you're looking at: ${name}'s overview`}
        action={<><Button size="sm" label="Open the map" href="/map" /><Button size="sm" variant="ghost" label="How to read a list" href="/docs/guide" /></>}
      >
        <p>The list shows the foreign species most likely to be recorded in {name} next, most likely first. None of them is recorded here yet. The map shows where they would come from: the darker a country, the more species have moved from there to {name} before.</p>
      </Guide>

      <div className="dash-top">
        <section className="card summary-card" aria-labelledby="sum-h">
          <h2 id="sum-h" className="card-kicker">In short</h2>
          {top && d.routes && live ? (
            <p className="summary">
              The species most likely to be recorded in {name} next is <b><Named r={top} /></b>{top.common && <> (<i>{top.name}</i>)</>}, {(top.fine || GROUP_NAME[top.group]).toLowerCase()}.{" "}
              {fromNames.length > 0 ? <>Most of the list would come by <Term k="route">routes</Term> from <b>{fromNames.join(", ").replace(/, ([^,]*)$/, " and $1")}</b>.</> : <>Too few records have been published for {name} to learn strong routes into it.</>}{" "}
              {d.near != null && d.near > 0 && <><b>{d.near.toLocaleString()}</b> more foreign species are already recorded within 800 km.</>}
            </p>
          ) : (
            <div className="summary-wait"><Skeleton height={18} width="92%" /><Skeleton height={18} width="80%" index={1} /><Skeleton height={18} width="56%" index={2} /></div>
          )}
          <dl className="facts">
            <div><dt>In the top {shown?.length || 10}</dt><dd>{shown?.length ? mix(shown) : <Skeleton height={16} width={120} />}</dd></div>
            <div><dt>Biggest <Term k="source">source</Term></dt><dd>{!d.routes ? <Skeleton height={16} width={120} /> : source && source.moved > 0 ? <>{source.name} <span className="quiet">{source.moved} species moved here, 2001 to 2010</span></> : "No routes learned yet"}</dd></div>
            <div><dt><Term k="nearby">Within 800 km</Term></dt><dd>{d.near == null ? <Skeleton height={16} width={80} /> : <>{d.near.toLocaleString()} <span className="quiet">species close by, not yet here</span></>}</dd></div>
          </dl>
        </section>
        <section className="card track-card" aria-labelledby="track-h">
          <h2 id="track-h" className="card-kicker"><Term k="backtest">Last time, here</Term></h2>
          {d.track == null ? (
            <div className="summary-wait"><Skeleton height={64} width={168} /><Skeleton height={16} width="80%" index={1} /></div>
          ) : d.track === "none" ? (
            <p className="card-body">Too few records here in 2000 to make a list then, so there is nothing to check yet.</p>
          ) : (
            <>
              <Squares filled={d.track.hits} of={d.track.of} label={`${d.track.hits} of ${d.track.of} species on ${name}'s list from 2000 were recorded by 2010`} />
              <p className="card-body">We made {name}'s list from the records up to 2000. <b>{d.track.hits} of its {d.track.of}</b> species were recorded here by 2010 (green). {d.track.hits <= 2 ? "Lists for places with few records miss more often." : "Most names still miss; the list says where to look first."}</p>
              <Button size="sm" label="See that list, checked" href={`/watch?place=${id}&year=2000&group=all&reveal=1`} />
            </>
          )}
        </section>
      </div>

      <div className="dash-cols">
        <div className="dash-col">
        <section className="card map-card" aria-labelledby="map-h">
          <div className="card-head">
            <h2 id="map-h">Where they would come from</h2>
            <RouterLink className="card-link" to="/map">Open the map</RouterLink>
          </div>
          <CountryMap
            places={places}
            target={id}
            routes={best.map((r) => ({ from: r.id, q: r.q }))}
            arcs={10}
            onPick={(p) => nav(`/map?from=${p}`)}
            label={target ? `Map of the routes into ${name}${best.length ? `, strongest from ${best.slice(0, 5).map((r) => r.name).join(", ")}` : ""}` : "World map"}
          />
        </section>
        <section className="card" aria-labelledby="ask-h">
          <div className="card-head"><h2 id="ask-h">Ask about {name}</h2></div>
          <form className="quick-ask" onSubmit={(e) => { e.preventDefault(); if (ask.trim()) nav(`/ask?q=${encodeURIComponent(ask.trim())}`); }}>
            <label className="visually-hidden" htmlFor="dash-ask">Your question</label>
            <input id="dash-ask" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={`Ask anything about ${name}`} autoComplete="off" />
            <Button type="submit" variant="primary" size="sm" label="Ask" isDisabled={!ask.trim()} />
          </form>
          <ul className="chips">
            {suggestions.map((s) => <li key={s}><RouterLink to={`/ask?q=${encodeURIComponent(s)}`}>{s}</RouterLink></li>)}
          </ul>
        </section>
        <section className="card seen-card" aria-labelledby="seen-h">
          <div className="card-head"><h2 id="seen-h">Think you've seen one?</h2></div>
          <ol className="seen-steps">
            <li>Note where and when you saw it.</li>
            <li>Take a clear photo, with something for scale.</li>
            <li>Leave it where it is, so you don't spread it.</li>
          </ol>
          <p className="card-body">Then tell your country's plant-protection office (find yours on the <a href="https://www.ippc.int/en/countries/">IPPC country pages</a>) or its environment agency. You can also share the photo on <a href="https://www.inaturalist.org">iNaturalist</a>, where people help name it.</p>
        </section>
        </div>
        <div className="dash-col">
        <section className="card list-card" aria-labelledby="list-h">
          <div className="card-head">
            <h2 id="list-h">Top {shown?.length || SHOW / 2} to <Term k="watchlist">watch</Term></h2>
            <span className={live ? "live-tag on" : "live-tag"}>{live ? "Live from Relate" : "Sealed forecast"}</span>
          </div>
          {!shown ? (
            <div className="mini-wait">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={44} index={i} />)}</div>
          ) : shown.length === 0 ? (
            <div className="empty-pip"><Pip mood="curious" size={64} /><p>Too few first records have been published for {name} to learn routes into it. That means fewer records, not less risk. Try a neighbour in the sidebar.</p></div>
          ) : (
            <ol className="mini-list">
              {shown.map((r, i) => (
                <li key={r.id}>
                  <span className="mini-rank">{i + 1}</span>
                  <span className="mini-name">
                    <span className={r.common ? "common" : "sci"}>{r.common ?? r.name}</span>
                    <span className="mini-sub">{r.common && <i>{r.name}</i>}{r.common ? ", " : ""}{(r.fine || GROUP_NAME[r.group]).toLowerCase()}</span>
                    {fromWhere(r) && <span className="mini-why">{fromWhere(r)}</span>}
                  </span>
                  <span className="mini-act">
                    <Button size="sm" variant="ghost" label={`Ask why ${r.common ?? r.name} is on the list`} href={`/ask?q=${encodeURIComponent(`Why is ${r.common ? `the ${r.common}` : r.name} on ${name}'s list?`)}`}>Why?</Button>
                    {id != null && <ShortlistButton compact row={r} place={id} placeName={name} year={TODAY} />}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="card" aria-labelledby="short-h">
          <div className="card-head">
            <h2 id="short-h">Your shortlist</h2>
            <RouterLink className="card-link" to="/shortlist">{short.length ? `All ${short.length}` : "Open"}</RouterLink>
          </div>
          {mine.length === 0 ? (
            <p className="card-body">Nothing saved for {name} yet. Press the bookmark beside a species to keep it here.</p>
          ) : (
            <ul className="short-mini">
              {mine.slice(0, 4).map((s) => <li key={s.species_id}><span className="sci">{s.name}</span>{s.common && <span className="quiet"> {s.common}</span>}</li>)}
            </ul>
          )}
        </section>
        </div>
      </div>
    </div>
  );
}
