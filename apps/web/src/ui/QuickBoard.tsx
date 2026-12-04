// The landing page's first answer: pick a country, get the ten species most likely to be recorded
// there next, with the routes behind each and a way to ask why. Starts on the visitor's own country
// when the browser's language setting names one (nothing is looked up to find it).
// It answers at once from the sealed forecast file (quick.json, the top 10 of results/forecasts-2023.json),
// then Relate's live answer replaces it, with the routes, and is checked against the sealed list.
import { useEffect, useMemo, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import { longDate, useJson } from "../lib/data";
import { useHome } from "../lib/place";
import { fetchList, rankList, TODAY } from "../lib/lists";
import { PlacePicker } from "./controls";
import { SpeciesList } from "./app/SpeciesList";
import { the } from "../lib/names";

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
  const { id, places, setHome: setPlace } = useHome();
  const quick = useJson<QuickFile>("quick.json");
  const [rows, setRows] = useState<WatchRow[] | null>(null);
  const [aside, setAside] = useState(0);
  const [ms, setMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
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

export function QuickBoard({ q, limit, picker = true }: { q: Quick; /** show only the first rows */ limit?: number; picker?: boolean }) {
  const { info, stage, places, quick, id, setPlace, target, live, agrees, aside, ms, error } = q;
  const shown = limit && q.shown ? q.shown.slice(0, limit) : q.shown;
  const max = shown?.[0]?.score ?? 1;
  return (
    <section aria-labelledby="quick-board">
      <Card padding={0}>
        <VStack gap={0}>
          <HStack gap={4} vAlign="end" wrap="wrap" padding={4}>
            <StackItem size="fill">
              <VStack gap={1}>
                <Heading level={2} id="quick-board">Expected in {target ? the(target.name) : "your country"}</Heading>
                <Text type="body" color="secondary">
                  The foreign species most likely to be recorded there next, from every record up to 2023{aside ? `, leaving out ${aside} that are already seen there` : ""}. None of them is recorded there yet.
                </Text>
              </VStack>
            </StackItem>
            {picker && places && id !== null && <div className="quick-pick"><PlacePicker places={places} value={id} onChange={setPlace} label="Country or territory" /></div>}
          </HStack>
          <Divider />
          <div aria-busy={!live && !error}>
            {error && !shown ? (
              <VStack padding={4}><Text type="supporting" color="secondary">The graph couldn't answer: {error}</Text></VStack>
            ) : !shown ? (
              <VStack gap={2} padding={4}>
                {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={52} index={i} />)}
                <Text type="supporting" color="secondary">{info ? "Asking the graph" : stage.label}</Text>
              </VStack>
            ) : shown.length === 0 ? (
              <VStack padding={4}><Text type="supporting" color="secondary">Too few first records have been published for {target ? the(target.name) : "this place"} to learn routes into it. Try a neighbour.</Text></VStack>
            ) : (
              <div className="species-list">
                <SpeciesList
                  rows={shown}
                  max={max}
                  noRoutes="Where each would come from arrives with the graph"
                  trailing={(r) => (
                    <Button size="sm" label={`Ask why ${r.common ?? r.name} is on the list`} href={`/ask?q=${encodeURIComponent(`Why is ${r.common ? `the ${r.common}` : r.name} on ${target ? the(target.name) : "this place"}'s list?`)}`}>Ask why</Button>
                  )}
                />
              </div>
            )}
          </div>
          {shown && shown.length > 0 && (
            <>
              <Divider />
              <div className="quick-foot">
                <HStack gap={4} vAlign="center" wrap="wrap" padding={4}>
                  <StackItem size="fill">
                    <div role="status">
                      <Text type="supporting" color="secondary">
                        {live ? (
                          <>Asked of Relate in this tab: watchlist.cypher and seen_in.cypher answered in {ms.toFixed(0)} ms, no server involved.{quick && (agrees ? <> Matches the forecast sealed on {longDate(quick.sealedOn)}.</> : <> Differs from the forecast sealed on {longDate(quick.sealedOn)}.</>)} Most picks on any list still miss: this is what to watch, not a prediction.</>
                        ) : (
                          <>This is the forecast we sealed on {quick ? longDate(quick.sealedOn) : "3 December 2026"}. Your browser is reading the records now ({info ? "asking the graph" : stage.label.toLowerCase()}); the live answer, with where each would come from, replaces it in a moment.</>
                        )}
                      </Text>
                    </div>
                  </StackItem>
                  <Button label="Open the full list" href={`/watch?place=${id}&year=${TODAY}&group=all`} />
                </HStack>
              </div>
            </>
          )}
        </VStack>
      </Card>
    </section>
  );
}
