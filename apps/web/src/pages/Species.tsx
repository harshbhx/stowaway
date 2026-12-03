import { Fragment, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Typeahead } from "@astryxdesign/core/Typeahead";
import { engine, useEngine } from "../engine/client";
import type { QueryResult, SearchRow, SpeciesCard, WhereRow } from "../engine/types";
import { usePlaces, yearLabel } from "../lib/data";
import { toFulltext } from "../lib/search";
import { YearControl } from "../ui/controls";
import { Layers } from "../ui/icons";
import { SplitFlap } from "../fx/SplitFlap";
import { A, Chip, Loader, Note, PageHead, Stamp } from "../ui/kit";
import { QueryStrip } from "../ui/query";
import { RouteMap, type Mark } from "../ui/RouteMap";
import { GROUP_NAME } from "../ui/WatchCard";

const SHOW = 20;
const TIGER_MOSQUITO = 6178; // Aedes albopictus: reached 17 new places between 2001 and 2010

type Item = { id: string; label: string; row: SearchRow };
type Arrival = { id: number; name: string; arrived: number };

const STARTERS = ["Aedes albopictus", "Harmonia axyridis", "Lantana camara", "Halyomorpha halys", "Vespa velutina", "Bemisia tabaci"];

async function find(text: string, limit: number): Promise<Item[]> {
  const r = await engine.query<SearchRow>("search_species", { text, limit });
  return r.rows.map((row) => ({ id: String(row.id), label: row.common ? `${row.name}, ${row.common}` : row.name, row }));
}

const source = {
  /** Shown on focus, before anything is typed: a few species with well-known stories. */
  async bootstrap(): Promise<Item[]> {
    const lists = await Promise.all(STARTERS.map((name) => find(name.replace(" ", " AND "), 1)));
    return lists.flat();
  },
  async search(query: string): Promise<Item[]> {
    const text = toFulltext(query);
    return text ? find(text, 12) : [];
  },
};

