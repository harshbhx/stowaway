import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Table } from "@astryxdesign/core/Table";
import { engine, useEngine } from "../engine/client";
import type { QueryResult } from "../engine/types";
import { usePlaces, yearLabel } from "../lib/data";
import { PlacePicker, YearControl } from "../ui/controls";
import { A, Chip, Loader, Note, PageHead, SectionHead } from "../ui/kit";
import { REPO } from "../ui/Shell";
import { QueryStrip } from "../ui/query";
import { RouteMap } from "../ui/RouteMap";

interface RouteRow { id: number; name: string; group: string; q: number; moved: number; eligible: number; lat: number; lon: number }
interface NearRow { id: number; name: string; group: string; km: number; near: string[] }
/** Routes learned from fewer species than this are mostly prior, so the table hides them unless asked. */
const MIN_EVIDENCE = 3;
interface HubRow { id: number; name: string; subregion: string; moved: number; reach: number }

export function Routes() {
  const places = usePlaces();
  const { info } = useEngine();
  const [sp, setSp] = useSearchParams();
  const place = Number(sp.get("place") ?? 80);
  const year = Number(sp.get("year") ?? 2000);
  const [routes, setRoutes] = useState<QueryResult<RouteRow> | null>(null);
  const [near, setNear] = useState<QueryResult<NearRow> | null>(null);
  const [hubs, setHubs] = useState<QueryResult<HubRow> | null>(null);
  const [showThin, setShowThin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    n.set(k, v);
    setSp(n, { replace: true });
  };

  useEffect(() => {
    if (!info) return;
    let live = true;
    setError(null);
    engine
      .routes(year)
      .then(() => Promise.all([
        engine.query<RouteRow>("routes_into", { place, asOf: year, limit: 120 }),
        engine.query<NearRow>("near_border", { place, asOf: year, km: 800, limit: 12 }),
        engine.query<HubRow>("hubs", { asOf: year, group: null, limit: 12 }),
      ]))
      .then(([r, n, h]) => live && (setRoutes(r), setNear(n), setHubs(h)))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [info, place, year]);

  if (!info || !places) return <div className="wrap" style={{ paddingBlock: 48 }}><Loader /></div>;
  const target = places.find((p) => p.id === place);
  // one arc per source place, strongest group
  const best = new Map<number, RouteRow>();
  for (const r of routes?.rows ?? []) if (!best.has(r.id) || best.get(r.id)!.q < r.q) best.set(r.id, r);
  const thin = (routes?.rows ?? []).filter((r) => r.eligible < MIN_EVIDENCE).length;
  const from = year === 2023 ? 2001 : year - 9;
  const until = year === 2023 ? 2010 : year;
  const bar = (
    <div className="console-bar" style={{ gridTemplateColumns: "minmax(220px, 320px) minmax(300px, 420px)" }}>
      <PlacePicker places={places} value={place} onChange={(id) => set("place", String(id))} />
      <YearControl value={year} onChange={(y) => set("year", String(y))} />
    </div>
  );
  return (
    <>
      <PageHead title={<>Routes into {target?.name}</>} controls={bar}>
        Where {target?.name}'s new species come from: the routes learned from {from} to {until}. A route's strength is the share of species that were in the source place (and not here) by {from - 1} and were first recorded here in those years, smoothed towards the average so a few sightings can't make a strong route.
      </PageHead>
      <div className="wrap page" style={{ gap: 40 }}>
        {error && <Note tone="caution" title="The query failed">{error}</Note>}
        <RouteMap places={places} target={place} arcs={[...best.values()].map((r) => ({ from: r.id, weight: r.q, label: `${r.name} (${r.group}): ${r.q.toFixed(3)}` }))} />
        <div className="two" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)" }}>
          <section style={{ display: "grid", gap: 14, alignContent: "start" }}>
            <h2 className="h2">Strongest routes in</h2>
            <div className="scroll-x">
              <Table
                idKey="key"
                hasHover
                data={(routes?.rows ?? []).filter((r) => showThin || r.eligible >= MIN_EVIDENCE).slice(0, 20).map((r) => ({ key: `${r.id}-${r.group}`, name: r.name, group: r.group, q: r.q.toFixed(3), moved: String(r.moved), eligible: String(r.eligible) }))}
                columns={[
                  { key: "name", header: "From" },
                  { key: "group", header: "Species group", renderCell: (r) => <Chip group={r.group}>{r.group}</Chip> },
                  { key: "q", header: "Strength", align: "end" },
                  { key: "moved", header: "Moved", align: "end" },
                  { key: "eligible", header: "Could have", align: "end" },
                ]}
              />
            </div>
            <p className="body small">
              {showThin ? "Showing every route, including those learned from fewer than " : "Hidden: routes learned from fewer than "}{MIN_EVIDENCE} species of their group ({thin} of them). Their strength is mostly borrowed from all species moving between the same two places.{" "}
              <button type="button" className="linklike" onClick={() => setShowThin((v) => !v)}>{showThin ? "Hide them" : "Show them"}</button>
            </p>
            <QueryStrip result={routes as QueryResult | null} />
          </section>
          <section style={{ display: "grid", gap: 14, alignContent: "start" }}>
            <h2 className="h2">Already within 800 km, as of {yearLabel(year)}</h2>
            <p className="body small">Closest first. Distance is between place centres, from Relate's point index.</p>
            <div className="scroll-x">
              <Table
                idKey="id"
                hasHover
                data={(near?.rows ?? []).map((r) => ({ id: String(r.id), name: r.name, group: r.group, km: String(r.km), near: r.near.join(", ") }))}
                columns={[
                  { key: "name", header: "Species", renderCell: (r) => <span className="sci">{r.name}</span> },
                  { key: "group", header: "Group", renderCell: (r) => <Chip group={r.group}>{r.group}</Chip> },
                  { key: "km", header: "km", align: "end" },
                  { key: "near", header: "Nearest places" },
                ]}
              />
            </div>
            <QueryStrip result={near as QueryResult | null} />
          </section>
        </div>

        <section aria-labelledby="hubs" style={{ display: "grid", gap: 16 }}>
          <SectionHead id="hubs" title="Stepping-stone places">
            The places the world's new species most often came through on their way somewhere else, from {from} to {until}: for each, the number of species recorded there that then turned up next in a place its routes lead to. Researchers found the same kind of hubs in first-record data and suggested watching them as an early warning (Capinha and others, 2023).
          </SectionHead>
          <div className="two" style={{ gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, 0.9fr)", alignItems: "start" }}>
            <RouteMap places={places} target={null} arcs={[]} marks={(hubs?.rows ?? []).map((h, i) => ({ id: h.id, kind: "cand" as const, label: `${i + 1}. ${h.name}: ${h.moved} species moved on` }))} label={`The ${hubs?.rows.length ?? 12} stepping-stone places as of ${yearLabel(year)}`} />
            <ol className="hub-list">
              {(hubs?.rows ?? []).map((h, i) => (
                <li key={h.id}>
                  <span className="brank">{i + 1}</span>
                  <span><b>{h.name}</b><span className="small quiet"> {h.subregion}</span></span>
                  <span className="hub-bar" aria-hidden="true"><i style={{ width: `${(h.moved / Math.max(hubs!.rows[0].moved, 1)) * 100}%` }} /></span>
                  <span className="num">{h.moved} species, to {h.reach} places</span>
                </li>
              ))}
            </ol>
          </div>
          <Note tone="caution" title="A description, not a forecast">
            We checked whether a species newly recorded in one of these places went on to spread further than one recorded elsewhere. It did for the lists made in 2000 (1.30 times as many new places), but not for 1990 (0.72 times). Densely recorded places also look like hubs partly because they record more. <A href={`${REPO}/blob/main/results/HUBS.md`} color="inherit" hasUnderline>The check and its numbers</A>.
          </Note>
          <QueryStrip result={hubs as QueryResult | null} />
        </section>
      </div>
    </>
  );
}
