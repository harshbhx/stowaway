// One answer's trail, drawn as the pattern Relate matched to read it back:
//   (:Answer)-[:BASED_ON]->(:ToolCall)-[:TOUCHED]->(:Region | :Taxon)
// Left: the answer. Middle: the lookups it was written from, in order. Right: the places and species they
// touched. Every node and edge is a row of queries/trail/answer_graph.cypher. Point at (or tab to) a lookup
// to see what it touched, or at a place or species to see which lookups reached it.
import { useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { TrailCallRow } from "../engine/trail";
import { plural } from "../lib/names";

type Focus = { kind: "call"; seq: number } | { kind: "entity"; key: string } | null;
type Entity = { key: string; kind: "place" | "species"; id: number; label: string; sci: boolean; calls: Set<number> };

const MAX_ENTITIES = 14;

export function TrailGraph({ rows, question }: { rows: TrailCallRow[]; question: string }) {
  const [hover, setHover] = useState<Focus>(null);
  const [pinned, setPinned] = useState<Focus>(null);
  const focus = hover ?? pinned;

  const { entities, more, H } = useMemo(() => {
    const all = new Map<string, Entity>();
    for (const c of rows)
      for (const t of c.touched) {
        const key = `${t.kind}:${t.id}`;
        const e = all.get(key) ?? { key, kind: t.kind, id: t.id, label: t.kind === "species" ? (t.common ?? t.name) : t.name, sci: t.kind === "species" && !t.common, calls: new Set<number>() };
        e.calls.add(c.seq);
        all.set(key, e);
      }
    // the places and species most lookups reached, with room kept for both kinds: places above, species below
    const byReach = (a: Entity, b: Entity) => b.calls.size - a.calls.size || a.label.localeCompare(b.label);
    const places = [...all.values()].filter((e) => e.kind === "place").sort(byReach);
    const species = [...all.values()].filter((e) => e.kind === "species").sort(byReach);
    const half = MAX_ENTITIES / 2;
    const nSpecies = Math.min(species.length, Math.max(half, MAX_ENTITIES - places.length));
    const nPlaces = Math.min(places.length, MAX_ENTITIES - nSpecies);
    const entities = [...places.slice(0, nPlaces), ...species.slice(0, nSpecies)];
    const H = Math.max(260, Math.max(rows.length * 70, entities.length * 32) + 70);
    return { entities, more: all.size - entities.length, H };
  }, [rows]);

  if (!rows.length) return null;
  const X = { answer: 70, call: 400, entity: 720 };
  const cy = (i: number) => 50 + ((H - 70) * (i + 0.5)) / rows.length;
  const ey = (i: number) => 50 + ((H - 70) * (i + 0.5)) / Math.max(entities.length, 1);
  const ay = 50 + (H - 70) / 2;
  const entityIdx = new Map(entities.map((e, i) => [e.key, i]));

  const callLit = (seq: number) => !focus || (focus.kind === "call" && focus.seq === seq) || (focus.kind === "entity" && !!entities[entityIdx.get(focus.key)!]?.calls.has(seq));
  const entityLit = (e: Entity) => !focus || (focus.kind === "entity" && focus.key === e.key) || (focus.kind === "call" && e.calls.has(focus.seq));
  const edgeLit = (seq: number, key: string) => !focus || (focus.kind === "call" && focus.seq === seq) || (focus.kind === "entity" && focus.key === key);

  const curve = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = (x2 - x1) * 0.5;
    return `M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
  };
  const same = (a: Focus, b: Focus) => !!a && !!b && a.kind === b.kind && (a.kind === "call" ? a.seq === (b as { seq: number }).seq : a.key === (b as { key: string }).key);
  const act = (f: Focus) => ({
    onMouseEnter: () => setHover(f),
    onMouseLeave: () => setHover(null),
    onFocus: () => setHover(f),
    onBlur: () => setHover(null),
    onClick: () => setPinned((p) => (same(p, f) ? null : f)),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setPinned((p) => (same(p, f) ? null : f));
      }
    },
  });
  const focusedCall = focus?.kind === "call" ? rows.find((c) => c.seq === focus.seq) : null;
  const focusedEntity = focus?.kind === "entity" ? entities.find((e) => e.key === focus.key) : null;
  const counts = (c: TrailCallRow) => {
    const p = c.touched.filter((t) => t.kind === "place").length;
    const s = c.touched.length - p;
    return [p && plural(p, "place"), s && plural(s, "species", "species")].filter(Boolean).join(" and ") || "nothing";
  };

  return (
    <figure className="gv tg" data-focus={focus ? "on" : "off"}>
      <div className="gv-pattern" aria-hidden="true">
        <span className="n t">(:Answer)</span><span className="e">-[:BASED_ON]-&gt;</span><span className="n">(:ToolCall)</span><span className="e">-[:TOUCHED]-&gt;</span><span className="n">(:Region | :Taxon)</span>
      </div>
      <div className="scroll-x" tabIndex={0}>
        <svg viewBox={`0 0 1000 ${H}`} role="group" aria-label={`The trail of the answer to "${question}": ${plural(rows.length, "lookup")}, which touched ${plural(entities.length + more, "place or species", "places and species")}`}>
          {rows.map((c, i) => (
            <g key={`b${c.seq}`} className={`gv-route tg-based${callLit(c.seq) ? " lit" : ""}`}>
              <path d={curve(X.answer + 16, ay, X.call - 12, cy(i))} pathLength={1} style={{ "--d": `${i * 90}ms` } as CSSProperties} />
            </g>
          ))}
          {rows.map((c, i) =>
            c.touched.map((t) => {
              const key = `${t.kind}:${t.id}`;
              const j = entityIdx.get(key);
              if (j === undefined) return null;
              return (
                <g key={`t${c.seq}-${key}`} className={`gv-rec tg-touch${edgeLit(c.seq, key) ? " lit" : ""}`}>
                  <path d={curve(X.call + 12, cy(i), X.entity - 10, ey(j))} pathLength={1} style={{ "--d": `${300 + i * 90 + j * 12}ms`, "--paint": t.kind === "place" ? "var(--t3)" : "var(--sw-paint-orange)" } as CSSProperties} />
                </g>
              );
            }),
          )}
          <g className="gv-node gv-target tg-answer lit" transform={`translate(${X.answer} ${ay})`}>
            <circle r={14} />
            <text y={36} textAnchor="middle" className="gv-tname">Answer</text>
          </g>
          {rows.map((c, i) => (
            <g key={`c${c.seq}`} className={`gv-node tg-call${c.status === "rolled_back" ? " refused" : ""}${callLit(c.seq) ? " lit" : ""}`} transform={`translate(${X.call} ${cy(i)})`}
              tabIndex={0} role="button" aria-pressed={!!(pinned?.kind === "call" && pinned.seq === c.seq)}
              aria-label={`Lookup ${i + 1}, ${c.title} (${c.name}): ${c.status === "rolled_back" ? "refused" : `${plural(c.rows, "row")}, touched ${counts(c)}`}`} {...act({ kind: "call", seq: c.seq })}>
              <rect x={-11} y={-11} width={22} height={22} rx={6} />
              <text x={0} y={4} textAnchor="middle" className="tg-seq">{i + 1}</text>
              <text x={-22} y={-3} textAnchor="end" className="gv-name tg-title">{c.title}</text>
              <text x={-22} y={14} textAnchor="end" className="gv-sub">{c.name}, {c.status === "rolled_back" ? "refused" : plural(c.rows, "row")}</text>
            </g>
          ))}
          {entities.map((e, j) => (
            <g key={e.key} className={`gv-node ${e.kind === "place" ? "gv-region" : "gv-taxon"}${entityLit(e) ? " lit" : ""}`} transform={`translate(${X.entity} ${ey(j)})`}
              tabIndex={0} role="button" aria-pressed={!!(pinned?.kind === "entity" && pinned.key === e.key)}
              aria-label={`${e.label}, a ${e.kind}: touched by ${plural(e.calls.size, "lookup")}`} {...act({ kind: "entity", key: e.key })}>
              {e.kind === "place" ? <rect x={-8} y={-6} width={16} height={12} rx={1.5} /> : <circle r={7} style={{ fill: "var(--sw-paint-orange)" }} />}
              <text x={16} y={4} className={e.sci ? "gv-place sci" : "gv-place"}>{e.label}</text>
            </g>
          ))}
          {more > 0 && <text x={X.entity + 16} y={H - 8} className="gv-sub">and {more} more</text>}
        </svg>
      </div>
      <figcaption className="gv-cap">
        {focusedCall ? (
          <><b>{focusedCall.title}</b> ran <code>{focusedCall.name}</code>{focusedCall.status === "rolled_back" ? ", which was refused, so it touched nothing." : `: ${plural(focusedCall.queries, "Relate query", "Relate queries")}, ${plural(focusedCall.rows, "row")} in ${focusedCall.ms.toFixed(0)} ms. It touched ${counts(focusedCall)}.`}</>
        ) : focusedEntity ? (
          <><b className={focusedEntity.sci ? "sci" : undefined}>{focusedEntity.label}</b> was reached by {plural(focusedEntity.calls.size, "lookup")} behind this answer.</>
        ) : (
          <>Point at a lookup to see the places and species it touched, or at one of those to see which lookups reached it. Each line is an edge Relate keeps in the graph in this tab.</>
        )}
      </figcaption>
    </figure>
  );
}
