// The placebo arm's graph: the same graph with the learned routes' strengths pointed at the wrong places.
// It is the agent-side twin of the model's own stress test (pipeline/stowaway/robustness.py, placebo()):
// "keep every route's strength but point it from a random place". In the routes file each (group, target place)
// keeps its strongest incoming routes, so here each such column keeps its strengths (and each route's moved and
// eligible flags) and draws new, distinct, random source places for them, never the target itself. The strengths
// are therefore the same numbers with the same distribution, per group and per target; only which place they
// come from is wrong. Records, species, GBIF evidence and every query stay exactly the real ones.
import type { RoutesFile } from "../engine/graph";

/** The pipeline's seed (SEED in pipeline/stowaway/robustness.py), so the placebo is one fixed graph. */
export const PLACEBO_SEED = 20261203;

/** mulberry32: a small seeded generator, the same sequence on every machine. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The routes file with every route's source replaced by a random place; deterministic in (file.asOf, seed). */
export function shuffleRoutes(file: RoutesFile, regions: number, seed = PLACEBO_SEED): RoutesFile {
  const rand = rng((seed ^ Math.imul(file.asOf, 0x9e3779b1)) >>> 0);
  const columns = new Map<string, number[]>();
  file.routes.forEach((r, i) => {
    const key = `${r[2]}:${r[1]}`;
    const c = columns.get(key);
    if (c) c.push(i);
    else columns.set(key, [i]);
  });
  const routes = file.routes.map((r) => [...r] as RoutesFile["routes"][number]);
  for (const [key, idx] of columns) {
    const target = Number(key.split(":")[1]);
    const pool: number[] = [];
    for (let p = 0; p < regions; p++) if (p !== target) pool.push(p);
    if (idx.length > pool.length) throw new Error(`group:target ${key} has ${idx.length} routes but only ${pool.length} possible sources`);
    // partial Fisher-Yates: the first idx.length entries are distinct random sources
    for (let k = 0; k < idx.length; k++) {
      const j = k + Math.floor(rand() * (pool.length - k));
      [pool[k], pool[j]] = [pool[j], pool[k]];
      routes[idx[k]][0] = pool[k];
    }
  }
  return { ...file, routes };
}
