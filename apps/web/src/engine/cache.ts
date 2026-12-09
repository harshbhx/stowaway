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

  clear(): void {
    this.map.clear();
  }
}

/** A function of one argument whose answers are kept: `get` asks (once per argument), `peek` reads a kept one. */
export function keep<A, V>(name: string, run: (a: A) => Promise<V>, max = 200) {
  const c = new ResultCache<V>(max);
  return {
    get: (a: A) => c.get(cacheKey(name, a), () => run(a)),
    peek: (a: A) => c.peek(cacheKey(name, a)),
  };
}
