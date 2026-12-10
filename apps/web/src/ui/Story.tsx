// "How a species reaches the list": the model explained on one map, one step per scroll.
// The map stays pinned while five short passages scroll past it; each passage changes what the map shows.
// Every number comes from Relate in this tab: the mosquito's journey (species_path), the routes into Spain
// (routes_into), the routes it already sits on (watchlist) and what happened next (reveal).
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { engine, useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import { project, useMap, usePlaces } from "../lib/data";
import { mapPoint } from "../lib/mapPoint";

const SPAIN = 80;
const TIGER = 6178; // Aedes albopictus
type Stop = { id: number; name: string; year: number };
type RouteIn = { id: number; name: string; group: string; q: number };

function useStoryData() {
  const { info } = useEngine();
  const [journey, setJourney] = useState<Stop[] | null>(null);
  const [routes, setRoutes] = useState<RouteIn[] | null>(null);
  const [row, setRow] = useState<WatchRow | null>(null);
  const [arrived, setArrived] = useState<number | null>(null);
  useEffect(() => {
    if (!info) return;
    let live = true;
    (async () => {
      await engine.routes(2000);
      const [path, into, wl, rev] = await Promise.all([
        engine.query<Stop>("species_path", { id: TIGER }),
        engine.query<RouteIn>("routes_into", { place: SPAIN, asOf: 2000, limit: 120 }),
        engine.query<WatchRow>("watchlist", { place: SPAIN, asOf: 2000, limit: 5, group: "insects", fine: null }),
        engine.query<{ id: number; arrived: number }>("reveal", { place: SPAIN, asOf: 2000, ids: [TIGER] }),
      ]);
      if (!live) return;
      setJourney(path.rows);
      setRoutes(into.rows.filter((r) => r.group === "insects"));
      setRow(wl.rows.find((r) => r.id === TIGER) ?? null);
      setArrived(rev.rows[0]?.arrived ?? null);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [info]);
  return { journey, routes, row, arrived };
}

export function Story() {
  const places = usePlaces();
  const map = useMap();
  const { journey, routes, row, arrived } = useStoryData();
  const [step, setStep] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setStep(Number((e.target as HTMLElement).dataset.step));
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const byId = useMemo(() => new Map((places ?? []).map((p) => [p.id, p])), [places]);
  const spain = byId.get(SPAIN);
  const [sx, sy] = spain ? project(mapPoint(spain)[1], mapPoint(spain)[0]) : [0, 0];
  const before = (journey ?? []).filter((s) => s.year <= 2000);
  const viaIds = new Set((row?.via ?? []).map((v) => v.placeId));
  const first = before[0];
  const ready = !!(journey && routes && row);

  const steps: { title: string; body: string }[] = [
    {
      title: "267 places keep records of foreign species",
      body: "Each dot is a country or an island. FirstRecords lists the year each foreign species was first found in each of them: 79,621 records.",
    },
    {
      title: first ? `One species: the Asian tiger mosquito, ${first.year} to 2000` : "One species: the Asian tiger mosquito",
      body: `By the end of 2000 it had been recorded in ${before.length || "23"} places outside its native range, first in ${first?.name ?? "Hawaii"}. Nothing after 2000 is used from here on.`,
    },
    {
      title: "Routes into Spain, learned from the ten years before",
      body: `Between 1991 and 2000, insects that were in these ${routes?.length ?? 40} places kept turning up in Spain next. The thicker the line, the stronger the route. Relate learned them with Cypher.`,
    },
    {
      title: `The mosquito already sits on ${row ? row.via.length : 5} of those routes`,
      body: "That is the whole score: a species ranks high when it is already in places with strong routes into yours. Its strongest are lit; the rest fade.",
    },
    {
      title: "So it topped Spain's list for 2001 to 2010",
      body: arrived ? `Then the next ten years were opened. Spain's first record of the Asian tiger mosquito: ${arrived}.` : "Then the next ten years were opened.",
    },
  ];

  const routeMax = Math.max(...(routes ?? []).map((r) => r.q), 1e-9);
  const arc = (fx: number, fy: number) => {
    const mx = (fx + sx) / 2;
    const my = Math.min(fy, sy) - Math.max(36, Math.abs(fx - sx) * 0.22);
    return `M${fx} ${fy} Q${mx} ${my} ${sx} ${sy}`;
  };

  return (
    <section className="story" aria-labelledby="story-title" data-step={step}>
      <Heading level={2} type="display-2" id="story-title">How a species reaches the list</Heading>
      <div className="story-grid">
        <div className="story-steps">
          {steps.map((s, i) => (
            <div key={i} className="story-step" data-step={i} data-on={step === i} ref={(el) => { refs.current[i] = el; }}>
              <span className="story-n" aria-hidden="true">Step {i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </div>
          ))}
        </div>
        <div className="story-pin">
          <figure className="story-map">
            <svg viewBox="0 0 1000 500" role="img" aria-label={`${steps[step].title} ${steps[step].body}`}>
              <defs>
                <radialGradient id="story-glow"><stop offset="0" stopColor="var(--globe-arc)" stopOpacity="0.5" /><stop offset="1" stopColor="var(--globe-arc)" stopOpacity="0" /></radialGradient>
              </defs>
              {[...Array(11)].map((_, i) => <path key={`g${i}`} className="grat" d={`M${i * 100} 0V500`} />)}
              {[...Array(5)].map((_, i) => <path key={`h${i}`} className="grat" d={`M0 ${i * 100 + 50}H1000`} />)}
              {map && <path className="land" d={map.land} />}
              {(places ?? []).map((p) => {
                const [x, y] = project(mapPoint(p)[1], mapPoint(p)[0]);
                return <circle key={p.id} className="dot" cx={x} cy={y} r={2} />;
              })}
              {/* routes into Spain */}
              <g className="layer routes">
                {(routes ?? []).map((r, i) => {
                  const p = byId.get(r.id);
                  if (!p) return null;
                  const [x, y] = project(mapPoint(p)[1], mapPoint(p)[0]);
                  return (
                    <path key={r.id} className={`route${viaIds.has(r.id) ? " via" : ""}`} d={arc(x, y)} pathLength={1}
                      style={{ strokeWidth: 0.8 + 3.2 * (r.q / routeMax), "--d": `${i * 22}ms` } as CSSProperties} />
                  );
                })}
              </g>
              {/* the mosquito's journey */}
              <g className="layer journey">
                {before.map((s, i) => {
                  const p = byId.get(s.id);
                  if (!p) return null;
                  const [x, y] = project(mapPoint(p)[1], mapPoint(p)[0]);
                  return (
                    <g key={s.id} className={`stop${viaIds.has(s.id) ? " via" : ""}`} style={{ "--d": `${i * 70}ms` } as CSSProperties}>
                      <circle cx={x} cy={y} r={11} className="halo" />
                      <circle cx={x} cy={y} r={4.6} className="pin" />
                    </g>
                  );
                })}
              </g>
              {spain && (
                <g className="target">
                  <circle cx={sx} cy={sy} r={60} fill="url(#story-glow)" className="glow" />
                  <circle cx={sx} cy={sy} r={6} className="spain" />
                  <text x={sx + 12} y={sy + 22} className="label">Spain</text>
                </g>
              )}
              {arrived && spain && (
                <g className="layer arrive" transform={`translate(${sx + 18} ${sy - 46}) rotate(-6)`}>
                  <rect x={0} y={-24} width={148} height={34} rx={3} />
                  <text x={74} y={1} textAnchor="middle">ARRIVED {arrived}</text>
                </g>
              )}
            </svg>
            <figcaption className="story-cap">
              {!ready ? "Loading the graph into this tab…" : (
                <>
                  <span><i className="k k-place" /> place with records</span>
                  {step >= 1 && <span><i className="k k-stop" /> tiger mosquito by 2000</span>}
                  {step >= 2 && <span><i className="k k-route" /> insect route into Spain</span>}
                </>
              )}
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
