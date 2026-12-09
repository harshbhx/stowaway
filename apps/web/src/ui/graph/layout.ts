// A small force-directed layout, after d3-force's model (velocity Verlet with a cooling alpha), written here so the
// site takes on no dependency for it. A drawing holds at most a few hundred nodes, so every pair is compared directly.
// Forces: links pull to a rest length, every pair of nodes repels, nodes never overlap, and a weak pull to the
// centre keeps separate pieces in view. Deterministic: the same graph always settles the same way.

export interface SimNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** pinned where it was dragged to */
  fx: number | null;
  fy: number | null;
}

export interface SimLink {
  s: number;
  t: number;
}

export class Simulation {
  alpha = 1;
  alphaTarget = 0;
  readonly alphaMin = 0.002;
  private readonly alphaDecay = 1 - Math.pow(0.002, 1 / 300);
  private readonly velocityDecay = 0.6;
  private readonly count: number[];
  private readonly bias: number[];

  constructor(
    readonly nodes: SimNode[],
    readonly links: SimLink[],
    private readonly opts: { distance: number; charge: number; gravity: number } = { distance: 70, charge: -420, gravity: 0.045 },
  ) {
    // phyllotaxis start, as d3 places nodes without a position: spread, deterministic, no two on one spot
    nodes.forEach((n, i) => {
      if (Number.isFinite(n.x) && Number.isFinite(n.y) && (n.x || n.y)) return;
      const radius = 14 * Math.sqrt(0.5 + i);
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      n.x = radius * Math.cos(angle);
      n.y = radius * Math.sin(angle);
    });
    this.count = nodes.map(() => 0);
    for (const l of links) {
      this.count[l.s]++;
      this.count[l.t]++;
    }
    this.bias = links.map((l) => this.count[l.s] / (this.count[l.s] + this.count[l.t]));
  }

  get settled(): boolean {
    return this.alpha < this.alphaMin && this.alphaTarget === 0;
  }

  /** Warm the layout up again, as a drag does. */
  reheat(target = 0.3): void {
    this.alphaTarget = target;
    if (this.alpha < target) this.alpha = target;
  }

  cool(): void {
    this.alphaTarget = 0;
  }

  tick(times = 1): void {
    const N = this.nodes;
    const { distance, charge, gravity } = this.opts;
    for (let k = 0; k < times; k++) {
      this.alpha += (this.alphaTarget - this.alpha) * this.alphaDecay;
      const a = this.alpha;
      // links: a spring towards the rest length, longer between big nodes
      this.links.forEach((l, i) => {
        const s = N[l.s];
        const t = N[l.t];
        if (s === t) return;
        let dx = t.x + t.vx - s.x - s.vx || 1e-6;
        let dy = t.y + t.vy - s.y - s.vy || 1e-6;
        const d = Math.sqrt(dx * dx + dy * dy);
        const rest = distance + s.r + t.r;
        const strength = 1 / Math.min(this.count[l.s], this.count[l.t]);
        const f = ((d - rest) / d) * a * strength;
        dx *= f;
        dy *= f;
        const b = this.bias[i];
        t.vx -= dx * b;
        t.vy -= dy * b;
        s.vx += dx * (1 - b);
        s.vy += dy * (1 - b);
      });
      // every pair: repel, and push apart any two that overlap
      for (let i = 0; i < N.length; i++) {
        const p = N[i];
        for (let j = i + 1; j < N.length; j++) {
          const q = N[j];
          let dx = q.x - p.x;
          let dy = q.y - p.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1e-6) {
            // two on one spot: nudge them apart the same way every time
            dx = ((i * 7 + j * 13) % 11) / 11 - 0.5 || 0.1;
            dy = ((i * 11 + j * 7) % 13) / 13 - 0.5 || 0.1;
            d2 = dx * dx + dy * dy;
          }
          const w = (charge * a) / Math.max(d2, 64);
          p.vx += dx * w;
          p.vy += dy * w;
          q.vx -= dx * w;
          q.vy -= dy * w;
          const min = p.r + q.r + 10;
          if (d2 < min * min) {
            const d = Math.sqrt(d2);
            const push = ((min - d) / d) * 0.35;
            p.vx -= dx * push;
            p.vy -= dy * push;
            q.vx += dx * push;
            q.vy += dy * push;
          }
        }
        p.vx -= p.x * gravity * a;
        p.vy -= p.y * gravity * a;
      }
      for (const n of N) {
        if (n.fx !== null && n.fy !== null) {
          n.x = n.fx;
          n.y = n.fy;
          n.vx = 0;
          n.vy = 0;
          continue;
        }
        n.vx *= this.velocityDecay;
        n.vy *= this.velocityDecay;
        n.x += n.vx;
        n.y += n.vy;
      }
    }
  }

  /** Run until cool, for a drawing that must not move (reduced motion) or a first frame that starts settled. */
  settle(maxTicks = 400): void {
    let n = 0;
    while (this.alpha >= this.alphaMin && n++ < maxTicks) this.tick();
  }
}

/** The box that holds every node. */
export function bounds(nodes: readonly SimNode[], pad = 0): { x0: number; y0: number; x1: number; y1: number } {
  if (!nodes.length) return { x0: -100, y0: -100, x1: 100, y1: 100 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of nodes) {
    x0 = Math.min(x0, n.x - n.r);
    y0 = Math.min(y0, n.y - n.r);
    x1 = Math.max(x1, n.x + n.r);
    y1 = Math.max(y1, n.y + n.r + 18); // the caption sits under the node
  }
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}
