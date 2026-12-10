// The cutoff and blinding check against the site itself: for every test place, likely_next on the coded graph must
// give the same ranked scores as the site's own watch list (queries/watchlist.cypher, as_of 2000) on the real graph,
// and the same species up to ties in score at the cut (the coded graph breaks ties by code, the real one by the
// dataset's id, which is alphabetical and so is never shown). The real list, graded here, must score exactly what
// the registered back-test's scorecard says: that checks the truth table and the grader too.
import { nodeHost } from "../../engine/nodeHost";
import type { Core, Exec } from "../../engine/graph";
import { CUTOFF, type CodeBook } from "./blind";
import { gradePicks, type Truth } from "./grade";
import { likelyNext } from "./graph";

export interface Parity {
  places: number;
  /** places whose top-N scores are identical, rank by rank */
  same_scores: number;
  /** places whose top-N species sets are identical */
  same_species: number;
  /** places where the sets differ only among species tied with the score at rank N */
  differ_only_in_ties: number;
  /** the real (id-ordered) list graded here */
  real_hits: number;
  real_hits20: number;
  ok: boolean;
  details: string[];
}

export async function parity(o: { graphDir: string; wasmPath: string; core: Core; book: CodeBook; graph: Exec; placeIds: number[]; truth: Truth; n: number }): Promise<Parity> {
  const host = nodeHost({ graphDir: o.graphDir, wasmPath: o.wasmPath });
  await host.ready();
  await host.routes(CUTOFF);
  const idx = new Map(o.core.regions.map((r, i) => [r[0], i]));
  const tax = new Map(o.core.taxa.map((t, i) => [t[0], i]));
  const known = (c: string) => o.book.speciesIndex.has(c);
  const p: Parity = { places: 0, same_scores: 0, same_species: 0, differ_only_in_ties: 0, real_hits: 0, real_hits20: 0, ok: true, details: [] };
  for (const id of o.placeIds) {
    const code = o.book.placeCode.get(idx.get(id)!)!;
    const mine = likelyNext(o.graph, code, o.n).map((r) => ({ s: String(r.species), score: r.score as number }));
    const rows = (await host.query<{ id: number; score: number }>("watchlist", { place: id, asOf: CUTOFF, limit: o.n, group: null, fine: null })).rows;
    const real = rows.map((r) => ({ s: o.book.speciesCode.get(tax.get(r.id)!) ?? `?${r.id}`, score: r.score }));
    p.places++;
    const scoresSame = mine.length === real.length && mine.every((m, i) => Math.abs(m.score - real[i].score) < 1e-9);
    if (scoresSame) p.same_scores++;
    const A = new Set(mine.map((m) => m.s));
    const B = new Set(real.map((m) => m.s));
    const onlyA = mine.filter((m) => !B.has(m.s));
    const onlyB = real.filter((m) => !A.has(m.s));
    if (!onlyA.length && !onlyB.length) p.same_species++;
    else {
      const cut = mine[mine.length - 1]?.score;
      const tied = [...onlyA, ...onlyB].every((m) => Math.abs(m.score - cut) < 1e-9);
      if (tied) p.differ_only_in_ties++;
      p.details.push(`${code}: ${onlyA.length} species differ at the cut (score ${cut}), ${tied ? "all tied there" : "NOT all tied"}`);
      if (!tied) p.ok = false;
    }
    if (!scoresSame) {
      p.ok = false;
      p.details.push(`${code}: the ranked scores differ`);
    }
    const g = gradePicks(
      real.map((m) => m.s),
      code,
      o.truth,
      known,
      o.n,
    );
    p.real_hits += g.hits;
    p.real_hits20 += g.hits20;
  }
  return p;
}
