// The catalog that draws an answer's components (agent/a2ui.ts): the only components an agent's message can ask for,
// each built from the site's own parts and fed only by the rows of this answer's tool calls. A watch list is a ranked
// list with a bar against number 1 (or the graph behind it), with its outcomes once it is checked; the routes into a
// place are bars of their strength; where a species goes next is a map; a what-if is the rank before and after; a count
// is bars; a stat row is a few figures; a Cypher card is one query that ran. Each says which lookup it was drawn from
// and opens the full page for it with the same parameters. While the tools run, the turn's own default surface is drawn
// as each finishes; when the answer comes, the answerer's message takes its place.
import { useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Button } from "@astryxdesign/core/Button";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { callIdOf, dataModelOf, surfaceFor, validate, type ListSpecies, type Resolved } from "../../agent/a2ui";
import { localShortlist } from "../../agent/shortlist";
import type { Step } from "../../agent/steps";
import type { WatchRow } from "../../engine/types";
import { download, shortlistCsv } from "../../lib/csv";
import { usePlaces } from "../../lib/data";
import { plural, the } from "../../lib/names";
import { Compare, GROUP_NAME, Outcome } from "../app/SpeciesList";
import { cypher } from "../cypher";
import { GraphView } from "../GraphView";
import { GROUP_PAINT } from "../paints";
import { in100, Squares } from "../PerHundred";
import { engineHref } from "./engineLink";
import { Figure } from "./Figure";
import { RouteChains } from "./ChainsViz";
import { NextMap, WhatIf } from "./VisualParts";
import type { TraceItem } from "./Trace";

const DRAWS = new Set(["watch_list", "where_next", "how_it_could_get_here", "route_evidence", "what_if"]);
const SHORT = new Set(["add_to_shortlist", "remove_from_shortlist", "view_shortlist"]);
const when = (y: number) => (y === 2023 ? "today" : `as of ${y}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const groupWord = (g: string | null | undefined) => (!g || g === "all" ? "All species" : g === "other" ? "Other species" : cap(g));

/** What every drawn component is given: the step its data came from (to open its card), and place names. */
export interface Ctx { step: (call: string) => string; tool: (call: string) => string; place: (id: number) => string; onReveal?: (step: string) => void }

/** The tool's rows as the graph drawing reads them (only the three strongest routes per species come back). */
const asRows = (species: ListSpecies[]): WatchRow[] =>
  species.map((s) => ({
    id: s.id, name: s.name, common: s.common, gbifKey: null, group: s.group as WatchRow["group"], fine: "", score: s.score, spread: s.recorded_in_places, firstSeen: 0, possiblyNative: false,
    via: s.rides_in_from.map((v) => ({ place: v.place, placeId: v.place_id, q: v.route_q, since: v.recorded_there_since })),
  }));

function fromWords(s: ListSpecies): string {
  const xs = s.rides_in_from.map((v) => the(v.place));
  const list = xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
  return s.other_routes ? `${list} +${s.other_routes}` : list;
}

function WatchListViz({ r, ctx }: { r: Extract<Resolved, { kind: "WatchList" | "RouteGraph" }>; ctx: Ctx }) {
  const [view, setView] = useState(r.kind === "RouteGraph" ? "graph" : "list");
  const [all, setAll] = useState(false);
  const out = r.list;
  const place = ctx.place(out.place_id);
  const focus = r.kind === "WatchList" ? r.highlight : null;
  const outcomes = r.kind === "WatchList" ? r.outcomes : null;
  const show = r.kind === "WatchList" ? r.limit : 5;
  const sp = out.species;
  const max = sp[0]?.score || 1;
  const focusAt = focus != null ? sp.findIndex((s) => s.id === focus) : -1;
  const rows = all || sp.length <= show + 1 ? sp : [...sp.slice(0, show), ...(focusAt >= show ? [sp[focusAt]] : [])];
  const hits = outcomes ? sp.filter((s) => outcomes.arrived[s.id] != null).length : 0;
  const href = `/watch?place=${out.place_id}&year=${out.as_of}&group=${out.group}${outcomes ? "&reveal=1" : ""}`;
  const aside = out.set_aside_already_recorded_in_country_per_gbif;
  return (
    <Figure
      kind="list"
      title={r.title ?? (r.kind === "RouteGraph" ? `The graph behind ${the(place)}'s list` : `${place}'s watch list`)}
      meta={<>{groupWord(out.group)}, {when(out.as_of)}. Routes learned {out.routes_learned_from[0]} to {out.routes_learned_from[1]}{aside ? `; ${aside} set aside that GBIF already holds records of there` : ""}.</>}
      href={href}
      open={outcomes ? "Open it with what arrived" : "Open the watch list"}
      step={ctx.step(r.call)}
      tool="watch_list"
      onReveal={ctx.onReveal}
      tools={
        <SegmentedControl label="Show the list as" size="sm" value={view} onChange={setView}>
          <SegmentedControlItem value="list" label="Ranked" />
          <SegmentedControlItem value="graph" label="Graph" />
        </SegmentedControl>
      }
    >
      {outcomes && (
        <div className="viz-tally">
          <Squares filled={hits} of={sp.length} label={`${hits} of ${sp.length} recorded by ${outcomes.window[1]}`} />
          <p><b>{hits} of {sp.length}</b> were first recorded in {the(place)} between {outcomes.window[0]} and {outcomes.window[1]}. The rest are still on the list, as misses.</p>
        </div>
      )}
      {view === "graph" ? (
        <GraphView rows={asRows(sp)} target={place} max={7} regionsMax={10} />
      ) : (
        <>
          <ol className="vlist" aria-label={`${place}'s watch list, ${groupWord(out.group).toLowerCase()}, ${when(out.as_of)}`}>
            {rows.map((s, i) => {
              const gap = i > 0 && s.rank !== rows[i - 1].rank + 1;
              return (
                <li key={s.id} className={`vrow${s.id === focus ? " is-focus" : ""}${gap ? " after-gap" : ""}`}>
                  <span className={s.rank <= 3 ? "vrank top" : "vrank"}>{s.rank}</span>
                  <span className="vwho">
                    <span className="vname">{s.common ?? <i>{s.name}</i>}{s.common && <i className="vsci">{s.name}</i>}{s.id === focus && <span className="vasked">asked about</span>}</span>
                    <span className="vfrom">
                      <i className="vdot" style={{ "--paint": `var(--sw-paint-${GROUP_PAINT[s.group] ?? "grey"})` } as CSSProperties} aria-hidden="true" />
                      {GROUP_NAME[s.group] ?? s.group}
                      {s.rides_in_from.length > 0 && <> · from {fromWords(s)}</>}
                    </span>
                  </span>
                  <span className="vend">{outcomes ? <Outcome year={outcomes.arrived[s.id] ?? null} by={outcomes.window[1]} /> : <Compare score={s.score} max={max} rank={s.rank} />}</span>
                </li>
              );
            })}
          </ol>
          {sp.length > show + 1 && (
            <div className="viz-more"><Button size="sm" variant="ghost" label={all ? `Show the top ${show === 5 ? "five" : "few"}` : `Show all ${sp.length}`} onClick={() => setAll((a) => !a)} /></div>
          )}
        </>
      )}
    </Figure>
  );
}

