// The map: real country shapes (Natural Earth through world-atlas, public/graph/countries.json) on an Equal
// Earth projection. The chosen place is filled in the accent; the places species ride in from are shaded by
// the strength of their route, with an arc into the chosen place. Places too small for a shape (islands, and
// parts of countries the graph keeps apart, like Hawaii or the Canary Islands) are dots. Zoom with the wheel or
// the buttons, drag to pan, click a place to pick it. Everything is drawn here: no map service is called.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { geoEqualEarth, geoGraticule10, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { Topology } from "topojson-specification";
import { useJson, type PlaceRow } from "../lib/data";
import { mapPoint } from "../lib/mapPoint";

export interface MapRoute { from: number; q: number; label?: string }
export interface MapMark { id: number; kind: "here" | "hit" | "miss" | "cand"; label?: string }

const W = 960, H = 480;
type Shape = Feature<Geometry, { name: string; iso2: string | null }>;
interface View { k: number; x: number; y: number }
const FIT: View = { k: 1, x: 0, y: 0 };
const clampK = (k: number) => Math.max(1, Math.min(12, k));

/** Which place owns a country's shape: the one with the country's name, else the one with most records. */
function owners(places: PlaceRow[], shapes: Shape[]) {
  const byIso = new Map<string, PlaceRow[]>();
  for (const p of places) if (p.iso2) byIso.set(p.iso2, [...(byIso.get(p.iso2) ?? []), p]);
  const own = new Map<Shape, PlaceRow>();
  for (const s of shapes) {
    const cands = s.properties.iso2 ? byIso.get(s.properties.iso2) : undefined;
    if (!cands?.length) continue;
    own.set(s, cands.find((p) => p.name === s.properties.name) ?? [...cands].sort((a, b) => b.records - a.records)[0]);
  }
  return own;
}

/** Route strength in five classes, named in words (a newcomer reads words, not a colour ramp). */
export const ROUTE_CLASSES = ["Very weak", "Weak", "Medium", "Strong", "Very strong"] as const;
const CLASS_OP = [0.2, 0.36, 0.52, 0.7, 0.9];
/** a place below this share of the largest is barely tinted: a long tail of tiny shares must not light up the map */
const TAIL_OP = 0.07;
/** class floors as a share of the largest value: very weak, weak, medium, strong, very strong */
const FLOORS = [0.04, 0.12, 0.25, 0.45, 0.7];

/** Each source's class, by its share of the largest one, so a country is only as dark as what it adds; -1 is the
 *  tail (under 4% of the largest), drawn barely tinted. (Fifths by rank made every source at least "very weak",
 *  so dozens of places adding almost nothing, Russia among them, lit up as if they mattered.) */
export function routeClasses(strength: Map<number, number>): Map<number, number> {
  const max = Math.max(0, ...strength.values());
  return new Map([...strength].map(([id, v]) => {
    const share = max > 0 ? v / max : 0;
    let c = -1;
    for (let i = 0; i < FLOORS.length; i++) if (share >= FLOORS[i]) c = i;
    return [id, c];
  }));
}