export function Species() {
  const places = usePlaces();
  const { info } = useEngine();
  const [sp, setSp] = useSearchParams();
  const taxon = Number(sp.get("taxon") ?? TIGER_MOSQUITO);
  const year = Number(sp.get("year") ?? 2000);
  const today = year === 2023;
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(sp);
    next.set(k, v);
    setSp(next, { replace: true });
  };

  const [card, setCard] = useState<SpeciesCard | null>(null);
  const [rows, setRows] = useState<WhereRow[] | null>(null);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [reveal, setReveal] = useState<{ rows: Arrival[]; result: QueryResult } | null>(null);
  const [revealing, setRevealing] = useState(false);

  useEffect(() => {
    if (!info) return;
    let live = true;
    setError(null);
    setReveal(null);
    setRows(null);
    engine
      .routes(year)
      .then(() => Promise.all([
        engine.query<SpeciesCard>("species_card", { taxon, asOf: year }),
        engine.query<WhereRow>("where_next", { taxon, asOf: year, limit: 60 }),
      ]))
      .then(([c, w]) => {
        if (!live) return;
        setCard(c.rows[0] ?? null);
        setRows(w.rows);
        setResult(w as unknown as QueryResult);
        setSelected(w.rows[0]?.id ?? null);
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [info, taxon, year]);

  async function doReveal() {
    setRevealing(true);
    try {
      const r = await engine.query<Arrival>("arrivals_of", { taxon, asOf: year });
      setReveal({ rows: r.rows, result: r as unknown as QueryResult });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRevealing(false);
    }
  }

  const top = useMemo(() => (rows ?? []).slice(0, SHOW), [rows]);
  const arrivedAt = useMemo(() => new Map((reveal?.rows ?? []).map((a) => [a.id, a.arrived])), [reveal]);
  const hits = top.filter((r) => arrivedAt.has(r.id)).length;
  const rankOf = useMemo(() => new Map((rows ?? []).map((r, i) => [r.id, i + 1])), [rows]);
  const missed = (reveal?.rows ?? []).filter((a) => !top.some((r) => r.id === a.id));

  if (!info || !places) return <div className="wrap" style={{ paddingBlock: 48 }}><Loader /></div>;

  const sel = top.find((r) => r.id === selected) ?? null;
  const max = top[0]?.score ?? 1;
  const marks: Mark[] = [
    ...(card?.places ?? []).map((id) => ({ id, kind: "src" as const })),
    ...top.filter((r) => !arrivedAt.has(r.id)).map((r) => ({ id: r.id, kind: "cand" as const, label: `${r.name}: #${rankOf.get(r.id)}` })),
    ...(reveal?.rows ?? []).map((a) => ({ id: a.id, kind: (top.some((r) => r.id === a.id) ? "hit" : "miss") as Mark["kind"], label: `${a.name}: arrived ${a.arrived}` })),
  ];

  const bar = (
    <div className="console-bar" style={{ gridTemplateColumns: "minmax(240px, 380px) minmax(300px, 420px) auto" }}>
      <Typeahead<Item>
        label="Species"
        placeholder="Scientific or common name"
        description="Try tiger mosquito, lantana or Harmonia"
        startIcon="search"
        searchSource={source}
        value={null}
        onChange={(item) => item && set("taxon", item.id)}
        hasClear={false}
        hasEntriesOnFocus
        maxMenuItems={12}
        width="100%"
      />
      <YearControl value={year} onChange={(y) => set("year", String(y))} />
      {!today && (
        <div style={{ alignSelf: "center" }}>
          <Button variant="primary" label={reveal ? "Revealed" : `Reveal ${year + 1} to ${year + 10}`} icon={<Icon icon={Layers} />} isLoading={revealing} isDisabled={!top.length || !!reveal} onClick={doReveal} />
        </div>
      )}
    </div>
  );

  return (
    <>
      <PageHead title="Follow one species" controls={bar}>
        The model turned around: one species, every place. Where is it likely to be recorded next?
      </PageHead>
      <div className="wrap deck">
        <div className="deck-main">
          {error && <Note tone="caution" title="The query failed">{error}</Note>}
          {!card ? <Skeleton height={96} /> : (
            <div style={{ display: "grid", gap: 8 }}>
              <h2 className="sci" style={{ margin: 0, fontSize: "clamp(34px, 4.4vw, 56px)", lineHeight: 1.05 }}>{card.name}</h2>
              <div className="legend" style={{ fontSize: 15, alignItems: "center" }}>
                {card.common && <span style={{ color: "var(--color-text-primary)", fontSize: 18 }}>{card.common}</span>}
                <Chip group={card.group}>{card.fine || GROUP_NAME[card.group]}</Chip>
                {card.gbifKey && <A href={`https://www.gbif.org/species/${card.gbifKey}`}>GBIF page</A>}
              </div>
              <p className="body">
                {card.spread > 0 ? <>Recorded as a foreign species in {card.spread} {card.spread === 1 ? "place" : "places"} by {today ? "today" : year}, first in {card.firstSeen}.</> : <>Not recorded anywhere as a foreign species by {year}. Pick a later year.</>}
              </p>
            </div>
          )}
          <RouteMap
            places={places}
            target={sel?.id ?? null}
            arcs={sel ? [...sel.via].sort((a, b) => b.q - a.q).slice(0, 12).map((v) => ({ from: v.placeId, weight: v.q, label: `${v.place}: strength ${v.q.toFixed(3)}` })) : []}
            marks={marks}
            label={card ? `Where ${card.name} is, and where it is likely to be recorded next` : "World map"}
          />
          <div className="legend">
            <Legend cls="src" label="recorded here" />
            <Legend cls="cand" label={`top ${SHOW} candidates`} />
            {reveal && <Legend cls="hit" label="arrived, and was in the top 20" />}
            {reveal && <Legend cls="miss" label="arrived, not in the top 20" />}
          </div>
          {today && <Note title="Today's list can't be revealed yet">Its ten years haven't happened. It uses routes learned from 2001 to 2010.</Note>}

          <section className="board" aria-label="Results">
            <div className="board-head">
              <div className="board-title">
                <SplitFlap text={String(year)} label={`as of ${yearLabel(year)}`} />
                <h3>Most likely next places</h3>
              </div>
            </div>
            {reveal && card && (
              <div style={{ padding: "16px clamp(14px, 2vw, 22px)", borderBottom: "1px solid var(--board-line)", display: "grid", gap: 8 }}>
                <p style={{ margin: 0, fontSize: 17 }}>
                  From {year + 1} to {year + 10}, <span className="sci">{card.name}</span> was first recorded in <b className="num">{reveal.rows.length}</b> new {reveal.rows.length === 1 ? "place" : "places"}. <b className="num">{hits}</b> of them {hits === 1 ? "was" : "were"} in the top {SHOW} here.
                </p>
                {missed.length > 0 && (
                  <span className="small quiet">
                    Not in the top {SHOW}: {missed.map((a) => `${a.name} ${a.arrived}${rankOf.has(a.id) ? ` (ranked ${rankOf.get(a.id)})` : " (no route into it)"}`).join(", ")}.
                  </span>
                )}
              </div>
            )}
            {!rows ? (
              <div style={{ padding: 16, display: "grid", gap: 8 }}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={64} index={i} />)}</div>
            ) : top.length === 0 ? (
              <div style={{ padding: 16 }}><Note title="No candidates">None of the places this species is in has a kept route to a place it hasn't reached.</Note></div>
            ) : (
              <ol className="cards">
                {top.map((r, i) => {
                  const via = [...r.via].sort((a, b) => b.q - a.q).slice(0, 3);
                  return (
                    <li key={r.id}>
                      <button type="button" className={`brow${reveal && !arrivedAt.has(r.id) ? " miss" : ""}`} aria-pressed={selected === r.id} onClick={() => setSelected(r.id)}>
                        <span className="brank">{i + 1}</span>
                        <span>
                          <span className="bname" style={{ fontWeight: 600, fontSize: 19 }}>{r.name}</span>
                          <span className="bcommon">{r.subregion}</span>
                        </span>
                        <span className="bfrom">
                          {via.map((v, k) => <span key={v.placeId}>{k > 0 && (k === via.length - 1 ? " and " : ", ")}<b>{v.place}</b> <span className="num">({v.since})</span></span>)}
                          {r.via.length > 3 && <> and {r.via.length - 3} more</>}
                        </span>
                        <span className="bodds">
                          <span className="scorebar" aria-hidden="true"><i style={{ width: `${Math.max(4, (r.score / max) * 100)}%` }} /></span>
                          <span className="num">score {r.score.toFixed(3)}</span>
                        </span>
                        <span className="bout">{reveal && <Stamp year={arrivedAt.get(r.id) ?? null} by={year + 10} delay={i * 70} />}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          <Note tone="caution" title="A weaker view than the watch list">
            This was not part of the registered test, and it is only a little better than ranking places by how many neighbours already have the species. Routes are pruned for one place's watch list, so arrivals in places with no kept route are missed. <A href="/docs/robustness" color="inherit" hasUnderline>The numbers</A>.
          </Note>
          <QueryStrip result={result} />
          {reveal && <QueryStrip result={reveal.result} />}
        </div>
        <aside aria-label="Selected place">
          <div className="dossier">
            {!sel ? <span className="quiet">Pick a place to see the routes into it.</span> : (
              <>
                <div style={{ display: "grid", gap: 6 }}>
                  <span className="small quiet">Number {rankOf.get(sel.id)}, {sel.subregion}</span>
                  <h3 className="h2" style={{ fontSize: 34 }}>{sel.name}</h3>
                  <p className="body small">
                    {card?.name ? <span className="sci">{card.name}</span> : "This species"} is already in {sel.via.length} {sel.via.length === 1 ? "place" : "places"} with a route into {sel.name}.
                  </p>
                </div>
                <dl className="kv">
                  <dt className="head">Route from</dt><dd className="head">Strength</dd>
                  {[...sel.via].sort((a, b) => b.q - a.q).slice(0, 8).map((v) => (
                    <Fragment key={v.placeId}>
                      <dt>{v.place} <span className="small quiet">since {v.since}</span></dt>
                      <dd>{v.q.toFixed(3)}</dd>
                    </Fragment>
                  ))}
                </dl>
                <HStack gap={2} wrap="wrap">
                  <Button size="sm" label={`${sel.name}'s watch list`} href={`/watch?place=${sel.id}&year=${year}&group=${card?.group ?? "all"}`} />
                  <Button size="sm" variant="ghost" label="Routes into it" href={`/routes?place=${sel.id}&year=${year}`} />
                </HStack>
              </>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <svg className="map" width={14} height={14} viewBox="0 0 14 14" style={{ width: 14, background: "none" }} aria-hidden="true"><circle className={cls} cx={7} cy={7} r={4.5} /></svg>
      {label}
    </span>
  );
}