function RouteBarsViz({ r, ctx }: { r: Extract<Resolved, { kind: "RouteBars" }>; ctx: Ctx }) {
  const place = ctx.place(r.out.place_id);
  const routes = r.out.routes.slice(0, 8);
  const max = Math.max(...routes.map((x) => x.route_q), 1e-9);
  const [d0, d1] = r.out.learning_decade;
  const kind = (g: string, n: number) => (g === "insects" ? (n === 1 ? "insect" : "insects") : g === "plants" ? (n === 1 ? "plant" : "plants") : "species");
  return (
    <Figure
      kind="routes"
      title={r.title ?? `The routes into ${the(place)}`}
      meta={<>{groupWord(r.group)}, learned from {d0} to {d1}. Each bar is how many in every 100 species that could make the jump did.</>}
      href={`/map?place=${r.out.place_id}&year=${r.out.as_of}&group=${r.group ?? "all"}`}
      open="Open the map of routes"
      step={ctx.step(r.call)}
      tool="route_evidence"
      onReveal={ctx.onReveal}
    >
      <ul className="vbars">
        {routes.map((x, i) => (
          <li key={`${x.from_place_id}-${x.group}`} className="vbar-row" style={{ "--i": i } as CSSProperties}>
            <span className="vbar-label">From {the(x.from)}{!r.group && <span className="vbar-group"> · {GROUP_NAME[x.group] ?? x.group}</span>}</span>
            <span className="vbar-track" aria-hidden="true"><i style={{ width: `${Math.max(2, (x.route_q / max) * 100)}%` }} /></span>
            <span className="vbar-value"><b>{in100(x.route_q)}</b> in 100</span>
            <span className="vbar-sub">{x.species_moved.toLocaleString("en")} of {plural(x.species_eligible, kind(x.group, 1), kind(x.group, 2))} moved</span>
          </li>
        ))}
      </ul>
    </Figure>
  );
}

