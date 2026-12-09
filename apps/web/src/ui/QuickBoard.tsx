// The landing page's first answer: pick a country, get the ten species most likely to be recorded
// there next, with the routes behind each and a way to ask why. Starts on the visitor's own country
// when the browser's language setting names one (nothing is looked up to find it).
// It answers at once from the sealed forecast file (quick.json, the top 10 of results/forecasts-2023.json),
// then Relate's live answer replaces it, with the routes, and is checked against the sealed list. Once a live
// answer is on screen, picking another place keeps it there (marked busy) until the new place's arrives, and a
// place asked for before in this visit answers at once.
import { useMemo } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useAnswer, useEngineInfo } from "../engine/client";
import type { WatchRow } from "../engine/types";
import { longDate, useJson } from "../lib/data";
import { useHome } from "../lib/place";
import { peekList, rankList, setAsideByFix, TODAY, type FetchedList } from "../lib/lists";
import { overview, pageList, type Overview } from "../lib/views";
import { PlacePicker } from "./controls";
import { SpeciesList } from "./app/SpeciesList";
import { StageText } from "./app/Progress";
import { provenance } from "../lib/verify";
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

/** The live answer for one place: its list of today, and with `details` the overview's routes and what is near. */
type Live = { place: number; list: FetchedList; details: Overview | null };

/** The state behind the first answer, shared by the list and the globe above it. `details` asks for the overview's
 *  first screen too (lib/views.ts), so it arrives as one answer with the list. Everything returned describes the
 *  place on screen (`id`), which, while another place's answer is on its way (`stale`), is the one shown before. */
export function useQuick({ details = false }: { details?: boolean } = {}) {
  // the graph's progress is not read here: the page around this answer doesn't redraw as the graph builds
  const info = useEngineInfo();
  const { id: want, places, setHome: setPlace } = useHome();
  const quick = useJson<QuickFile>("quick.json");
  const ask = want !== null ? { place: want, year: TODAY, group: null, fine: null } : null;
  const a = useAnswer<Live>(
    // asked at once: a place's precomputed answer shows before the tab's graph is open (lib/views.ts)
    want !== null ? `${want} ${details}` : null,
    details
      ? () => overview.get(want!).then((o) => ({ place: want!, list: o.list, details: o }))
      : () => pageList.get(ask!).then((list) => ({ place: want!, list, details: null })),
    () => {
      if (details) {
        const o = overview.peek(want!);
        return o && { place: want!, list: o.list, details: o };
      }
      const list = pageList.peek(ask!) ?? peekList(ask!);
      return list && { place: want!, list, details: null };
    },
  );
  // the place on screen: the live answer's, or before there is one, the place asked for (its sealed list)
  const id = a.data?.place ?? want;
  const target = places?.find((p) => p.id === id) ?? null;
  const asked = places?.find((p) => p.id === want) ?? null;
  const sealed = useMemo(() => (quick && id !== null ? sealedRows(quick, id) : null), [quick, id]);
  const ranked = useMemo(() => (a.data ? rankList(a.data.list.rows, a.data.list.seen, SHOW) : null), [a.data]);
  const rows = ranked?.ranked ?? null;
  const shown = rows ?? sealed;
  const live = rows !== null;
  /** the list was computed ahead of time and not yet checked in this tab, or has been checked (lib/verify.ts) */
  const source = a.data ? provenance(a.data.list.result, a.data.list.seen?.result) : null;
  const agrees = live && sealed !== null && rows.length === sealed.length && rows.every((r, i) => r.id === sealed[i].id);
  /** sealed picks the later checks (corrected GBIF check, GRIIS checklist) set aside here; when only they differ, the rest still match in order */
  const fixed = useMemo(() => (live && sealed && id !== null ? sealed.filter((r) => setAsideByFix(id, r.id)).length : 0), [live, sealed, id]);
  const agreesButFixed =
    live && sealed !== null && id !== null && !agrees && fixed > 0 && (() => {
      const kept = sealed.filter((r) => !setAsideByFix(id, r.id));
      return kept.every((r, i) => rows[i]?.id === r.id);
    })();
  const aside = ranked?.there.length ?? 0;
  const ms = a.data ? a.data.list.result.ms + (a.data.list.seen?.result.ms ?? 0) : 0;

  /** the places the listed species would ride in from, heaviest first: the routes the globe draws */
  const routes = useMemo(() => {
    const w = new Map<number, number>();
    for (const r of rows ?? []) for (const v of r.via) w.set(v.placeId, (w.get(v.placeId) ?? 0) + v.q);
    return [...w].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([from, weight]) => ({ from, weight }));
  }, [rows]);
  return { info, places, quick, id, want, asked, stale: a.stale, details: a.data?.details ?? null, setPlace, target, shown, live, source, agrees, agreesButFixed, fixed, aside, ms, error: a.error, routes };
}

export function QuickBoard({ q, limit, picker = true }: { q: Quick; /** show only the first rows */ limit?: number; picker?: boolean }) {
  const { places, quick, id, want, setPlace, target, live, source, agrees, agreesButFixed, fixed, aside, ms, error, stale } = q;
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
            {picker && places && want !== null && <div className="quick-pick"><PlacePicker places={places} value={want} onChange={setPlace} label="Country or territory" /></div>}
          </HStack>
          <Divider />
          <div aria-busy={(!live || stale) && !error} className={stale ? "is-stale" : undefined}>
            {error && !shown ? (
              <VStack padding={4}><Text type="supporting" color="secondary">The graph couldn't answer: {error}</Text></VStack>
            ) : !shown ? (
              <VStack gap={2} padding={4}>
                {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={52} index={i} />)}
                <Text type="supporting" color="secondary"><StageText /></Text>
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
                          <>{source === "precomputed" ? <>Computed by Relate from the same queries (watchlist.cypher and seen_in.cypher); your tab is opening its own copy of the graph to check it.</> : source === "verified" ? <>Checked in this tab: Relate in your browser gives the same answer, no server involved.</> : <>Asked of Relate in this tab: watchlist.cypher and seen_in.cypher answered in {ms.toFixed(0)} ms, no server involved.</>}{quick && (agrees ? <> Matches the forecast sealed on {longDate(quick.sealedOn)}.</> : agreesButFixed ? <> Matches the forecast sealed on {longDate(quick.sealedOn)}, apart from {fixed === 1 ? "1 species" : `${fixed} species`} that later checks (a fix to the GBIF check, and the GRIIS checklist) found already recorded here.</> : <> Differs from the forecast sealed on {longDate(quick.sealedOn)}.</>)} Most picks on any list still miss: this is what to watch, not a prediction.</>
                        ) : (
                          <>This is the forecast we sealed on {quick ? longDate(quick.sealedOn) : "3 December 2026"}. Your browser is reading the records now (<StageText lower />); the live answer, with where each would come from, replaces it in a moment.</>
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
