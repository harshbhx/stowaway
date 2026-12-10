import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { InfoTip } from "@astryxdesign/core/InfoTip";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Section } from "@astryxdesign/core/Section";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { Token } from "@astryxdesign/core/Token";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import { VStack } from "@astryxdesign/core/VStack";
import { cacheKey } from "../engine/cache";
import { engine, useAnswer, useEngine } from "../engine/client";
import { download, watchListCsv } from "../lib/csv";
import { dwcChecklistCsv, dwcFilename } from "../lib/dwc";
import { useFeedLink } from "../lib/feedLink";
import { FollowFeed } from "../ui/FollowFeed";
import { PrintBulletin } from "../ui/PrintBulletin";
import { GBIF_CHECKED_LABEL, griisChecklist, peekList, rankList, SHOW, type Evidence, type ListAsk } from "../lib/lists";
import { provenance } from "../lib/verify";
import { fewGbifRecords, pageList, revealView, ruleLists } from "../lib/views";
import { precomputedState } from "../lib/precomputed";
import { sharePath } from "../lib/share-page";
import { GROUP_LABEL, longDate, useForecastSeal, usePlaces, YEARS, yearLabel } from "../lib/data";
import { the } from "../lib/names";
import { useHome } from "../lib/place";
import { countList } from "../lib/pulse";
import { verifyLater, warmAround } from "../lib/warm";
import { AppPage } from "../ui/app/AppPage";
import { FeedbackLink } from "../ui/app/FeedbackLink";
import { RuleList } from "../ui/app/RuleList";
import { SpeciesList } from "../ui/app/SpeciesList";
import { GroupControl, YearControl } from "../ui/controls";
import { GraphView } from "../ui/GraphView";
import { Download, Layers, LinkIcon } from "../ui/icons";
import { A, Loader, PendingRows } from "../ui/kit";
import { Guide } from "../ui/pip/Guide";
import { QueryStrip } from "../ui/query";
import { Term } from "../ui/Term";
import { WatchDetail } from "../ui/WatchDetail";

/** The species picked on each list in this visit, so coming back to a list (or to its year or group) keeps it. */
const picked = new Map<string, number>();

/** A place in the address that names no place: said plainly, with the way to choose one. Never another country's list. */
function PlaceNotFound({ asked }: { asked: string }) {
  const places = usePlaces();
  const navigate = useNavigate();
  const shown = asked.length > 40 ? `${asked.slice(0, 40)}…` : asked;
  return (
    <AppPage title="Place not found" description="This link asks for a place that isn't in the data, so there is no list to show.">
      <VStack gap={4} padding={4}>
        <EmptyState
          title={`No place with the id "${shown}"`}
          description="Place ids are whole numbers from the places STOWAWAY holds. Pick a place below, or go back to your own."
        />
        {places && (
          <Selector
            label="Choose a place"
            placeholder="Search 267 places"
            options={places.map((p) => ({ value: String(p.id), label: p.name, description: `${p.subregion}, ${p.records.toLocaleString()} records` }))}
            value={null}
            onChange={(v) => v && navigate(`/watch?place=${v}`)}
            hasClear
            hasSearch
            width="100%"
          />
        )}
        <HStack gap={2} wrap="wrap">
          <Button variant="primary" label="Open my place's list" href="/watch" />
          <Button label="Browse places on the map" href="/map" />
        </HStack>
      </VStack>
    </AppPage>
  );
}

export function Watch() {
  const places = usePlaces();
  const [sp] = useSearchParams();
  const asked = sp.get("place");
  // a place in the address must be one we hold; only when it is absent does the visitor's own place stand in
  if (asked !== null && places && !(/^\d+$/.test(asked) && places.some((p) => p.id === Number(asked)))) return <PlaceNotFound asked={asked} />;
  return <WatchList />;
}

/** The nearest year the capsules hold, for a year in the address that none does. */
const nearestYear = (y: number) => YEARS.reduce((best, c) => (Math.abs(c - y) < Math.abs(best - y) ? c : best), YEARS[0]);