function BarChartViz({ r, ctx }: { r: Extract<Resolved, { kind: "BarChart" }>; ctx: Ctx }) {
  const max = Math.max(...r.rows.map((x) => x.value), 1e-9);
  const tool = ctx.tool(r.call);
  return (
    <Figure
      kind="chart"
      title={r.title ?? <>Counted by Relate: <code>{r.value}</code> by <code>{r.label}</code></>}
      meta={`${plural(r.rows.length, "row")}, as the query returned them`}
      href={r.query ? engineHref({ name: tool === "run_cypher" ? "cypher" : tool, query: r.query, params: r.params, rows: r.rows.length, ms: 0 }) : null}
      open="Run it in the engine room"
      step={ctx.step(r.call)}
      tool={tool}
      onReveal={ctx.onReveal}
    >
      <ul className="vbars">
        {r.rows.map((x, i) => (
          <li key={`${x.label}-${i}`} className="vbar-row is-plain" style={{ "--i": i } as CSSProperties}>
            <span className="vbar-label">{x.label}</span>
            <span className="vbar-track" aria-hidden="true"><i style={{ width: `${Math.max(2, (x.value / max) * 100)}%` }} /></span>
            <span className="vbar-value"><b>{Number.isInteger(x.value) ? x.value.toLocaleString("en") : x.value.toFixed(3)}</b></span>
          </li>
        ))}
      </ul>
    </Figure>
  );
}

function StatRowViz({ r, ctx }: { r: Extract<Resolved, { kind: "StatRow" }>; ctx: Ctx }) {
  const first = r.stats[0].call;
  return (
    <Figure kind="stats" title={r.title ?? "In figures"} step={ctx.step(first)} tool={ctx.tool(first)} onReveal={ctx.onReveal}>
      <dl className="vstats">
        {r.stats.map((s) => (
          <div key={s.label} className="vstat">
            <dt>{s.label}</dt>
            <dd>{Number.isInteger(s.value) ? s.value.toLocaleString("en") : s.value.toFixed(3)}</dd>
          </div>
        ))}
      </dl>
    </Figure>
  );
}

function CypherCardViz({ r, ctx }: { r: Extract<Resolved, { kind: "CypherCard" }>; ctx: Ctx }) {
  const where = r.query.name === "cypher" || r.query.name === "console" ? "Cypher written for this question" : `queries/${r.query.name}.cypher`;
  return (
    <Figure
      kind="cypher"
      title={r.title ?? "The query behind it"}
      meta={`${plural(r.query.rows, "row")} in ${Math.max(1, Math.round(r.query.ms))} ms, in Relate in this tab`}
      href={engineHref(r.query)}
      open="Run it in the engine room"
      step={ctx.step(r.call)}
      tool={r.tool}
      onReveal={ctx.onReveal}
    >
      <CodeBlock code={r.query.query.trim()} language={cypher} title={where} size="sm" width="100%" maxHeight={320} hasLanguageLabel={false} />
    </Figure>
  );
}

/** After the agent changed or read the shortlist: the shortlist as it now stands in this browser. */
function ShortlistViz({ step, tool, onReveal }: { step: string; tool: string; onReveal?: (s: string) => void }) {
  const items = useSyncExternalStore(localShortlist.subscribe, localShortlist.list, localShortlist.list);
  return (
    <Figure kind="short" title="Your shortlist" meta={`${plural(items.length, "species", "species")}, kept in this browser only`} href="/shortlist" open="Open the shortlist" step={step} tool={tool} onReveal={onReveal}
      tools={items.length > 0 ? <Button size="sm" variant="ghost" label="Save as CSV" onClick={() => download("stowaway-shortlist.csv", shortlistCsv(items))} /> : undefined}>
      <ul className="ask-short vlist">
        {items.map((it) => (
          <li key={`${it.species_id}-${it.place_id}`} className="vrow is-short">
            <span className="vwho">
              <span className="vname">{it.common ?? <i>{it.name}</i>}{it.common && <i className="vsci">{it.name}</i>}</span>
              <span className="vfrom">for {it.place}{it.note ? `: ${it.note}` : ""}</span>
            </span>
            <span className="vend"><Button size="sm" variant="ghost" label="Remove" tooltip={`Remove ${it.name} for ${it.place}`} onClick={() => localShortlist.remove(it.species_id, it.place_id)} /></span>
          </li>
        ))}
        {!items.length && <li className="vrow is-short"><span className="vfrom">Empty. Ask the agent to add a species, or press Add to shortlist beside one on any watch list.</span></li>}
      </ul>
    </Figure>
  );
}

