// Graph patterns for the docs, drawn the way a property graph is drawn: labels in circles, relationships as arrows
// with their type and properties on them. Static SVG in the site's colours, so it needs no script and never shifts.
//   <GraphFigure width={760} height={300} label="…" nodes={[{ id, x, y, label, sub, tone }]}
//                edges={[{ from, to, type, props, tone, bend }]} caption="…" />
// x and y are a node's centre. A positive bend bows an arrow to its left (seen from where it starts).
import type { ReactNode } from 'react';

export type NodeTone = 'core' | 'plain' | 'ghost' | 'out';
export type EdgeTone = 'path' | 'plain' | 'faint';
export interface GNode { id: string; x: number; y: number; label: string; sub?: string; sub2?: string; tone?: NodeTone; r?: number; subAt?: 'below' | 'above' | 'right' | 'left' }
export interface GEdge { from: string; to: string; type: string; props?: string; note?: string; tone?: EdgeTone; bend?: number; dashed?: boolean; side?: 1 | -1 }

const R = 40;

function geometry(a: GNode, b: GNode, bend = 0) {
  const ra = a.r ?? R, rb = b.r ?? R;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len; // the left normal
  const cx = mx + nx * bend * 2, cy = my + ny * bend * 2; // control point (the curve's apex sits at half of it)
  const ux1 = cx - a.x, uy1 = cy - a.y, l1 = Math.hypot(ux1, uy1) || 1;
  const ux2 = b.x - cx, uy2 = b.y - cy, l2 = Math.hypot(ux2, uy2) || 1;
  const x1 = a.x + (ux1 / l1) * (ra + 2), y1 = a.y + (uy1 / l1) * (ra + 2);
  const x2 = b.x - (ux2 / l2) * (rb + 7), y2 = b.y - (uy2 / l2) * (rb + 7);
  const apex = { x: 0.25 * x1 + 0.5 * cx + 0.25 * x2, y: 0.25 * y1 + 0.5 * cy + 0.25 * y2 };
  return { d: bend ? `M${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}` : `M${x1} ${y1} L ${x2} ${y2}`, apex, nx, ny, horizontal: Math.abs(dx) >= Math.abs(dy) };
}

export function GraphFigure({ nodes, edges, width, height, label, caption, minWidth = 560, className, children }: {
  nodes: GNode[]; edges: GEdge[]; width: number; height: number; label: string; caption?: ReactNode; minWidth?: number; className?: string; children?: ReactNode;
}) {
  const by = new Map(nodes.map((n) => [n.id, n]));
  const id = `gf-${label.length}-${nodes.length}-${edges.length}`;
  return (
    <figure className={`sw-graph not-prose ${className ?? ''}`}>
      <div className="sw-graph-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} style={{ minWidth }}>
          <defs>
            {(['path', 'plain', 'faint'] as const).map((t) => (
              <marker key={t} id={`${id}-${t}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
                <path d="M0 0 10 5 0 10z" className={`gf-head ${t}`} />
              </marker>
            ))}
          </defs>
          {children}
          {edges.map((e, i) => {
            const a = by.get(e.from), b = by.get(e.to);
            if (!a || !b) return null;
            const tone = e.tone ?? 'plain';
            const g = geometry(a, b, e.bend);
            // labels sit beside the arrow: above a horizontal one, to the right of a vertical one
            const side = e.side ?? 1;
            const off = g.horizontal ? -12 * side : 14 * side;
            const lx = g.apex.x + (g.horizontal ? 0 : off), ly = g.apex.y + (g.horizontal ? off : 0);
            const anchor = g.horizontal ? 'middle' : side > 0 ? 'start' : 'end';
            const lines = [e.type, e.props, e.note].filter(Boolean) as string[];
            const step = 15;
            const y0 = g.horizontal ? (side > 0 ? ly - (lines.length - 1) * step : ly + 10) : ly - ((lines.length - 1) * step) / 2 + 4;
            return (
              <g key={i} className={`gf-edge ${tone}${e.dashed ? ' dashed' : ''}`}>
                <path d={g.d} markerEnd={`url(#${id}-${tone})`} />
                <text x={lx} y={y0} textAnchor={anchor}>
                  {lines.map((l, j) => (
                    <tspan key={j} x={lx} dy={j ? step : 0} className={j === 0 ? 'gf-type' : j === 1 && e.props ? 'gf-props' : 'gf-note'}>{l}</tspan>
                  ))}
                </text>
              </g>
            );
          })}
          {nodes.map((n) => {
            const r = n.r ?? R;
            const at = n.subAt ?? 'below';
            const sx = at === 'right' ? n.x + r + 10 : at === 'left' ? n.x - r - 10 : n.x;
            const sy = at === 'below' ? n.y + r + 20 : at === 'above' ? n.y - r - (n.sub2 ? 26 : 10) : n.y - (n.sub2 ? 4 : -4);
            const anchor = at === 'right' ? 'start' : at === 'left' ? 'end' : 'middle';
            return (
              <g key={n.id} className={`gf-node ${n.tone ?? 'plain'}`}>
                <circle cx={n.x} cy={n.y} r={r} />
                <text x={n.x} y={n.y + 5} textAnchor="middle" className="gf-label">{n.label}</text>
                {n.sub && <text x={sx} y={sy} textAnchor={anchor} className="gf-sub">{n.sub}</text>}
                {n.sub2 && <text x={sx} y={sy + 16} textAnchor={anchor} className="gf-sub2">{n.sub2}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
