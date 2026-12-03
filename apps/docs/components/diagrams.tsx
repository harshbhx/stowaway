// Diagrams for the docs, drawn as SVG from a list of boxes and arrows, in the site's colours.
//   <Diagram width={1000} height={300} label="…" nodes={[{ id, x, y, title, sub, tone }]} edges={[[from, to, label?]]} />
// An arrow leaves a box from the side facing its target and enters the target the same way.
type Tone = 'plain' | 'core' | 'out' | 'data';
export interface DNode { id: string; x: number; y: number; title: string; sub?: string; tone?: Tone; w?: number }
export type DEdge = [string, string, string?];

const W = 196, H = 62;

function anchor(a: DNode, b: DNode): [[number, number], [number, number], 'h' | 'v'] {
  const aw = a.w ?? W, bw = b.w ?? W;
  const ac = [a.x + aw / 2, a.y + H / 2], bc = [b.x + bw / 2, b.y + H / 2];
  const dx = bc[0] - ac[0], dy = bc[1] - ac[1];
  if (Math.abs(dx) > Math.abs(dy) * 1.2) {
    return dx > 0 ? [[a.x + aw, ac[1]], [b.x - 6, bc[1]], 'h'] : [[a.x, ac[1]], [b.x + bw + 6, bc[1]], 'h'];
  }
  return dy > 0 ? [[ac[0], a.y + H], [bc[0], b.y - 6], 'v'] : [[ac[0], a.y], [bc[0], b.y + H + 6], 'v'];
}

export function Diagram({ nodes, edges, width = 1000, height = 320, label, caption }: { nodes: DNode[]; edges: DEdge[]; width?: number; height?: number; label: string; caption?: string }) {
  const by = new Map(nodes.map((n) => [n.id, n]));
  const id = `dg-${label.length}-${nodes.length}`;
  return (
    <figure className="sw-diagram not-prose">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        <defs>
          <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 10 5 0 10z" className="dg-head" />
          </marker>
        </defs>
        {edges.map(([f, t, l], i) => {
          const a = by.get(f), b = by.get(t);
          if (!a || !b) return null;
          const [[x1, y1], [x2, y2], dir] = anchor(a, b);
          const d = dir === 'h'
            ? `M${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`
            : `M${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`;
          return (
            <g key={i} className="dg-edge">
              <path d={d} markerEnd={`url(#${id})`} />
              {l && <text x={(x1 + x2) / 2 + (dir === 'v' ? 8 : 0)} y={(y1 + y2) / 2 - (dir === 'h' ? 8 : 0)} textAnchor={dir === 'h' ? 'middle' : 'start'} className="dg-l">{l}</text>}
            </g>
          );
        })}
        {nodes.map((n) => (
          <g key={n.id} className={`dg-box ${n.tone ?? 'plain'}`} transform={`translate(${n.x} ${n.y})`}>
            <rect width={n.w ?? W} height={H} rx={10} />
            <text x={14} y={n.sub ? 26 : 36} className="dg-t">{n.title}</text>
            {n.sub && <text x={14} y={46} className="dg-s">{n.sub}</text>}
          </g>
        ))}
      </svg>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