/** While a tool that draws is still running, a placeholder of the same shape holds its place. */
function Pending({ tool }: { tool: string }) {
  const rows = tool === "what_if" ? 2 : tool === "route_evidence" ? 3 : tool === "how_it_could_get_here" ? 3 : 5;
  return (
    <div className={`viz viz-wait viz-${tool}`} aria-hidden="true">
      <div className="viz-head"><div className="viz-titles"><Skeleton height={16} width={220} /><Skeleton height={12} width={300} /></div></div>
      <div className="viz-body">{tool === "where_next" ? <Skeleton height={220} /> : Array.from({ length: rows }, (_, i) => <Skeleton key={i} height={tool === "what_if" ? 56 : 40} index={i} />)}</div>
    </div>
  );
}

export function Drawn({ r, ctx }: { r: Resolved; ctx: Ctx }) {
  switch (r.kind) {
    case "WatchList":
    case "RouteGraph": return <WatchListViz r={r} ctx={ctx} />;
    case "RouteBars": return <RouteBarsViz r={r} ctx={ctx} />;
    case "BarChart": return <BarChartViz r={r} ctx={ctx} />;
    case "SpeciesMap": return <NextMap r={r} ctx={ctx} />;
    case "RouteChains": return <RouteChains r={r} ctx={ctx} />;
    case "WhatIf": return <WhatIf r={r} ctx={ctx} />;
    case "StatRow": return <StatRowViz r={r} ctx={ctx} />;
    case "CypherCard": return <CypherCardViz r={r} ctx={ctx} />;
  }
}

/** A turn's components. `ui` is the answerer's message: absent while it works (the turn's own steps are drawn as they
 *  finish) and when it sent none; when it sent one, that message, checked; when the check fails, nothing is drawn and
 *  the answer stays as text, with a line saying why. When the message checks out but none of its bindings resolve
 *  (it points at a call or a field that isn't there), the turn's own steps are drawn instead, so an answer that says
 *  "drawn below" is never left without a drawing. */
export function AnswerVisuals({ items, ui, answered, onReveal }: { items: TraceItem[]; ui?: unknown; answered: boolean; onReveal?: (step: string) => void }) {
  const places = usePlaces();
  const steps = useMemo(() => items.flatMap((i) => (i.type === "step" ? [i.step] : [])), [items]);
  const { result, from } = useMemo(() => {
    const model = dataModelOf(steps);
    const own = () => {
      const m = surfaceFor(steps);
      return { result: m ? validate(m, model) : null, from: "steps" as const };
    };
    if (!(answered && ui !== undefined)) return own();
    const checked = validate(ui, model);
    return checked.ok && !checked.components.length ? own() : { result: checked, from: "message" as const };
  }, [steps, ui, answered]);
  const ctx = useMemo<Ctx>(() => {
    const byCall = new Map<string, Step>(steps.map((s) => [callIdOf(s), s]));
    const names = new Map((places ?? []).map((p) => [p.id, p.name]));
    return { step: (c) => byCall.get(c)?.id ?? c, tool: (c) => byCall.get(c)?.tool ?? "a tool", place: (id) => names.get(id) ?? `Place ${id}`, onReveal };
  }, [steps, places, onReveal]);
  const running = answered ? [] : steps.filter((s) => s.status === "running" && DRAWS.has(s.tool));
  const short = [...steps].reverse().find((s) => s.status === "done" && SHORT.has(s.tool));
  const drawn = result?.ok ? result.components : [];
  if (result && !result.ok && answered)
    return <p className="ask-viz-note" role="note">The agent asked for components that didn't check out ({result.error}), so its answer is shown as text only.</p>;
  if (!drawn.length && !running.length && !short) return null;
  return (
    <div className="ask-viz" aria-label="Drawn from the lookups" role="group" data-surface={from}>
      {drawn.map((r) => <Drawn key={`${r.kind}-${r.id}`} r={r} ctx={ctx} />)}
      {short && <ShortlistViz step={short.id} tool={short.tool} onReveal={onReveal} />}
      {running.map((s) => <Pending key={s.id} tool={s.tool} />)}
    </div>
  );
}
