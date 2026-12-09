// The Relate graph behind a watch list, drawn as the pattern the query matches:
//   (:Taxon)-[:RECORDED_IN {year}]->(:Region)-[:ROUTE {q}]->(:Region {id: $place})
// Left: the species at the top of the list. Middle: places they are already recorded in that have a route
// into the target. Right: the target. Every node and edge is a row Relate returned in this tab.
// Point at (or tab to) a species or a place to follow its paths; the score is shown with its sum.
import { useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { WatchRow } from "../engine/types";
import { GROUP_PAINT } from "./paints";

type Focus = { kind: "taxon" | "region"; id: number } | null;

export function GraphView({ rows, target, max = 7, regionsMax = 12 }: { rows: WatchRow[]; target: string; max?: number; regionsMax?: number }) {
  const [hover, setHover] = useState<Focus>(null);
  const [pinned, setPinned] = useState<Focus>(null);
  const focus = hover ?? pinned;

  const { taxa, regions, H } = useMemo(() => {
    const taxa = rows.filter((r) => !r.possiblyNative).slice(0, max);
    const agg = new Map<number, { id: number; name: string; q: number; taxa: Map<number, number> }>();
    for (const t of taxa)
      for (const v of t.via) {
        const r = agg.get(v.placeId) ?? { id: v.placeId, name: v.place, q: v.q, taxa: new Map() };
        r.taxa.set(t.id, v.since);
        agg.set(v.placeId, r);
      }
    const regions = [...agg.values()].sort((a, b) => b.q - a.q || b.taxa.size - a.taxa.size).slice(0, regionsMax);
    const H = Math.max(380, Math.max(taxa.length * 62, regions.length * 36) + 60);
    return { taxa, regions, H };
  }, [rows, max, regionsMax]);

  if (!taxa.length) return null;
  const X = { taxon: 300, region: 640, target: 930 };
  const ty = (i: number) => 54 + ((H - 74) * (i + 0.5)) / taxa.length;
  const ry = (i: number) => 54 + ((H - 74) * (i + 0.5)) / regions.length;
  const tgtY = 54 + (H - 74) / 2;
  const qMax = Math.max(...regions.map((r) => r.q), 1e-9);
  const regionIdx = new Map(regions.map((r, i) => [r.id, i]));

  const onTaxon = (id: number) => focus?.kind === "taxon" && focus.id === id;
  const onRegion = (id: number) => focus?.kind === "region" && focus.id === id;
  const recLit = (tid: number, rid: number) => !focus || onTaxon(tid) || onRegion(rid);
  const routeLit = (rid: number) => !focus || onRegion(rid) || (focus.kind === "taxon" && regions[regionIdx.get(rid)!]?.taxa.has(focus.id));
  const taxonLit = (tid: number) => !focus || onTaxon(tid) || (focus.kind === "region" && regions[regionIdx.get(focus.id)!]?.taxa.has(tid));
  const regionLit = (rid: number) => !focus || onRegion(rid) || (focus.kind === "taxon" && regions[regionIdx.get(rid)!]?.taxa.has(focus.id));

  const curve = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = (x2 - x1) * 0.5;
    return `M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
  };
  const act = (f: Focus) => ({
    onMouseEnter: () => setHover(f),
    onMouseLeave: () => setHover(null),
    onFocus: () => setHover(f),
    onBlur: () => setHover(null),
    onClick: () => setPinned((p) => (p && f && p.kind === f.kind && p.id === f.id ? null : f)),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setPinned((p) => (p && f && p.kind === f.kind && p.id === f.id ? null : f));
      }
    },
  });
  const focusedTaxon = focus?.kind === "taxon" ? taxa.find((t) => t.id === focus.id) : null;

  return (
    <figure className="gv" data-focus={focus ? "on" : "off"}>
      <div className="gv-pattern" aria-hidden="true">
        <span className="n">(:Taxon)</span><span className="e">-[:RECORDED_IN]-&gt;</span><span className="n">(:Region)</span><span className="e">-[:ROUTE]-&gt;</span><span className="n t">(:Region {"{"}{target}{"}"})</span>
      </div>
      <div className="scroll-x" tabIndex={0}>
        <svg viewBox={`0 0 1000 ${H}`} role="group" aria-label={`The graph behind this list: ${taxa.length} species, ${regions.length} places with routes into ${target}`}>
          {/* RECORDED_IN: species to the places they are already in */}
          {taxa.map((t, i) =>
            [...t.via].filter((v) => regionIdx.has(v.placeId)).map((v, k) => {
              const j = regionIdx.get(v.placeId)!;
              const lit = recLit(t.id, v.placeId);
              const y1 = ty(i), y2 = ry(j);
              return (
                <g key={`${t.id}-${v.placeId}`} className={`gv-rec${lit ? " lit" : ""}`}>
                  <path d={curve(X.taxon + 9, y1, X.region - 8, y2)} pathLength={1} style={{ "--d": `${(i * 6 + k) * 18}ms`, "--paint": `var(--sw-paint-${GROUP_PAINT[t.group] ?? "grey"})` } as CSSProperties} />
                  {focus && lit && (onTaxon(t.id) || onRegion(v.placeId)) && (
                    <text x={(X.taxon + X.region) / 2} y={(y1 + y2) / 2 - 5} className="gv-elabel">{v.since}</text>
                  )}
                </g>
              );
            }),
          )}
          {/* ROUTE: places to the target, thicker for a stronger route */}
          {regions.map((r, j) => (
            <g key={`r${r.id}`} className={`gv-route${routeLit(r.id) ? " lit" : ""}`}>
              <path d={curve(X.region + 8, ry(j), X.target - 14, tgtY)} pathLength={1} style={{ strokeWidth: 1 + 6 * (r.q / qMax), "--d": `${400 + j * 30}ms` } as CSSProperties} />
              {focus && routeLit(r.id) && <text x={X.region + 40} y={ry(j) - 6} className="gv-elabel">q {r.q.toFixed(3)}</text>}
            </g>
          ))}
          {/* nodes */}
          {taxa.map((t, i) => (
            <g key={`t${t.id}`} className={`gv-node gv-taxon${taxonLit(t.id) ? " lit" : ""}`} transform={`translate(${X.taxon} ${ty(i)})`}
              tabIndex={0} role="button" aria-pressed={!!(pinned && pinned.kind === "taxon" && pinned.id === t.id)}
              aria-label={`${t.common ?? t.name} #${i + 1}, score ${t.score.toFixed(3)}: recorded in ${t.via.length} places with a route into ${target}`} {...act({ kind: "taxon", id: t.id })}>
              <circle r={9} style={{ fill: `var(--sw-paint-${GROUP_PAINT[t.group] ?? "grey"})` }} />
              <text x={-20} y={-2} textAnchor="end" className={t.common ? "gv-name" : "gv-name sci"}>{t.common ?? t.name}</text>
              <text x={-20} y={15} textAnchor="end" className="gv-sub">#{i + 1}, score {t.score.toFixed(3)}</text>
            </g>
          ))}
          {regions.map((r, j) => (
            <g key={`n${r.id}`} className={`gv-node gv-region${regionLit(r.id) ? " lit" : ""}`} transform={`translate(${X.region} ${ry(j)})`}
              tabIndex={0} role="button" aria-pressed={!!(pinned && pinned.kind === "region" && pinned.id === r.id)}
              aria-label={`${r.name}: route into ${target} of strength ${r.q.toFixed(3)}; ${r.taxa.size} of these species are recorded here`} {...act({ kind: "region", id: r.id })}>
              <rect x={-8} y={-6} width={16} height={12} rx={1.5} />
              <text x={14} y={4} className="gv-place">{r.name}</text>
            </g>
          ))}
          <g className="gv-node gv-target lit" transform={`translate(${X.target} ${tgtY})`}>
            <circle r={14} />
            <text y={36} textAnchor="middle" className="gv-tname">{target}</text>
          </g>
        </svg>
      </div>
      <p className="gv-hint" aria-hidden="true">Swipe sideways to see the places and the target</p>
      <figcaption className="gv-cap">
        {focusedTaxon ? (
          <>
            {focusedTaxon.common ? <b>{focusedTaxon.common}</b> : <b className="sci">{focusedTaxon.name}</b>} scores {focusedTaxon.score.toFixed(3)} = 1 − the product of (1 − q) over the {focusedTaxon.via.length} routes it already sits on, with older records counting less.
          </>
        ) : (
          <>Point at a species or a place to follow its paths; click to keep it lit. Line thickness is the route's strength, <i>q</i>, learned by Relate from the ten years before.</>
        )}
      </figcaption>
    </figure>
  );
}
