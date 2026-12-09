// "How it could get here": the chains of routes from places a species is already recorded in to one place, drawn as
// place, hop, place, with each hop's strength and the direct route picked out. Drawn only from how_it_could_get_here's
// rows. It describes the route graph; it never says a species will travel a chain (the line under it says so).
import type { CSSProperties } from "react";
import type { Resolved } from "../../agent/a2ui";
import { plural, the } from "../../lib/names";
import { in100 } from "../PerHundred";
import { Figure } from "./Figure";
import { speciesInSentence } from "./suggest";
import type { Ctx } from "./Visuals";

const when = (y: number) => (y === 2023 ? "today" : `as of ${y}`);
const sig = (x: number) => (x >= 0.01 ? x.toFixed(3) : x.toPrecision(2));

export function RouteChains({ r: v, ctx }: { r: Extract<Resolved, { kind: "RouteChains" }>; ctx: Ctx }) {
  const { out } = v;
  const place = ctx.place(out.place_id);
  const who = v.species ? v.species.common ?? v.species.name : `species ${out.species_id}`;
  const direct = out.chains.find((c) => c.direct);
  return (
    <Figure
      kind="chains"
      title={v.title ?? <>How the routes connect {v.species?.common ? speciesInSentence(v.species) : <i>{who}</i>} to {the(place)}</>}
      meta={<>{out.as_of === 2023 ? "Today" : `As of ${out.as_of}`}: up to three hops, from the {plural(out.started_from_places, "place")} it is recorded in, strongest first. A chain scores the product of its hops' strengths.</>}
      href={`/map?place=${out.place_id}&year=${out.as_of}&group=all`}
      open="Open the map of routes"
      step={ctx.step(v.call)}
      tool="how_it_could_get_here"
      onReveal={ctx.onReveal}
    >
      {out.already_recorded_in_place !== null && <p className="vchain-aside">It is already recorded in {the(place)}, first in {out.already_recorded_in_place}; these are the routes that lead there.</p>}
      <ol className="vchains" aria-label={`Chains of routes into ${place}, ${when(out.as_of)}`}>
        {out.chains.map((c, i) => (
          <li key={c.place_ids.join("-")} className={`vchain${c.direct ? " is-direct" : ""}`} style={{ "--i": i } as CSSProperties}>
            <div className="vchain-head">
              <span className={c.rank <= 3 ? "vrank top" : "vrank"}>{c.rank}</span>
              <span className="vchain-kind">{c.direct ? "Direct route" : `${c.n_hops} hops`}</span>
              <span className="vchain-score">product {sig(c.score)}</span>
            </div>
            <ol className="vchain-path" aria-label={c.places.join(", then ")}>
              {c.places.map((name, k) => (
                <li key={`${c.place_ids[k]}-${k}`} className="vchain-step">
                  {k > 0 && (
                    <span className={`vhop${k === c.places.length - 1 ? " is-last" : ""}`}>
                      <span className="vhop-q"><b>{in100(c.hops[k - 1].route_q)}</b> in 100</span>
                      <i className="vhop-line" aria-hidden="true" />
                    </span>
                  )}
                  <span className={`vstop${k === 0 ? " is-start" : k === c.places.length - 1 ? " is-end" : ""}`}>
                    {name}
                    {k === 0 && <small>recorded there</small>}
                    {k === c.places.length - 1 && <small>{c.direct ? "direct route in" : "last hop in"}</small>}
                  </span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
      {!direct && <p className="vchain-aside">None of the strongest chains is a direct route: no place it is recorded in has a strong enough route straight into {the(place)}.</p>}
      <p className="vchain-note">This is how the routes connect, a description of the route graph. It is not a forecast: places that sit on many chains were not found to predict where a species spreads next.</p>
    </Figure>
  );
}
