import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { Typeahead } from "@astryxdesign/core/Typeahead";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import type { QueryResult, SearchRow, SpeciesCard, WhereRow } from "../engine/types";
import { usePlaces, yearLabel } from "../lib/data";
import { toFulltext } from "../lib/search";
import { YearControl } from "../ui/controls";
import { Layers } from "../ui/icons";
import { A, Eyebrow, Loader, Note, Stamp } from "../ui/kit";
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
  return r.rows.map((row) => ({ id: String(row.id), label: row.common ? `${row.name} · ${row.common}` : row.name, row }));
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

  return (
    <div className="wrap split">
      <aside aria-label="Species settings">
        <VStack gap={2}>
          <Eyebrow>Species</Eyebrow>
          <Heading level={1}>Where does it turn up next?</Heading>
        </VStack>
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
        {today ? (
          <Note title="Today's list can't be revealed yet">Its ten years haven't happened. It uses routes learned from 2001 to 2010.</Note>
        ) : (
          <Button variant="primary" size="lg" width="100%" label={reveal ? "Revealed" : `Reveal ${year + 1} to ${year + 10}`} icon={<Icon icon={Layers} />} isLoading={revealing} isDisabled={!top.length || !!reveal} onClick={doReveal} />
        )}
        {reveal && card && (
          <Card>
            <VStack gap={2}>
              <Eyebrow>{year + 1} to {year + 10}</Eyebrow>
              <Text as="p" display="block">
                <span className="sci">{card.name}</span> was first recorded in <b className="num">{reveal.rows.length}</b> new {reveal.rows.length === 1 ? "place" : "places"}. <b className="num">{hits}</b> of them {hits === 1 ? "was" : "were"} in the top {SHOW} here.
              </Text>
              {missed.length > 0 && (
                <Text type="supporting" color="secondary" as="p" display="block">
                  Not in the top {SHOW}: {missed.map((a) => `${a.name} ${a.arrived}${rankOf.has(a.id) ? ` (ranked #${rankOf.get(a.id)})` : " (no route into it)"}`).join(", ")}.
                </Text>
              )}
            </VStack>
          </Card>
        )}
        <Note tone="caution" title="A weaker view than the watch list">
          This turns the model around: one species, every place. It was not part of the registered test, and it is only a little better than ranking places by how many neighbours already have the species. Routes are pruned for one place's watch list, so arrivals in places with no kept route are missed. <A href="/docs/robustness" color="inherit" hasUnderline>The numbers</A>.
        </Note>
      </aside>

      <section className="results" aria-label="Results">
        <VStack gap={4}>
          {error && <Note tone="caution" title="The query failed">{error}</Note>}
          {!card ? <Skeleton height={96} /> : (
            <VStack gap={2}>
              <Heading level={2}><span className="sci">{card.name}</span></Heading>
              <HStack gap={2} wrap="wrap" vAlign="center">
                {card.common && <Text type="large">{card.common}</Text>}
                <Badge label={card.fine || GROUP_NAME[card.group]} />
                {card.gbifKey && <A href={`https://www.gbif.org/species/${card.gbifKey}`}>GBIF page</A>}
              </HStack>
              <Text color="secondary">
                {card.spread > 0 ? <>Recorded as a foreign species in {card.spread} {card.spread === 1 ? "place" : "places"} by {today ? "today" : year}, first in {card.firstSeen}.</> : <>Not recorded anywhere as a foreign species by {year}. Pick a later year.</>}
              </Text>
            </VStack>
          )}
          <RouteMap
            places={places}
            target={sel?.id ?? null}
            arcs={sel ? [...sel.via].sort((a, b) => b.q - a.q).slice(0, 12).map((v) => ({ from: v.placeId, weight: v.q, label: `${v.place}: strength ${v.q.toFixed(3)}` })) : []}
            marks={marks}
            label={card ? `Where ${card.name} is, and where it is likely to be recorded next` : "World map"}
          />
          <HStack gap={4} wrap="wrap">
            <Legend cls="src" label="recorded here" />
            <Legend cls="cand" label={`top ${SHOW} candidates`} />
            {reveal && <Legend cls="hit" label="arrived, and was in the top 20" />}
            {reveal && <Legend cls="miss" label="arrived, not in the top 20" />}
          </HStack>
          <Heading level={3}>Most likely next places · as of {yearLabel(year)}</Heading>
          {!rows ? (
            <VStack gap={2}>{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={72} index={i} />)}</VStack>
          ) : top.length === 0 ? (
            <Note title="No candidates">None of the places this species is in has a kept route to a place it hasn't reached.</Note>
          ) : (
            <ol className="cards">
              {top.map((r, i) => {
                const via = [...r.via].sort((a, b) => b.q - a.q).slice(0, 3);
                return (
                  <li key={r.id}>
                    <button type="button" className={`wcard${reveal && !arrivedAt.has(r.id) ? " miss" : ""}`} aria-pressed={selected === r.id} onClick={() => setSelected(r.id)}>
                      <span className="wrank">{i + 1}</span>
                      <span>
                        <span className="wname" style={{ fontStyle: "normal" }}>{r.name}</span>
                        <Text color="secondary"> · {r.subregion}</Text>
                        <span className="wvia">
                          Strongest routes from {via.map((v, k) => <span key={v.placeId}>{k > 0 && (k === via.length - 1 ? " and " : ", ")}<b>{v.place}</b> <span className="num">({v.since})</span></span>)}
                          {r.via.length > 3 && <> and {r.via.length - 3} more</>}
                        </span>
                      </span>
                      <span className="wside">
                        {reveal ? <Stamp year={arrivedAt.get(r.id) ?? null} by={year + 10} delay={i * 70} /> : (
                          <>
                            <span className="num" style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>score {r.score.toFixed(3)}</span>
                            <span className="scorebar" aria-hidden="true"><i style={{ width: `${Math.max(4, (r.score / max) * 100)}%` }} /></span>
                          </>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          <QueryStrip result={result} />
          {reveal && <QueryStrip result={reveal.result} />}
        </VStack>
        <aside aria-label="Selected place">
          <Card>
            {!sel ? <Text color="secondary">Pick a place to see the routes into it.</Text> : (
              <VStack gap={3}>
                <Eyebrow>#{rankOf.get(sel.id)} · {sel.subregion}</Eyebrow>
                <Heading level={3}>{sel.name}</Heading>
                <Text as="p" display="block">
                  {card?.name ? <span className="sci">{card.name}</span> : "This species"} is already in {sel.via.length} {sel.via.length === 1 ? "place" : "places"} with a route into {sel.name}.
                </Text>
                <VStack gap={1}>
                  {[...sel.via].sort((a, b) => b.q - a.q).slice(0, 8).map((v) => (
                    <HStack key={v.placeId} hAlign="between" gap={3}>
                      <Text>{v.place} <Text color="secondary" type="supporting">since {v.since}</Text></Text>
                      <span className="num">{v.q.toFixed(3)}</span>
                    </HStack>
                  ))}
                </VStack>
                <HStack gap={2} wrap="wrap">
                  <Button size="sm" label={`${sel.name}'s watch list`} href={`/watch?place=${sel.id}&year=${year}&group=${card?.group ?? "all"}`} />
                  <Button size="sm" variant="ghost" label="Routes into it" href={`/routes?place=${sel.id}&year=${year}`} />
                </HStack>
              </VStack>
            )}
          </Card>
        </aside>
      </section>
    </div>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <HStack gap={1.5} vAlign="center">
      <svg className="map" width={14} height={14} viewBox="0 0 14 14" style={{ width: 14, background: "none" }} aria-hidden="true"><circle className={cls} cx={7} cy={7} r={4.5} /></svg>
      <Text type="supporting" color="secondary">{label}</Text>
    </HStack>
  );
}
