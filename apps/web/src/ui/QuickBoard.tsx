// The landing page's first answer: pick a country, get the ten species most likely to be recorded
// there next, with the routes behind each and a way to ask why. Starts on the visitor's own country
// when the browser's language setting names one (nothing is looked up to find it).
// It answers at once from the sealed forecast file (quick.json, the top 10 of results/forecasts-2023.json),
// then Relate's live answer replaces it, with the routes, and is checked against the sealed list.
import { useEffect, useMemo, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import { useJson, usePlaces } from "../lib/data";
import { fetchList, localeCountry, placeForCountry, rankList, TODAY } from "../lib/lists";
import { PlacePicker } from "./controls";
import { Chip } from "./kit";
import { BoardCols, GROUP_NAME } from "./WatchCard";

const FALLBACK = "IN";
const SHOW = 10;

interface QuickFile {
  sha256: string;
  sealedOn: string;
  /** id: [scientific name, common name, group, finer group] */
  species: Record<string, [string, string | null, WatchRow["group"], string]>;
  /** place id: [[species id, score], ...] */
  lists: Record<string, [number, number][]>;
}

/** A sealed pick as a board row, without its routes (those come with the live answer). */
function sealedRows(q: QuickFile, place: number): WatchRow[] {
  return (q.lists[place] ?? []).map(([id, score]) => {
    const [name, common, group, fine] = q.species[id];
    return { id, name, common, gbifKey: null, group, fine, score, spread: 0, firstSeen: 0, possiblyNative: false, via: [] };
  });
}

export type Quick = ReturnType<typeof useQuick>;

/** The state behind the first answer, shared by the list and the globe above it. */
export function useQuick() {
  const { info, stage } = useEngine();
  const places = usePlaces();
  const quick = useJson<QuickFile>("quick.json");
  const start = useMemo(() => (places ? placeForCountry(places, localeCountry()) ?? placeForCountry(places, FALLBACK) : null), [places]);
  const [place, setPlace] = useState<number | null>(null);
  const [rows, setRows] = useState<WatchRow[] | null>(null);
  const [aside, setAside] = useState(0);
  const [ms, setMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const id = place ?? start?.id ?? null;
  const target = places?.find((p) => p.id === id) ?? null;
  const sealed = useMemo(() => (quick && id !== null ? sealedRows(quick, id) : null), [quick, id]);
  const shown = rows ?? sealed;
  const live = rows !== null;
  const agrees = live && sealed !== null && rows.length === sealed.length && rows.every((r, i) => r.id === sealed[i].id);

  useEffect(() => {
    if (!info || id === null) return;
    let live = true;
    setRows(null);
    setError(null);
    fetchList({ place: id, year: TODAY, group: null })
      .then((got) => {
        if (!live) return;
        const { ranked, there } = rankList(got.rows, got.seen, SHOW);
        setRows(ranked);
        setAside(there.length);
        setMs(got.result.ms + (got.seen?.result.ms ?? 0));
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [info, id]);

  /** the places the listed species would ride in from, heaviest first: the routes the globe draws */
  const routes = useMemo(() => {
    const w = new Map<number, number>();
    for (const r of rows ?? []) for (const v of r.via) w.set(v.placeId, (w.get(v.placeId) ?? 0) + v.q);
    return [...w].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([from, weight]) => ({ from, weight }));
  }, [rows]);
  return { info, stage, places, quick, id, setPlace, target, shown, live, agrees, aside, ms, error, routes };
}

export function QuickBoard({ q }: { q: Quick }) {
  const { info, stage, places, quick, id, setPlace, target, shown, live, agrees, aside, ms, error } = q;
  const max = shown?.[0]?.score ?? 1;
  return (
    <section className="board" aria-labelledby="quick-board">
      <div className="board-head">
        <div className="board-title">
          <h2 id="quick-board">Expected in {target?.name ?? "your country"}</h2>
          <p className="board-sub">
            The ten foreign species most likely to be recorded there next, from every record up to 2023{aside ? `, after setting aside ${aside} that GBIF already holds records of there` : ""}. Pick any of 267 places.
          </p>
        </div>
        <div className="quick-pick">
          {places && id !== null && <PlacePicker places={places} value={id} onChange={setPlace} label="Country or territory" />}
        </div>
      </div>
      <BoardCols outcome="Ask the agent" />
      <div aria-busy={!live && !error}>
        {error && !shown ? (
          <p className="small quiet" style={{ padding: 16, margin: 0 }}>The graph couldn't answer: {error}</p>
        ) : !shown ? (
          <div style={{ padding: 16, display: "grid", gap: 8 }}>
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={52} index={i} />)}
            <span className="small quiet">{info ? "Asking the graph" : stage.label}</span>
          </div>
        ) : shown.length === 0 ? (
          <p className="small quiet" style={{ padding: 16, margin: 0 }}>Too few first records have been published for {target?.name} to learn routes into it. Try a neighbour.</p>
        ) : (
          <ol className="cards">
            {shown.map((r, i) => {
              const top = [...r.via].sort((a, b) => b.q - a.q).slice(0, 3);
              const why = `Why is ${r.common ? `the ${r.common}` : r.name} on ${target?.name}'s list?`;
              return (
                <li key={r.id}>
                  <div className="brow static">
                    <span className="brank">{i + 1}</span>
                    <span>
                      <span className="bname sci">{r.name}</span>
                      {r.common && <span className="bcommon">{r.common}</span>}
                      <span className="bmeta"><Chip group={r.group}>{r.fine || GROUP_NAME[r.group]}</Chip>{live && <span>in {r.spread} {r.spread === 1 ? "place" : "places"}</span>}</span>
                    </span>
                    <span className="bfrom">{live ? top.map((v, k) => <span key={v.placeId}>{k > 0 && (k === top.length - 1 ? " and " : ", ")}<b>{v.place}</b></span>) : <span className="quiet small">routes arrive with the graph</span>}</span>
                    <span className="bodds">
                      <span className="scorebar" aria-hidden="true"><i style={{ width: `${Math.max(4, (r.score / max) * 100)}%` }} /></span>
                      <span className="num">score {r.score.toFixed(3)}</span>
                    </span>
                    <span className="bout"><Button size="sm" variant="secondary" label={`Ask why ${r.common ?? r.name} is on the list`} href={`/ask?q=${encodeURIComponent(why)}`}>Ask why</Button></span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {shown && shown.length > 0 && (
        <div className="quick-foot">
          <p className="small quiet" style={{ margin: 0 }} role="status">
            {live ? (
              <>Asked of Relate in this tab: <code>watchlist.cypher</code> and <code>seen_in.cypher</code> answered in {ms.toFixed(0)} ms, no server involved.{quick && (agrees ? <> Matches the forecast sealed on {quick.sealedOn}.</> : <> Differs from the forecast sealed on {quick.sealedOn}.</>)} Most picks on any list still miss: this is what to watch, not a prediction.</>
            ) : (
              <>From the forecast sealed on {quick?.sealedOn}, while Relate builds the graph in this tab ({info ? "asking the graph" : stage.label.toLowerCase()}). The live answer replaces it.</>
            )}
          </p>
          <Button label="Open the full list" href={`/watch?place=${id}&year=${TODAY}&group=all`} />
        </div>
      )}
    </section>
  );
}