function WatchList() {
  const places = usePlaces();
  const home = useHome();
  const { info } = useEngine();
  const [sp, setSp] = useSearchParams();
  // a year or group the data doesn't have is snapped to the nearest one or to "all", and the page says so
  const rawYear = sp.get("year");
  const wantYear = rawYear === null ? 2023 : /^\d+$/.test(rawYear) ? Number(rawYear) : NaN;
  const yearOk = (YEARS as readonly number[]).includes(wantYear);
  const rawGroup = sp.get("group");
  const groupOk = !rawGroup || rawGroup === "all" || rawGroup in GROUP_LABEL;
  // the visitor's place, today, all species, unless the address says otherwise (shared links keep working)
  const ask: ListAsk = {
    place: Number(sp.get("place") ?? home.id ?? 80),
    year: yearOk ? wantYear : Number.isNaN(wantYear) ? 2023 : nearestYear(wantYear),
    group: !groupOk || rawGroup === "all" || !rawGroup ? null : rawGroup,
    fine: sp.get("fine"),
  };
  const wantReveal = sp.get("reveal") === "1";
  const view = sp.get("view") === "graph" ? "graph" : "board";
  // which ranking the list shows: the route graph's, or one of the two simple rules' it is tested against
  const rule = sp.get("rule") === "neighbour" ? "neighbour" : sp.get("rule") === "size" ? "size" : "graph";
  const showToast = useToast();
  const seal = useForecastSeal();
  /** Change one setting. Anything that changes the list also clears a narrower group and a shared reveal. */
  const set = (changes: Record<string, string | null>, keep: string[] = []) => {
    const next = new URLSearchParams(sp);
    for (const k of ["fine", "reveal"]) if (!keep.includes(k)) next.delete(k);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    setSp(next, { replace: true });
  };

  // The list on screen. A list asked for before in this visit is drawn at once; otherwise the last one stays
  // (dimmed, marked busy) until the new one arrives, and the page describes the list it shows.
  const askKey = cacheKey("watch", ask);
  const a = useAnswer(
    // asked at once: a list computed ahead of time shows before the tab's graph is open (lib/views.ts)
    askKey,
    () => pageList.get(ask).then((got) => ({ ask, key: askKey, got })),
    () => {
      const got = pageList.peek(ask) ?? peekList(ask);
      return got && { ask, key: askKey, got };
    },
  );
  const shownKey = a.data?.key ?? askKey;
  const { place, year, group, fine } = a.data?.ask ?? ask;
  const today = year === 2023;
  const rows = a.data?.got.rows ?? null;
  const result = a.data?.got.result ?? null;
  const seen: Evidence = a.data?.got.seen ?? null;
  const loading = a.loading;

  const [sheet, setSheet] = useState(false);
  const [, setPickedOne] = useState(0);
  // Reveal, once pressed (or asked for by a shared link) for the list on screen: computed ahead of time for every
  // place's lists of the sealed years (lib/views.ts), so it answers at once; asked of the tab's graph otherwise
  const shownAsk = a.data?.ask ?? ask;
  const revealOn = wantReveal && !today && !!a.data && !a.stale;
  const rv = useAnswer(revealOn ? cacheKey("reveal", shownAsk) : null, () => revealView.get(shownAsk), () => revealView.peek(shownAsk));
  const reveal = revealOn && !rv.stale ? rv.data : null;
  const revealing = revealOn && rv.loading;
  // the two simple rules' lists for the same place, year and group: computed ahead of time for every place's lists;
  // asked of the graph only when they are shown (a narrower group), as the size rule takes seconds
  const wantRules = view === "board" && !!a.data && !a.stale && (rule !== "graph" || ruleLists.peek(shownAsk) !== undefined);
  const ra = useAnswer(wantRules ? cacheKey("rules", shownAsk) : null, () => ruleLists.get(shownAsk), () => ruleLists.peek(shownAsk));
  const rules = wantRules && !ra.stale ? ra.data : null;
  const error = a.error ?? (revealOn ? rv.error : null) ?? (rule !== "graph" && wantRules ? ra.error : null);
  // the finer groups for the selector, asked once the list is on screen so they never hold it up
  const fines = useAnswer(info && rows ? "fine groups" : null, () => engine.query<{ fine: string; group: string; species: number }>("fine_groups", {}), () => engine.peek("fine_groups", {})).data?.rows ?? [];

  const lists = useMemo(() => rankList(rows, seen), [rows, seen]);
  const { ranked, there, natives } = lists;
  // the species picked on this list before, else the top one that isn't set aside
  const selected = picked.get(shownKey) ?? rows?.find((x) => !x.possiblyNative && !(seen?.rows.get(x.id)?.records) && !seen?.rows.get(x.id)?.griis)?.id ?? null;
  const max = ranked[0]?.score ?? 1;
  const target = places?.find((p) => p.id === place);
  useFeedLink(target?.id, target?.name);
  /** the place as it reads in a sentence: "the United Kingdom" */
  const tn = target ? the(target.name) : "this place";
  const region = target?.subregion;
  // today's lists: species GBIF holds a few records of in the country, too few to set them aside
  const few = seen && target?.gbif ? fewGbifRecords(place) : undefined;
  const sel = rows?.find((r) => r.id === selected) ?? null;
  // the site's pulse counts this place's list, of any year, once it is on screen (lib/pulse.ts: anonymous, once a
  // day per place)
  const onScreen = !!target && !loading && ranked.length > 0;
  // once the list is on screen, what comes next loads in the background
  const shownOnce = rows !== null;
  useEffect(() => {
    if (shownOnce) warmAround(home.id);
  }, [shownOnce, home.id]);
  useEffect(() => {
    if (onScreen) countList(place);
  }, [onScreen, place]);

  const tally = reveal && { graph: reveal.arrived.size, size: reveal.size.size, neighbour: reveal.neighbour.size };
  // the route graph's top species the neighbour rule's top list doesn't have
  const onlyRoutes = rules ? new Set(ranked.map((r) => r.id).filter((id) => !rules.neighbour.rows.some((n) => n.id === id))) : null;
  const source = provenance(result, seen?.result, reveal?.result, rules?.neighbour.result, rule === "size" ? rules?.size.result : null);
  // something shown from the precomputed answers after the first check (a Reveal, another year): check it too
  useEffect(() => {
    if (source === "precomputed") verifyLater();
  }, [source, shownKey, reveal]);

  // no list yet, and none computed ahead of time: the list appears when the tab's graph is open
  const waitForGraph = !info && !rows && !["pending", "unasked"].includes(precomputedState(ask.place));
  if (!places || waitForGraph) {
    const name = places?.find((p) => p.id === place)?.name ?? home.place?.name;
    return (
      <AppPage title={<>Expected in {name ? the(name) : "your place"}</>} description="The list appears as soon as Relate has built the graph in this tab.">
        <VStack padding={4}><Loader title="Preparing your list" /></VStack>
      </AppPage>
    );
  }

  const fineOptions = fines.filter((f) => !ask.group || f.group === ask.group);
  const what = fine ?? (group ? GROUP_LABEL[group] : "All species");

  function exportCsv() {
    const csv = watchListCsv({
      place: target?.name ?? String(place), asOf: yearLabel(year), group: what, rows: ranked, url: window.location.href,
      arrived: reveal?.arrived, windowEnd: year + 10, seen: seen?.rows, placeId: place,
    });
    download(`stowaway-${(target?.name ?? "place").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${year}-${what.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`, csv);
  }

  function exportDwc() {
    const placeName = target?.name ?? String(place);
    download(dwcFilename(placeName, year, what), dwcChecklistCsv({ place: placeName, iso2: target?.iso2, year, group: what, rows: ranked, url: window.location.href }));
  }

  async function copyLink() {
    const url = new URL(window.location.href);
    if (reveal) url.searchParams.set("reveal", "1");
    // today's list of all species has a link whose preview shows this place's own list (lib/share-page.ts)
    const own = today && !group && !fine && !reveal && view === "board";
    const link = own ? `${url.origin}${sharePath(place)}` : url.toString();
    try {
      await navigator.clipboard.writeText(link);
      showToast({ body: reveal ? "Link copied. It opens this list already revealed." : "Link copied." });
    } catch {
      showToast({ body: "Couldn't copy. The address bar has the link.", type: "error" });
    }
  }

  const elsewhere = sp.get("place") != null && home.id != null && ask.place !== home.id ? home.place : null;
  const backHref = (() => {
    const next = new URLSearchParams(sp);
    for (const k of ["place", "fine", "reveal"]) next.delete(k);
    return `/watch${next.size ? `?${next}` : ""}`;
  })();
  const pick = (id: number) => {
    picked.set(shownKey, id);
    setPickedOne((n) => n + 1);
    setSheet(true);
  };

  const controls = (
    <Grid columns={{ minWidth: 300 }} gap={4}>
      <YearControl value={ask.year} onChange={(y) => set({ year: String(y) }, ["fine"])} />
      <GroupControl value={ask.group} onChange={(g) => set({ group: g ?? "all" })} />
      {fineOptions.length > 1 && (
        <Selector
          label="Narrow to one group"
          placeholder={`All ${ask.group ? GROUP_LABEL[ask.group].toLowerCase() : "species"}`}
          options={fineOptions.map((f) => ({ value: f.fine, label: f.fine, description: `${f.species.toLocaleString()} species` }))}
          value={ask.fine ?? null}
          onChange={(v) => set({ fine: v })}
          hasClear
          hasSearch={fineOptions.length > 8}
          width="100%"
        />
      )}
    </Grid>
  );

  const actions = (
    <>
      {!today && (
        <Button
          variant="primary"
          label={reveal ? "Revealed" : `Reveal ${year + 1} to ${year + 10}`}
          icon={<Icon icon={Layers} />}
          isLoading={revealing}
          // the list on screen is the last one while the next is on its way: nothing to reveal until it arrives
          isDisabled={!ranked.length || !!reveal || a.stale}
          onClick={() => set({ reveal: "1" }, ["fine"])}
        />
      )}
      <Button label="CSV" tooltip="Download this list as a CSV file" icon={<Icon icon={Download} />} isDisabled={!ranked.length || a.stale} onClick={exportCsv} />
      <Button label="Checklist (Darwin Core)" tooltip="Download this list as a Darwin Core checklist: every species marked absent, a forecast and not a record" icon={<Icon icon={Download} />} isDisabled={!ranked.length || a.stale} onClick={exportDwc} />
      <FollowFeed place={target?.id} name={target?.name} />
      <PrintBulletin place={target?.id} year={year} group={group} />
      <Button label="Copy link" tooltip="Copy a link that reopens this list" icon={<Icon icon={LinkIcon} />} onClick={() => { void copyLink(); }} />
    </>
  );

  const selRank = sel ? ranked.findIndex((r) => r.id === sel.id) + 1 : 0;
  const askedPlace = ask.place !== place ? places.find((p) => p.id === ask.place) : undefined;
  return (
    <AppPage
      source={source}
      busy={a.stale ? (askedPlace ? `Opening ${the(askedPlace.name)}` : "Ranking the list") : undefined}
      title={<>Expected in {tn}</>}
      description={<>{what} most likely to be recorded {target ? `in ${tn} ` : ""}next, {today ? "from every record up to 2023" : `forecast with records up to ${year} and nothing after`}.</>}
      actions={actions}
      controls={controls}
      back={elsewhere ? { label: `Back to ${the(elsewhere.name)}`, href: backHref } : undefined}
      panel={view === "graph" ? undefined : {
        label: sel ? `Details for ${sel.common ? `the ${sel.common}` : sel.name}` : "Details",
        content: <WatchDetail row={sel} rank={selRank} places={places} place={place} year={year} group={group} few={sel && !seen?.rows.get(sel.id)?.records ? few?.get(sel.id) : undefined} />,
        isOpen: sheet && !!sel,
        onClose: () => setSheet(false),
      }}
    >
      <VStack gap={0}>
        <VStack gap={3} padding={4}>
          <Guide id="watch" title="How to read a watch list">
            <Text type="body">Each row is a foreign species not yet recorded in {tn}, most likely first. To test a list, pick a past year such as 2000, then press Reveal to see which species really arrived.</Text>
          </Guide>
          {today && !target?.gbif && (
            <Banner status="warning" title={`No GBIF check for ${tn}`} description="GBIF counts records by country, and this place shares its country code with others. Some species listed may already be here." />
          )}
          {!yearOk && (
            <Banner status="warning" title={`No list for ${rawYear}`} description={<>The data holds lists for {YEARS.map((y, i) => <span key={y}>{i ? (i === YEARS.length - 1 ? " and " : ", ") : ""}<A href={`/watch?${new URLSearchParams({ ...Object.fromEntries(sp), year: String(y) })}`}>{yearLabel(y).toLowerCase() === "today" ? "today" : y}</A></span>)}. Showing {yearLabel(ask.year) === "Today" ? "today" : ask.year}, the nearest.</>} />
          )}
          {!groupOk && (
            <Banner status="warning" title={`No group called "${rawGroup}"`} description={<>The groups are insects, plants and other animals and more. Showing all species.</>} />
          )}
          {year === 2010 && <Banner status="warning" title="2010 is a partial capsule" description="Records after 2010 are thin, so fewer arrivals show up for every method." />}
          {target && target.records < 200 && <Banner status="warning" title="Thin data for this place" description={`Only ${target.records} first records exist for ${tn}, so its routes are learned from little.`} />}
          {error && <Banner status="error" title="The query failed" description={error} />}
          <VStack gap={1}>
            <Heading level={2}>{what} expected next</Heading>
            <div className="board-notes">
              <VStack gap={1}>
                {rule === "graph" ? (
                  <Text type="supporting" color="secondary">
                    The top {SHOW}, ranked by the routes into {tn} learned from the ten years before {today ? "2011" : year + 1}.{" "}
                    {reveal ? `Marked with what was recorded by ${year + 10}.` : today ? "Each bar compares a species with number 1." : "Reveal opens the ten years that followed."}
                  </Text>
                ) : (
                  <Text type="supporting" color="secondary">
                    {rule === "neighbour"
                      ? `The neighbour rule's top ${SHOW}: the species recorded in the most places of the same world region as ${tn}${region ? ` (${region})` : ""}`
                      : `The size rule's top ${SHOW}: the species recorded in the most places worldwide`}
                    , and not yet in {tn}{today ? "" : ` by ${year}`}. It uses no routes; the pre-registered test compares the route graph with it.{" "}
                    {reveal ? `Marked with what was recorded by ${year + 10}.` : today ? "Unlike the route graph's list, it isn't checked against GBIF." : "Reveal opens the ten years that followed."}
                  </Text>
                )}
                {rule === "graph" && onlyRoutes && ranked.length > 0 && (
                  <Text type="supporting" color="secondary">
                    {onlyRoutes.size} of these {ranked.length} are not in the neighbour rule's top {SHOW}, and are marked{" "}
                    <span className="term">
                      Only the routes
                      <InfoTip
                        size="xsm"
                        label="What “Only the routes” means"
                        content={`The neighbour rule lists the species recorded in the most places of the same world region as ${tn}, with no routes. A species marked Only the routes is not in its top ${SHOW}: the routes into ${tn} put it on this list. Switch to Neighbour rule to compare.`}
                      />
                    </span>
                    .
                  </Text>
                )}
                {today && (
                  <Text type="supporting" color="secondary">
                    It can't be checked until its ten years have passed.
                    {seal && !fine ? <> So its top {SHOW} were <A href="/scorecard#sealed" color="inherit" hasUnderline>sealed on {longDate(seal.sealedOn)}</A>, to be checked later.</> : null}
                  </Text>
                )}
                {today && target?.gbif && (
                  <Text type="supporting" color="secondary">
                    {there.length ? `${there.length} species` : "Species"} that <Term k="gbif" /> holds 10 or more records of in {tn}{griisChecklist(place) ? <>, or that <a href={griisChecklist(place)!.url} target="_blank" rel="noreferrer">GRIIS {tn}</a> lists as introduced,</> : ""} {there.length ? "are set aside; they are under the list" : "would be set aside"}. GBIF counts by country, so territories with the same country code count too. GBIF was asked on {GBIF_CHECKED_LABEL}.
                    {ranked.some((r) => few?.has(r.id)) ? " A species it holds 1 to 9 records of stays on the list, and its row says so." : ""}
                  </Text>
                )}
              </VStack>
            </div>
          </VStack>
        </VStack>

        {reveal && (
          <Section dividers={["top"]} padding={4}>
            <VStack gap={3}>
              <Text type="large"><b>{tally!.graph} of {SHOW}</b> on {rule === "graph" ? "this list" : "the route graph's list"} were first recorded in {tn} within ten years.</Text>
              <div className="tally">
                <MetadataList label={{ width: 132 }}>
                  {([["Route graph", tally!.graph, "accent"], ["Neighbour rule", tally!.neighbour, "neutral"], ["Size rule", tally!.size, "neutral"]] as const).map(([label, value, variant]) => (
                    <MetadataListItem key={label} label={label}>
                      <ProgressBar label={`${label}: ${value} of ${SHOW}`} isLabelHidden value={value} max={SHOW} variant={variant} hasValueLabel formatValueLabel={(v, m) => `${v} of ${m}`} />
                    </MetadataListItem>
                  ))}
                </MetadataList>
              </div>
              <Text type="supporting" color="secondary">One place, one year. The pooled, pre-registered test is on the <A href="/scorecard">scorecard</A>.</Text>
            </VStack>
          </Section>
        )}

        <Toolbar
          label="Show the list as"
          dividers={["top", "bottom"]}
          startContent={
            <HStack gap={4} vAlign="center" wrap="wrap">
              <SegmentedControl label="Show the list as" value={view} onChange={(v) => set({ view: v === "graph" ? "graph" : null }, ["fine", "reveal"])} size="sm">
                <SegmentedControlItem value="board" label="List" />
                <SegmentedControlItem value="graph" label="Graph" />
              </SegmentedControl>
              {view === "board" && (
                <HStack gap={2} vAlign="center" className="rule-switch">
                  <Text type="supporting" color="secondary" aria-hidden>Ranked by</Text>
                  <SegmentedControl label="Ranked by" className="rule-segments" value={rule} onChange={(v) => set({ rule: v === "graph" ? null : v }, ["fine", "reveal"])} size="sm">
                    <SegmentedControlItem value="graph" label="Route graph" />
                    <SegmentedControlItem value="neighbour" label="Neighbour rule" />
                    <SegmentedControlItem value="size" label="Size rule" />
                  </SegmentedControl>
                </HStack>
              )}
            </HStack>
          }
          endContent={
            a.stale ? (
              // the list below is the last one, kept on screen while the new one is ranked
              <span className="updating" role="status"><Spinner size="sm" aria-hidden /><Text type="supporting" color="secondary">Updating the list</Text></span>
            ) : (
              <Text type="supporting" color="secondary">{view === "graph" ? "The Relate graph behind the top of this list" : !rows ? "Ranking the list" : rule !== "graph" ? (rules ? `${rules[rule].rows.length} species` : "") : `${ranked.length} species`}</Text>
            )
          }
        />

        {view === "graph" && rows ? (
          <Card padding={4}><GraphView rows={ranked} target={tn} /></Card>
        ) : loading && !rows ? (
          <VStack gap={2} padding={4}>
            <div className="ranking" role="status"><Spinner size="sm" aria-label="Working" /><Text type="supporting" color="secondary">Ranking species by their routes into {tn}, in Relate in this tab</Text></div>
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={64} index={i} />)}
          </VStack>
        ) : rule !== "graph" && rows ? (
          !rules ? (
            // asked of the graph (a narrower group): its space is kept, still, until it arrives
            <VStack gap={2} padding={4}>
              <PendingRows rows={6} height={64} note={`Asking Relate for the ${rule} rule's list${info ? "" : ", once the graph is open"}`} />
            </VStack>
          ) : rules[rule].rows.length === 0 ? (
            <EmptyState title="Nothing on this list" description={`The ${rule} rule has no ${fine ? fine.toLowerCase() : `foreign ${group ?? ""} species`} for ${tn} by ${yearLabel(year)}.`} />
          ) : (
            <div className="rule-list">
              <RuleList rows={rules[rule].rows} rule={rule} outcome={reveal ? { arrived: reveal[rule], by: year + 10 } : undefined} />
            </div>
          )
        ) : ranked.length === 0 ? (
          <EmptyState title="Nothing on this list" description={`No ${fine ? fine.toLowerCase() : `foreign ${group ?? ""} species`} have a route into ${tn} by ${yearLabel(year)}.`} />
        ) : (
          <div className="species-list" aria-busy={loading}>
            <SpeciesList
              rows={ranked}
              max={max}
              selected={selected}
              onSelect={pick}
              outcome={reveal ? { arrived: reveal.arrived, by: year + 10 } : undefined}
              seen={seen?.rows}
              country={tn}
              place={place}
              few={few}
              tags={onlyRoutes ? (r) => onlyRoutes.has(r.id) && <Token size="sm" color="gray" label="Only the routes" description={`Not in the neighbour rule's top ${SHOW}`} /> : undefined}
            />
          </div>
        )}

        <VStack gap={4} padding={4}>
          {ranked.length > 0 && <FeedbackLink place={target?.name ?? String(place)} year={year} group={group} />}
          {there.length > 0 && (
            <Collapsible defaultIsOpen={false} trigger={<Text type="body" weight="medium">The {there.length} set aside: already in {tn} per GBIF or GRIIS</Text>}>
              <div className="species-list set-aside">
                <SpeciesList rows={there} max={max} selected={selected} onSelect={pick} ranked={false} seen={seen?.rows} country={tn} place={place} few={few} />
              </div>
            </Collapsible>
          )}
          {natives.length > 0 && (
            <Collapsible defaultIsOpen={false} trigger={<Text type="body" weight="medium">The {natives.length} possibly native here</Text>}>
              <div className="species-list set-aside">
                <SpeciesList rows={natives} max={max} selected={selected} onSelect={pick} ranked={false} />
              </div>
            </Collapsible>
          )}
          <QueryStrip result={result} />
          {seen && <QueryStrip result={seen.result} note="GBIF evidence" />}
          {reveal && <QueryStrip result={reveal.result} />}
          {rules && rule !== "graph" && <QueryStrip result={rules[rule].result} />}
        </VStack>
      </VStack>
    </AppPage>
  );
}
