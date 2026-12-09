// The two visual answers with a drawing of their own: where one species could be recorded next, on the site's map, and
// a what-if, as the species' rank before and after. Both are drawn only from their tool's rows (visualModel.ts).
import { lazy, Suspense, useMemo, type CSSProperties } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import type { Ranked, Resolved } from "../../agent/a2ui";
import { usePlaces } from "../../lib/data";
import { plural, the } from "../../lib/names";
import { Compare } from "../app/SpeciesList";
import type { MapMark, MapRoute } from "../CountryMap";
import { Figure } from "./Figure";
import type { Ctx } from "./Visuals";
import { speciesInSentence } from "./suggest";

// the map brings its projection and country shapes with it: load them only when an answer needs a map
const CountryMap = lazy(() => import("../CountryMap").then((m) => ({ default: m.CountryMap })));
const when = (y: number) => (y === 2023 ? "today" : `as of ${y}`);
const names = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function NextMap({ r: v, ctx }: { r: Extract<Resolved, { kind: "SpeciesMap" }>; ctx: Ctx }) {
  const places = usePlaces();
  const { out } = v;
  const first = out.places[0];
  const who = v.species ? v.species.common ?? v.species.name : `species ${out.species_id}`;
  const { routes, marks } = useMemo(() => {
    // where_next names the places a species rides in from; the map needs their ids
    const byName = new Map((places ?? []).map((p) => [p.name, p.id]));
    const routes: MapRoute[] = first.rides_in_from.flatMap((r) => {
      const id = byName.get(r.place);
      return id != null ? [{ from: id, q: r.route_q }] : [];
    });
    const marks: MapMark[] = out.places.slice(1).map((p) => ({ id: p.place_id, kind: "cand", label: `number ${p.rank} next` }));
    return { routes, marks };
  }, [places, out, first]);
  const max = first.score || 1;
  const label = `A map: ${who} could be recorded next in ${the(first.name)}, with routes from ${names(first.rides_in_from.map((r) => the(r.place)))}. Also ranked: ${out.places.slice(1, 6).map((p) => p.name).join(", ")}.`;
  return (
    <Figure
      kind="next"
      title={v.title ?? <>Where {v.species?.common ? speciesInSentence(v.species) : <i>{who}</i>} could be recorded next</>}
      meta={<>{out.as_of === 2023 ? "Today" : `As of ${out.as_of}`}. Number 1, {first.name}, is filled, with the routes into it from places the species is already in; the others on the list are shaded.</>}
      href={`/species?taxon=${out.species_id}&year=${out.as_of}`}
      open="Follow it on the map"
      step={ctx.step(v.call)}
      tool="where_next"
      onReveal={ctx.onReveal}
    >
      <div className="vnext">
        <div className="vnext-map">
          <Suspense fallback={<Skeleton height={300} />}>
            <CountryMap places={places} target={first.place_id} routes={routes} marks={marks} label={label} arcs={8} zoom={2.4} />
          </Suspense>
        </div>
        <ol className="vlist is-places" aria-label={`Where ${who} could be recorded next`}>
          {out.places.slice(0, 6).map((p) => (
            <li key={p.place_id} className="vrow">
              <span className={p.rank <= 3 ? "vrank top" : "vrank"}>{p.rank}</span>
              <span className="vwho">
                <span className="vname">{p.name}<span className="vsci">{p.subregion}</span></span>
                {p.rides_in_from.length > 0 && <span className="vfrom">from {names(p.rides_in_from.map((r) => the(r.place)))}</span>}
              </span>
              <span className="vend"><Compare score={p.score} max={max} rank={p.rank} /></span>
            </li>
          ))}
        </ol>
      </div>
    </Figure>
  );
}

const ranked = (x: Ranked | string): Ranked | null => (typeof x === "object" && x !== null && typeof x.rank === "number" ? x : null);

/** The rank before and after, as a short slope: higher on the list is higher on the drawing (a log scale, so a move
 *  near the top reads as much as it matters). */
function Slope({ before, after }: { before: number; after: number }) {
  const R = Math.max(before, after) * 1.6 + 1;
  const y = (r: number) => 10 + (Math.log(r) / Math.log(R)) * 60;
  const up = after < before;
  return (
    <svg className="vw-slope" viewBox="0 0 160 80" aria-hidden="true">
      <line x1="10" x2="150" y1="10" y2="10" className="vw-top" />
      <path d={`M10 ${y(before)} L150 ${y(after)}`} className={up ? "vw-line is-up" : "vw-line"} pathLength={1} />
      <circle cx="10" cy={y(before)} r="4" className="vw-dot" />
      <circle cx="150" cy={y(after)} r="5" className="vw-dot is-after" />
    </svg>
  );
}

export function WhatIf({ r: v, ctx }: { r: Extract<Resolved, { kind: "WhatIf" }>; ctx: Ctx }) {
  const name = ctx.place;
  const o = v.out;
  const who = v.species ? v.species.common ?? v.species.name : `species ${o.species_id}`;
  const place = name(o.place_id);
  const before = ranked(o.before);
  const after = ranked(o.after);
  const moved = before && after ? before.rank - after.rank : null;
  const left = o.hypothetical_records_left_in_graph;
  return (
    <Figure
      kind="whatif"
      title={v.title ?? <>If {v.species?.common ? speciesInSentence(v.species) : <i>{who}</i>} were found in {the(name(o.hypothetical_record_in))}</>}
      meta={<>{place}'s list, {when(o.as_of)}, ranked among every foreign species not yet recorded there, all groups.</>}
      href={`/watch?place=${o.place_id}&year=${o.as_of}&group=all`}
      open={`Open ${place}'s list`}
      step={ctx.step(v.call)}
      tool="what_if"
      onReveal={ctx.onReveal}
    >
      <div className="vwhatif">
        <div className="vw-col">
          <span className="vw-k">On the list now</span>
          <span className="vw-rank">{before ? <>#{before.rank}</> : "Not ranked"}</span>
          <span className="vw-sub">{before ? `score ${before.score.toFixed(3)}` : String(o.before)}</span>
        </div>
        {before && after ? <Slope before={before.rank} after={after.rank} /> : <span className="vw-gap" aria-hidden="true" />}
        <div className="vw-col is-after">
          <span className="vw-k">With that record</span>
          <span className="vw-rank">{after ? <>#{after.rank}</> : "Not ranked"}</span>
          <span className="vw-sub">{after ? `score ${after.score.toFixed(3)}` : String(o.after)}</span>
        </div>
      </div>
      <div className="vw-notes" style={{ "--d": "0ms" } as CSSProperties}>
        {moved !== null && (
          <p className="vw-say">
            {moved > 0 ? <>Up <b>{plural(moved, "place")}</b> on {the(place)}'s list.</> : moved < 0 ? <>Down <b>{plural(-moved, "place")}</b> on {the(place)}'s list.</> : <>No change on {the(place)}'s list.</>}
            {" "}A score only ranks species: it is not a chance.
          </p>
        )}
        <p className="vw-tx">
          <StatusDot variant={left === 0 ? "success" : "warning"} label={left === 0 ? "Rolled back" : "Records left"} />
          The sighting was written and deleted inside one Relate transaction: {left === 0 ? "no hypothetical record is left in the graph" : `${plural(left, "hypothetical record")} left in the graph`}.
        </p>
      </div>
    </Figure>
  );
}