export function CountryMap({ places, target, routes = [], marks = [], onPick, label, height, wheel = "modifier", arcs: arcCount = 30, zoom }: {
  places: PlaceRow[] | null; target: number | null; routes?: MapRoute[]; marks?: MapMark[];
  onPick?: (id: number) => void; label: string; height?: number | string;
  /** open zoomed in this far on the chosen place (a small map in an answer); without it, the whole world */
  zoom?: number;
  /** how many of the strongest routes get a line drawn in (the shading shows them all) */
  arcs?: number;
  /** "always": the wheel zooms (a full-page map); "modifier": only with Ctrl or a pinch, so the page still scrolls */
  wheel?: "always" | "modifier";
}) {
  const topo = useJson<Topology>("countries.json");
  const [view, setView] = useState<View>(FIT);
  const [hover, setHover] = useState<{ x: number; y: number; text: string; sub?: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; v: View; moved: boolean } | null>(null);

  const projection = useMemo(() => geoEqualEarth().fitExtent([[8, 8], [W - 8, H - 8]], { type: "Sphere" }), []);
  const path = useMemo(() => geoPath(projection), [projection]);
  const shapes = useMemo(() => (topo ? (feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string; iso2: string | null }>).features : []), [topo]);
  const own = useMemo(() => (places && shapes.length ? owners(places, shapes) : new Map<Shape, PlaceRow>()), [places, shapes]);
  const owned = useMemo(() => new Set([...own.values()].map((p) => p.id)), [own]);
  const byId = useMemo(() => new Map((places ?? []).map((p) => [p.id, p])), [places]);
  const strength = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of routes) m.set(r.from, Math.max(m.get(r.from) ?? 0, r.q));
    return m;
  }, [routes]);
  const labelOf = useMemo(() => new Map(routes.filter((r) => r.label).map((r) => [r.from, r.label!])), [routes]);
  const maxQ = Math.max(1e-9, ...strength.values());
  const classOf = useMemo(() => routeClasses(strength), [strength]);
  const markBy = useMemo(() => new Map(marks.map((m) => [m.id, m])), [marks]);
  const t = target != null ? byId.get(target) : undefined;
  const at = (p: PlaceRow) => projection(mapPoint(p)) ?? [0, 0];
  const [tx, ty] = t ? at(t) : [0, 0];

  // a new target: go back to the whole world (or to the zoom asked for, on the target), then the visitor can zoom in
  useEffect(() => {
    if (!zoom || !t) return setView(FIT);
    const [x, y] = projection(mapPoint(t)) ?? [W / 2, H / 2];
    const k = clampK(zoom);
    setView({ k, x: Math.min(0, Math.max(W - W * k, W / 2 - x * k)), y: Math.min(0, Math.max(H - H * k, H / 2 - y * k)) });
  }, [target, t, zoom, projection]);

  const roleOf = (p: PlaceRow | undefined) => {
    if (!p) return { cls: "none", op: 0 };
    if (p.id === target) return { cls: "target", op: 1 };
    const m = markBy.get(p.id);
    if (m) return { cls: m.kind, op: 1 };
    const q = strength.get(p.id);
    if (q != null) { const c = classOf.get(p.id) ?? -1; return { cls: "src", op: c < 0 ? TAIL_OP : CLASS_OP[c] }; }
    return { cls: "plain", op: 0 };
  };
  const tip = (p: PlaceRow) => {
    const q = strength.get(p.id);
    const m = markBy.get(p.id);
    return { text: p.name, sub: p.id === target ? "the chosen place" : m?.label ?? (q != null ? labelOf.get(p.id) ?? ((classOf.get(p.id) ?? -1) < 0 ? "Adds very little" : `${ROUTE_CLASSES[classOf.get(p.id)!]} route in`) : `${p.records.toLocaleString()} first records`) };
  };

  const toLocal = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, px: e.clientX - r.left, py: e.clientY - r.top };
  };
  const zoomAt = (cx: number, cy: number, f: number) =>
    setView((v) => {
      const k = clampK(v.k * f);
      return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
    });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (wheel === "modifier" && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const { x, y } = toLocal(e);
      zoomAt(x, y, e.deltaY < 0 ? 1.2 : 1 / 1.2);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, v: view, moved: false };
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const r = box.current!.getBoundingClientRect();
    const dx = ((e.clientX - d.x) / r.width) * W, dy = ((e.clientY - d.y) / r.height) * H;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (d.moved && d.v.k > 1) setView({ ...d.v, x: d.v.x + dx, y: d.v.y + dy });
  };
  const onUp = () => setTimeout(() => (drag.current = null), 0);
  const pick = (p: PlaceRow | undefined) => {
    if (!p || drag.current?.moved || !onPick) return;
    onPick(p.id);
  };
  const zoomTo = () => {
    if (!t) return;
    const k = 4;
    setView({ k, x: W / 2 - tx * k, y: H / 2 - ty * k });
  };

  // arcs: the strongest routes (ten by default on the map page), from the source's point to the target's
  const arcs = t
    ? [...strength].sort((a, b) => b[1] - a[1]).slice(0, arcCount).flatMap(([id, q]) => {
        const s = byId.get(id);
        if (!s || id === target) return [];
        const [sx, sy] = at(s);
        const mx = (sx + tx) / 2, my = (sy + ty) / 2 - Math.max(18, Math.hypot(tx - sx, ty - sy) * 0.22);
        return [{ id, q, d: `M${sx} ${sy}Q${mx} ${my} ${tx} ${ty}` }];
      })
    : [];
  const r0 = 2.6 / view.k;

  return (
    <div className="cmap" style={height ? { height } : undefined}>
      <div
        ref={box}
        className="cmap-stage"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={() => { setHover(null); onUp(); }}
        data-zoomed={view.k > 1}
      >
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={onPick ? `${label} To pick a place with the keyboard, use the list beside the map.` : label} preserveAspectRatio="xMidYMid meet">
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            <path className="cmap-sphere" d={path({ type: "Sphere" }) ?? ""} />
            <path className="cmap-grat" d={path(geoGraticule10()) ?? ""} style={{ strokeWidth: 0.5 / view.k }} />
            {!topo && <text x={W / 2} y={H / 2} textAnchor="middle" className="cmap-wait">Drawing the map</text>}
            {shapes.map((s, i) => {
              const p = own.get(s);
              const role = roleOf(p);
              return (
                <path
                  key={i}
                  d={path(s) ?? ""}
                  className={`cmap-land ${role.cls}${p && onPick ? " pickable" : ""}`}
                  style={{ ["--op" as string]: role.op, strokeWidth: 0.6 / view.k }}
                  onPointerEnter={(e) => p && setHover({ ...tip(p), ...((({ px, py }) => ({ x: px, y: py }))(toLocal(e))) })}
                  onPointerMove={(e) => p && setHover({ ...tip(p), ...((({ px, py }) => ({ x: px, y: py }))(toLocal(e))) })}
                  onPointerLeave={() => setHover(null)}
                  onClick={() => pick(p)}
                />
              );
            })}
            {arcs.map((a, i) => (
              <path key={a.id} className="cmap-arc" d={a.d} style={{ strokeWidth: (0.7 + 2.2 * (a.q / maxQ)) / view.k, animationDelay: `${i * 25}ms` }} />
            ))}
            {(places ?? []).filter((p) => !owned.has(p.id)).map((p) => {
              const [x, y] = at(p);
              const role = roleOf(p);
              return (
                <circle
                  key={p.id}
                  cx={x}
                  cy={y}
                  r={role.cls === "plain" ? r0 * 0.75 : role.cls === "target" ? r0 * 1.8 : r0 * 1.3}
                  className={`cmap-dot ${role.cls}${onPick ? " pickable" : ""}`}
                  style={{ ["--op" as string]: role.op, strokeWidth: 0.8 / view.k }}
                  onPointerEnter={(e) => setHover({ ...tip(p), ...((({ px, py }) => ({ x: px, y: py }))(toLocal(e))) })}
                  onPointerLeave={() => setHover(null)}
                  onClick={() => pick(p)}
                />
              );
            })}
            {t && (
              <g className="cmap-target" transform={`translate(${tx} ${ty})`}>
                <circle r={9 / view.k} className="halo" />
                <circle r={3.6 / view.k} className="pin" style={{ strokeWidth: 1.4 / view.k }} />
              </g>
            )}
          </g>
        </svg>
        {hover && (
          <div className="cmap-tip" style={{ left: hover.x, top: hover.y }} role="presentation">
            <b>{hover.text}</b>
            {hover.sub && <span>{hover.sub}</span>}
          </div>
        )}
      </div>
      <div className="cmap-tools">
        <button type="button" onClick={() => zoomAt(W / 2, H / 2, 1.5)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoomAt(W / 2, H / 2, 1 / 1.5)} aria-label="Zoom out">−</button>
        {t && <button type="button" className="wide" onClick={zoomTo}>Zoom to {t.name}</button>}
        {view.k > 1 && <button type="button" className="wide" onClick={() => setView(FIT)}>Whole world</button>}
      </div>
      <div className="cmap-legend" aria-hidden="true">
        {t && <span><i className="sw target" />{t.name}</span>}
        {routes.length > 0 && (
          <span className="ramp">
            <span>Route in</span>
            {ROUTE_CLASSES.map((c, i) => <i key={c} className="sw step" style={{ ["--op" as string]: CLASS_OP[i] }} title={c} />)}
            <span className="ramp-ends">{ROUTE_CLASSES[0].toLowerCase()} to {ROUTE_CLASSES[4].toLowerCase()}</span>
          </span>
        )}
        {marks.some((m) => m.kind === "here") && <span><i className="sw here" />Recorded there</span>}
        {marks.some((m) => m.kind === "cand") && <span><i className="sw cand" />On the list</span>}
        {marks.some((m) => m.kind === "hit") && <span><i className="sw hit" />Arrived</span>}
        {marks.some((m) => m.kind === "miss") && <span><i className="sw miss" />Not recorded</span>}
      </div>
    </div>
  );
}
