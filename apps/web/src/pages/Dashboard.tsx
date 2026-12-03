// Overview: the visitor's place at a glance. The ten species most likely to be recorded there next (from the
// sealed forecast at once, then Relate's live answer), the map of where they ride in from, what is already
// close by, how the method did here last time, a question for the agent and the shortlist.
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
import { Chip } from "../ui/kit";
import { CountryMap } from "../ui/CountryMap";
import { Download, LinkIcon } from "../ui/icons";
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

function Kpi({ label, value, sub, loading }: { label: string; value?: React.ReactNode; sub?: React.ReactNode; loading?: boolean }) {
  return (
    <div className="kpi">
      <span className="kpi-l">{label}</span>
      {loading ? <><Skeleton height={26} width="70%" /><Skeleton height={14} width="50%" /></> : <><span className="kpi-v">{value}</span><span className="kpi-s">{sub}</span></>}
    </div>
  );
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
  const max = top?.score ?? 1;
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
          <p className="quiet">The foreign species most likely to be recorded here next, from every first record up to 2023, and the routes they would ride in on.</p>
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
          <span><b>Preparing the graph in your browser, {Math.round(stage.pct * 100)}%.</b> The list below is the forecast sealed on {q.quick?.sealedOn ?? "3 December"}; routes, the map and the details fill in when the graph is ready. Next time it opens at once.</span>
        </div>
      )}

      <div className="kpis">
        <Kpi label="Most likely next" loading={!top} value={top?.common ?? <i>{top?.name}</i>} sub={top && <>{top.common && <i>{top.name}</i>} <Chip group={top.group}>{top.fine || GROUP_NAME[top.group]}</Chip></>} />
        <Kpi label="Biggest source" loading={!d.routes} value={source && source.moved > 0 ? source.name : "No routes learned"} sub={source && source.moved > 0 ? `${source.moved} of its species were first recorded here from 2001 to 2010` : "Too few records here"} />
        <Kpi label="Already within 800 km" loading={d.near == null} value={d.near?.toLocaleString()} sub={`species recorded nearby but not yet in ${name}`} />
        <Kpi
          label="Last time, here"
          loading={d.track == null}
          value={d.track === "none" || d.track == null ? "Not enough data" : <><span className="good">{d.track.hits}</span> of {d.track.of}</>}
          sub={d.track === "none" ? "No list could be made for 2000" : "on its list made in 2000 were recorded by 2010"}
        />
      </div>

      <div className="dash-cols">
        <div className="dash-col">
        <section className="card map-card" aria-labelledby="map-h">
          <div className="card-head">
            <h2 id="map-h">Where new species come from</h2>
            <RouterLink className="card-link" to="/map">Open the map</RouterLink>
          </div>
          <CountryMap
            places={places}
            target={id}
            routes={best.map((r) => ({ from: r.id, q: r.q }))}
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
        <section className="card" aria-labelledby="track-h">
          <div className="card-head"><h2 id="track-h">Was it right before?</h2></div>
          <p className="card-body">
            The same method, run on the graph as it stood at the end of 2000 with nothing after it, then checked against the next ten years.
            {d.track && d.track !== "none" && <> For {name}, <b>{d.track.hits} of {d.track.of}</b> species on that list were recorded by 2010.</>}
          </p>
          <Button size="sm" label="See that list, revealed" href={`/watch?place=${id}&year=2000&group=all&reveal=1`} />
        </section>
        </div>
        <div className="dash-col">
        <section className="card list-card" aria-labelledby="list-h">
          <div className="card-head">
            <h2 id="list-h">Top {shown?.length || SHOW / 2} to watch</h2>
            <span className={live ? "live-tag on" : "live-tag"}>{live ? "Live from Relate" : "Sealed forecast"}</span>
          </div>
          {!shown ? (
            <div className="mini-wait">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={44} index={i} />)}</div>
          ) : shown.length === 0 ? (
            <p className="empty">Too few first records have been published for {name} to learn routes into it. Try a neighbour.</p>
          ) : (
            <ol className="mini-list">
              {shown.map((r, i) => (
                <li key={r.id}>
                  <span className="mini-rank">{i + 1}</span>
                  <span className="mini-name">
                    <span className="sci">{r.name}</span>
                    <span className="mini-sub">{r.common ? `${r.common}, ` : ""}{(r.fine || GROUP_NAME[r.group]).toLowerCase()}</span>
                  </span>
                  <span className="mini-bar" role="img" aria-label={`score ${r.score.toFixed(3)}`}><i style={{ width: `${Math.max(6, (r.score / max) * 100)}%` }} /></span>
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
