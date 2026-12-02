import { project, useMap, type PlaceRow } from "../lib/data";

export interface Arc {
  from: number; // place id
  weight: number; // 0..1, line width
  label?: string;
}

/** World map with the target place in stamp red, dotted routes drawn in from source places, and optional marks. */
export interface Mark {
  id: number; // place id
  kind: "hit" | "miss" | "cand" | "src";
  label?: string;
}

export function RouteMap({ places, target, arcs, marks = [], height, label }: { places: PlaceRow[]; target: number | null; arcs: Arc[]; marks?: Mark[]; height?: number; label?: string }) {
  const map = useMap();
  const byId = new Map(places.map((p) => [p.id, p]));
  const t = target != null ? byId.get(target) : undefined;
  const [tx, ty] = t ? project(t.lat, t.lon) : [0, 0];
  const maxW = Math.max(...arcs.map((a) => a.weight), 1e-9);
  return (
    <svg className="map" viewBox="0 0 1000 500" style={height ? { height } : undefined} role="img" aria-label={label ?? (t ? `Map of routes into ${t.name}` : "World map")}>
      {map && <path className="land" d={map.land} />}
      {places.map((p) => {
        const [x, y] = project(p.lat, p.lon);
        return <circle key={p.id} className="dot" cx={x} cy={y} r={1.6} />;
      })}
      {t &&
        arcs.map((a, i) => {
          const s = byId.get(a.from);
          if (!s) return null;
          const [sx, sy] = project(s.lat, s.lon);
          const mx = (sx + tx) / 2;
          const my = Math.min(sy, ty) - Math.max(40, Math.abs(sx - tx) * 0.22);
          return (
            <g key={`${a.from}-${i}`}>
              <path className="arc draw" d={`M${sx} ${sy} Q${mx} ${my} ${tx} ${ty}`} style={{ strokeWidth: 1.2 + 3 * (a.weight / maxW), animationDelay: `${i * 40}ms` }} />
              <circle className="src" cx={sx} cy={sy} r={3.2}><title>{a.label ?? s.name}</title></circle>
            </g>
          );
        })}
      {marks.map((m) => {
        const p = byId.get(m.id);
        if (!p) return null;
        const [x, y] = project(p.lat, p.lon);
        return <circle key={`${m.kind}${m.id}`} className={m.kind} cx={x} cy={y} r={m.kind === "src" ? 2.6 : m.kind === "cand" ? 3.4 : 4.4}><title>{m.label ?? p.name}</title></circle>;
      })}
      {t && (
        <g>
          <circle className="tgt" cx={tx} cy={ty} r={7} opacity={0.25} />
          <circle className="tgt" cx={tx} cy={ty} r={4.5}><title>{t.name}</title></circle>
        </g>
      )}
    </svg>
  );
}
