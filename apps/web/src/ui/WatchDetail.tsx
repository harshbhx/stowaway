// The panel beside a watch list: one species, why the routes put it there, where it has been, and what
// would change if it turned up somewhere new. Everyday name first; route strengths as "in every 100".
import { Fragment, useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { engine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import type { PlaceRow } from "../lib/data";
import { CountryMap } from "./CountryMap";
import { ShortlistButton } from "./ShortlistButton";
import { Tip } from "./Term";

type Stop = { id: number; name: string; year: number };

/** The places a species reached, a line per year: "2008: Canary Islands, France and Italy". */
export function journeyByYear(stops: Stop[]): { year: number; places: string[] }[] {
  const out: { year: number; places: string[] }[] = [];
  for (const s of [...stops].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name))) {
    const last = out[out.length - 1];
    if (last && last.year === s.year) last.places.push(s.name);
    else out.push({ year: s.year, places: [s.name] });
  }
  return out;
}

/** A route's strength as a share of 100, to one decimal: 0.023 → "2.3". */
export const per100 = (q: number) => (q * 100).toFixed(1);

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function WatchDetail({ row, rank, places, place, year, group }: { row: WatchRow | null; rank: number; places: PlaceRow[]; place: number; year: number; group: string | null }) {
  const [path, setPath] = useState<Stop[] | null>(null);
  const [similar, setSimilar] = useState<{ id: number; name: string; similarity: number; goneWhereThisHasNot: string[] }[] | null>(null);
  const [whatAt, setWhatAt] = useState<string | null>(null);
  const [what, setWhat] = useState<{ rank: number | null; ms: number } | null>(null);

  useEffect(() => {
    setPath(null);
    setSimilar(null);
    setWhat(null);
    setWhatAt(null);
    if (!row) return;
    let live = true;
    engine.query<Stop>("species_path", { id: row.id }).then((r) => live && setPath(r.rows));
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

  if (!row) return <aside><div className="dossier"><span className="quiet">Pick a species to see the routes behind it.</span></div></aside>;
  const placeName = places.find((p) => p.id === place)?.name ?? "this place";
  const via = [...row.via].sort((a, b) => b.q - a.q);
  const arcs = via.slice(0, 14).map((v) => ({ from: v.placeId, q: v.q }));
  const before = path?.filter((p) => p.year <= year) ?? [];
  const after = path?.filter((p) => p.year > year) ?? [];
  const years = journeyByYear(before);
  // eight years of stops, or all of them when only one more would be left over
  const shown = years.length <= 9 ? years.length : 8;
  const rest = years.slice(shown).reduce((n, y) => n + y.places.length, 0);
  const candidates = places.filter((p) => p.id !== place && !before.some((b) => b.id === p.id));
  const learned = year === 2023 ? [2001, 2010] : [year - 9, year];

  async function runWhatIf(at: string) {
    setWhatAt(at);
    setWhat(null);
    const r = await engine.query<{ ranked: { id: number }[] }>("whatif", { taxon: row!.id, at: Number(at), place, asOf: year, limit: 200 });
    const ranked = r.rows[0]?.ranked ?? [];
    const idx = ranked.findIndex((x) => x.id === row!.id);
    setWhat({ rank: idx >= 0 ? idx + 1 : null, ms: r.ms });
  }

  return (
    <aside aria-label={`Details for ${row.common ?? row.name}`}>
      <div className="dossier">
        <div style={{ display: "grid", gap: 6 }}>
          <span className="small quiet">{rank > 0 ? `Number ${rank} on the list` : "Set aside"}</span>
          {row.common ? (
            <>
              <h2 className="bname" style={{ margin: 0 }}>{row.common}</h2>
              <span className="sci dossier-latin">{row.name}</span>
            </>
          ) : (
            <h2 className="bname sci" style={{ margin: 0 }}>{row.name}</h2>
          )}
          <span className="small quiet">Recorded in {row.spread} {row.spread === 1 ? "place" : "places"} by {year === 2023 ? "today" : year}, the first in {row.firstSeen}.</span>
          <HStack gap={2} wrap="wrap" paddingBlockStart={1}>
            <ShortlistButton row={row} place={place} placeName={placeName} year={year} />
            <Button size="sm" label="Where it could go next" href={`/species?taxon=${row.id}&year=${year}`} />
            <Button size="sm" variant="ghost" label="Ask why" href={`/ask?q=${encodeURIComponent(`Why is ${row.common ? `the ${row.common}` : row.name} on ${placeName}'s list${year === 2023 ? "" : ` in ${year}`}?`)}`} />
            {row.gbifKey && <Button size="sm" variant="ghost" label="Open in GBIF" href={`https://www.gbif.org/species/${row.gbifKey}`} target="_blank" rel="noopener noreferrer" />}
          </HStack>
        </div>
        <div className="card map-card"><CountryMap places={places} target={place} routes={arcs} label={`Map of the places ${row.common ?? row.name} would ride in from`} /></div>
        <div>
          <h3>Why it is on the list</h3>
          <p className="body small" style={{ marginBottom: 12 }}>
            It is already in {row.via.length} {row.via.length === 1 ? "place" : "places"} with a route into {placeName}. For each, the number is roughly how many of every 100 species found there (and not yet in {placeName}) were first recorded in {placeName} from {learned[0]} to {learned[1]}.
          </p>
          <dl className="kv">
            <dt className="head">Route from</dt><dd className="head">In every 100</dd>
            {via.slice(0, 6).map((v) => (
              <Fragment key={v.placeId}>
                <dt>{v.place} <span className="small quiet">since {v.since}</span></dt>
                <dd>{per100(v.q)}</dd>
              </Fragment>
            ))}
          </dl>
          <p className="small quiet" style={{ margin: "12px 0 0" }}>
            Each route is a separate chance; together they give its score, {row.score.toFixed(3)} <Tip k="score" />
          </p>
        </div>
        <div>
          <h3>Its journey so far</h3>
          {!path ? <Skeleton height={40} /> : (
            <>
              <ol className="journey">
                {years.slice(0, shown).map((y) => (
                  <li key={y.year}><span className="num">{y.year}</span><span>{list(y.places)}</span></li>
                ))}
              </ol>
              {(rest > 0 || after.length > 0) && (
                <p className="small quiet" style={{ margin: "8px 0 0" }}>
                  {rest > 0 && <>Then {rest} more {rest === 1 ? "place" : "places"}. </>}
                  {after.length > 0 && <>{after.length} later {after.length === 1 ? "record stays" : "records stay"} hidden until Reveal.</>}
                </p>
              )}
            </>
          )}
        </div>
        <div>
          <h3>What if it turns up somewhere new?</h3>
          <Selector
            label="Suppose it is found in"
            isLabelHidden
            placeholder="Suppose it is found in…"
            options={candidates.map((p) => ({ value: String(p.id), label: p.name }))}
            value={whatAt ?? undefined}
            onChange={(v) => v && runWhatIf(v)}
            hasSearch
            width="100%"
          />
          {what && (
            <p className="body small" style={{ marginTop: 10 }}>
              <b style={{ color: "var(--color-text-primary)" }}>It would rank {what.rank ? `number ${what.rank}` : "outside the top 200"}</b>{rank > 0 ? ` (now number ${rank})` : ""}{group ? ` among ${group}` : ""}.{" "}
              The sighting was written, scored and removed inside one Relate statement ({what.ms.toFixed(0)} ms), so the graph is unchanged.
            </p>
          )}
        </div>
        <div>
          <h3>Spreads like this one</h3>
          {year !== 2023 ? (
            <p className="body small">Shown for Today only: spread patterns use every record up to 2023, which would give away what happened after {year}.</p>
          ) : !similar ? <Skeleton height={60} /> : similar.length === 0 ? <p className="body small">No close matches.</p> : (
            <dl className="kv">
              {similar.slice(0, 5).map((s) => (
                <Fragment key={s.id}>
                  <dt><span className="sci">{s.name}</span>{s.goneWhereThisHasNot.length > 0 && <span className="small quiet"> has reached {list(s.goneWhereThisHasNot.slice(0, 2))}</span>}</dt>
                  <dd>{s.similarity.toFixed(2)}</dd>
                </Fragment>
              ))}
            </dl>
          )}
          <p className="body small" style={{ marginTop: 8 }}>Species whose spread across the world's 12 regions looks most like this one's, found by a vector search in Relate. 1.00 would be the same pattern.</p>
        </div>
      </div>
    </aside>
  );
}
