import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { engine, useEngine } from "../engine/client";
import type { QueryResult } from "../engine/types";
import { CountryPicker, YearRail } from "../components/controls";
import { RouteMap } from "../components/RouteMap";
import { EngineStrip, Loader, Note } from "../components/ui";
import { usePlaces, yearLabel } from "../lib/data";

interface RouteRow { id: number; name: string; group: string; q: number; moved: number; eligible: number; lat: number; lon: number }
interface NearRow { id: number; name: string; group: string; km: number; near: string[] }

export function Routes() {
  const places = usePlaces();
  const { info } = useEngine();
  const [sp, setSp] = useSearchParams();
  const place = Number(sp.get("place") ?? 80);
  const year = Number(sp.get("year") ?? 2000);
  const [routes, setRoutes] = useState<QueryResult<RouteRow> | null>(null);
  const [near, setNear] = useState<QueryResult<NearRow> | null>(null);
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
        engine.query<RouteRow>("routes_into", { place, asOf: year, limit: 30 }),
        engine.query<NearRow>("near_border", { place, asOf: year, km: 800, limit: 12 }),
      ]))
      .then(([r, n]) => live && (setRoutes(r), setNear(n)))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [info, place, year]);

  if (!info || !places) return <div className="wrap" style={{ paddingTop: 48 }}><Loader /></div>;
  const target = places.find((p) => p.id === place);
  // one arc per source place, strongest group
  const best = new Map<number, RouteRow>();
  for (const r of routes?.rows ?? []) if (!best.has(r.id) || best.get(r.id)!.q < r.q) best.set(r.id, r);
  const capsule = info.capsules.includes(year) ? year : 2000;
  const from = capsule === 2023 ? 2001 : capsule - 9;
  const until = capsule === 2023 ? 2010 : capsule;
  return (
    <div className="wrap app">
      <aside className="rail-col">
        <div>
          <span className="label">Routes</span>
          <h1 style={{ fontSize: 30, marginTop: 6 }}>Where {target?.name}'s new species come from</h1>
        </div>
        <CountryPicker places={places} value={place} onChange={(id) => set("place", String(id))} />
        <YearRail value={year} onChange={(y) => set("year", String(y))} />
        <Note>
          A route's strength is the share of species that were in the source place (and not here) by {from - 1} and were first recorded here between {from} and {until}, smoothed towards the average so a few sightings can't make a strong route.
        </Note>
      </aside>
      <section className="stack gap-24">
        {error && <Note tone="caution">{error}</Note>}
        <RouteMap places={places} target={place} arcs={[...best.values()].map((r) => ({ from: r.id, weight: r.q, label: `${r.name} (${r.group}): ${r.q.toFixed(3)}` }))} />
        <div className="stack gap-12">
          <h2 style={{ fontSize: 22 }}>Strongest routes into {target?.name}, learned {from} to {until}</h2>
          <div className="table-box">
            <table>
              <thead><tr><th>From</th><th>Species group</th><th className="n">Strength</th><th className="n">Moved</th><th className="n">Could have</th></tr></thead>
              <tbody>
                {(routes?.rows ?? []).slice(0, 20).map((r) => (
                  <tr key={`${r.id}-${r.group}`}><td>{r.name}</td><td>{r.group}</td><td className="n">{r.q.toFixed(3)}</td><td className="n">{r.moved}</td><td className="n">{r.eligible}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <EngineStrip result={routes as QueryResult | null} />
        </div>
        <div className="stack gap-12">
          <h2 style={{ fontSize: 22 }}>Already within 800 km, as of {yearLabel(year)}</h2>
          <p className="muted">Closest first. Distance is between place centres, from Relate's point index.</p>
          <div className="table-box">
            <table>
              <thead><tr><th>Species</th><th>Group</th><th className="n">km</th><th>Nearest places</th></tr></thead>
              <tbody>
                {(near?.rows ?? []).map((r) => (
                  <tr key={r.id}><td className="sci">{r.name}</td><td>{r.group}</td><td className="n">{r.km}</td><td>{r.near.join(", ")}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <EngineStrip result={near as QueryResult | null} />
        </div>
      </section>
    </div>
  );
}
