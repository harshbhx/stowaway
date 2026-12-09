// Answers kept for the rest of the visit. The graph doesn't change while a tab is open (the agent's trail and the
// what-if aside, and neither goes through here), so the same question asked twice gets the same answer: the second
// time it comes from memory, at once. Two identical questions asked while the first is still out share one answer.

/** One key per question: its name and its parameters, with object keys in a fixed order (arrays keep theirs). */
export function cacheKey(name: string, params: unknown): string {
  return `${name} ${stable(params)}`;
}

function stable(v: unknown): string {
  if (v === undefined) return "null";
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(",")}}`;
}

interface Entry<V> {
  promise: Promise<V>;
  done: boolean;
  value?: V;
}

/** Answers by key, the most recently used last. A failed answer is dropped, so the next ask tries again. */
export class ResultCache<V> {
  private map = new Map<string, Entry<V>>();
  constructor(private readonly max = 400) {}

  /** The answer for `key`: kept, already on its way, or asked for now with `run`. */
  get(key: string, run: () => Promise<V>): Promise<V> {
    const hit = this.map.get(key);
    if (hit) {
      // most recently used goes last, so the oldest is the first to go
      this.map.delete(key);
      this.map.set(key, hit);
      return hit.promise;
    }
    const entry = { done: false } as Entry<V>;
    entry.promise = run().then(
      (value) => {
        entry.done = true;
        entry.value = value;
        return value;
      },
      (err: unknown) => {
        if (this.map.get(key) === entry) this.map.delete(key);
        throw err;
      },
    );
    this.map.set(key, entry);
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value as string);
    return entry.promise;
  }

  /** The answer for `key` if it has arrived, without asking: lets a page draw it in its first frame. */
  peek(key: string): V | undefined {
    const hit = this.map.get(key);
    return hit?.done ? hit.value : undefined;
  }

  /** Whether `key` is kept or on its way. */
  has(key: string): boolean {
    return this.map.has(key);
  }

  get size(): number {
    return this.map.size;
  }

  /** Put an answer in, replacing any kept one (an answer checked live that came out different). */
  set(key: string, value: V): void {
    this.map.delete(key);
    this.map.set(key, { promise: Promise.resolve(value), done: true, value });
  }

  clear(): void {
    this.map.clear();
  }
}

/** Bumped when a kept answer is replaced, so views showing it ask again (engine/client.ts useAnswer). */
let revision = 0;
const watchers = new Set<() => void>();
export const answersRevision = {
  get: () => revision,
  subscribe: (l: () => void) => {
    watchers.add(l);
    return () => watchers.delete(l);
  },
  bump: () => {
    revision++;
    for (const l of watchers) l();
  },
};

export interface Kept<A, V> {
  /** the answer: kept, seeded, on its way, or asked for now */
  get(a: A): Promise<V>;
  /** a kept or seeded answer, without asking */
  peek(a: A): V | undefined;
  /** an answer computed ahead of time (lib/precomputed.ts), used until one is asked for live */
  seed(a: A, v: V): void;
  /** whether the answer for `a` is a seeded one */
  seeded(a: A): boolean;
  /** compute the answer live, ignoring what is kept or seeded (to check a seeded one) */
  live(a: A): Promise<V>;
  /** replace the answer for `a` with one computed live */
  replace(a: A, v: V): void;
  /** the arguments whose seeded answers have been handed out (and so may be on screen) */
  seedsUsed(): A[];
}

/** A function of one argument whose answers are kept: `get` asks (once per argument), `peek` reads a kept one.
 *  `before` runs first when an answer isn't kept yet: it may seed one (an answer computed ahead of time). */
export function keep<A, V>(name: string, run: (a: A) => Promise<V>, opts: { max?: number; before?: (a: A) => Promise<unknown> } = {}): Kept<A, V> {
  const c = new ResultCache<V>(opts.max ?? 200);
  const seeds = new Map<string, V>();
  const used = new Map<string, A>();
  const key = (a: A) => cacheKey(name, a);
  return {
    get: (a) =>
      c.get(key(a), async () => {
        if (opts.before) await opts.before(a).catch(() => undefined);
        const s = seeds.get(key(a));
        if (s === undefined) return run(a);
        used.set(key(a), a);
        return s;
      }),
    peek: (a) => {
      const v = c.peek(key(a));
      if (v !== undefined) return v;
      const s = seeds.get(key(a));
      if (s !== undefined) used.set(key(a), a);
      return s;
    },
    seedsUsed: () => [...used.values()],
    // a seed arriving while the same answer is being asked is used by that ask; one asked live already wins
    seed: (a, v) => {
      if (c.peek(key(a)) === undefined) seeds.set(key(a), v);
    },
    seeded: (a) => seeds.has(key(a)) && (!c.has(key(a)) || c.peek(key(a)) === seeds.get(key(a))),
    live: (a) => run(a),
    replace: (a, v) => {
      seeds.delete(key(a));
      c.set(key(a), v);
    },
  };
}
