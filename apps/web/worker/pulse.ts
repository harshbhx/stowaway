// The pulse: a few public, anonymous counts for the current ISO week, which the site shows (src/lib/pulse.ts): how
// many lists were opened, the five places whose lists were opened most, how many questions Claude answered on the
// site's key, and how many of those answers came from the cache of earlier ones (claude.ts).
//
// What is stored: one Cloudflare KV key per week, "pulse:2026-W50", holding counts and place ids, nothing else. No IP,
// no user agent, no question, no cookie, no id. The only thing a visitor sends is a place id (POST {kind, place}),
// checked against the places in the graph. The rate limiter sees the IP to count requests per minute, as it does for
// /api/claude; the IP is never written anywhere.
//
// Why it is built this way. KV on the free plan allows about 1,000 writes a day for the whole namespace (the cache of
// answers shares them) and one write a second to any one key, and it has no atomic increment. So:
//   - Counts are batched per isolate. The first count starts a FLUSH_MS wait (inside ctx.waitUntil, which lasts up
//     to 30 s after the response); counts that arrive meanwhile join the batch; then the week's key is read, merged
//     and written once. A busy isolate writes at most once per FLUSH_MS, four times a minute, far under one a second.
//   - The write is a read-modify-write, not an increment. Two isolates that flush the same week at the same moment,
//     or within KV's ~60 s of staleness between regions, can overwrite each other's batch, and that batch is lost.
//     Each isolate merges what it reads with what it last wrote, taking the larger of each count, so a stale read
//     never rolls its own counts back. The counts are therefore a floor, not an exact tally: at this site's traffic
//     the loss is rare and small, and exact counts aren't worth a Durable Object.
//   - If KV refuses a write (the day's writes are used up, or another isolate wrote the key that second), the batch
//     stays in memory, and the next count after BACKOFF_MS writes it. An isolate evicted before then loses it.
//   - A read is kept per isolate for MEMO_MS and the browser may keep the answer for 60 s, so showing the pulse costs
//     about one KV read a minute per isolate. If KV is missing or fails, GET answers zeros, never an error.
import type { Pulse } from "../src/lib/pulse";
import places from "../public/graph/places.json" with { type: "json" };

/** The KV methods the pulse and the cache of answers use: Cloudflare's KVNamespace has them, and so does memoryKV(). */
export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

/** Runs work after the response has gone: ctx.waitUntil on the Worker. */
export type Later = (work: Promise<unknown>) => void;

/** The counts KV keeps for one week; a batch of counts not yet written has the same shape. */
export interface Week {
  lists: number;
  /** place id: lists of that place opened */
  places: Record<string, number>;
  answers: number;
  cached: number;
}

export interface PulseEnv {
  PULSE?: KV;
}

export interface PulseOptions {
  /** ctx.waitUntil: the batch is written after the response */
  waitUntil?: Later;
  /** false when this visitor has sent too many counts in the last minute */
  allow?: (req: Request) => Promise<boolean>;
  /** the isolate's counter; tests pass their own */
  counter?: Counter;
}

export const FLUSH_MS = 15_000;
const BACKOFF_MS = 5 * 60_000;
const MEMO_MS = 60_000;
/** a week's counts are kept for eight weeks after their last write */
const KEEP_S = 8 * 7 * 24 * 3600;
/** a count is about 30 bytes of JSON */
export const MAX_BODY = 256;
const TOP = 5;

/** Every place in the graph (267, ids 1 to 3925). A count for any other id is refused. */
export const PLACE_IDS: ReadonlySet<number> = new Set(places.map((p) => p.id));

/** The ISO 8601 week of a date, in UTC: "2026-W50". Weeks start on Monday; the week's Thursday decides its year. */
export function isoWeek(d: Date = new Date()): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
  const year = t.getUTCFullYear();
  const week = 1 + Math.floor((t.getTime() - Date.UTC(year, 0, 1)) / (7 * 86_400_000));
  return `${year}-W${String(week).padStart(2, "0")}`;
}

export const empty = (): Week => ({ lists: 0, places: {}, answers: 0, cached: 0 });

function combine(a: Week, b: Week, f: (x: number, y: number) => number): Week {
  const placed: Record<string, number> = { ...a.places };
  for (const [id, n] of Object.entries(b.places)) placed[id] = f(placed[id] ?? 0, n);
  return { lists: f(a.lists, b.lists), places: placed, answers: f(a.answers, b.answers), cached: f(a.cached, b.cached) };
}
/** Two batches of counts added together. */
export const sum = (a: Week, b: Week): Week => combine(a, b, (x, y) => x + y);
/** The larger of each count: both are floors of the same week, so the larger is still a floor. */
export const newest = (a: Week, b: Week): Week => combine(a, b, Math.max);

/** The read-modify-write: what KV holds, raised to what this isolate last knew (so a stale read can't undo its own
 *  counts), plus the batch. */
export const merge = (stored: Week | null, known: Week | null, batch: Week): Week => sum(newest(stored ?? empty(), known ?? empty()), batch);

const whole = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);

/** A week as KV holds it, read defensively: anything that isn't a count, or a place that isn't in the graph, is dropped. */
export function parseWeek(text: string | null): Week | null {
  if (!text) return null;
  try {
    const x = JSON.parse(text) as Partial<Record<keyof Week, unknown>>;
    const placed: Record<string, number> = {};
    if (x.places && typeof x.places === "object") {
      for (const [id, n] of Object.entries(x.places)) if (PLACE_IDS.has(Number(id)) && whole(n)) placed[id] = whole(n);
    }
    return { lists: whole(x.lists), places: placed, answers: whole(x.answers), cached: whole(x.cached) };
  } catch {
    return null;
  }
}

/** The places whose lists were opened most, most first; a tie goes to the lower id, so the order never flickers. */
export function topPlaces(placed: Record<string, number>, n = TOP): Pulse["places"] {
  return Object.entries(placed)
    .map(([id, c]) => ({ id: Number(id), n: c }))
    .filter((p) => p.n > 0)
    .sort((a, b) => b.n - a.n || a.id - b.id)
    .slice(0, n);
}

export const toPulse = (week: string, w: Week): Pulse => ({ week, lists: w.lists, places: topPlaces(w.places), answers: w.answers, cached: w.cached });

/** The one thing a visitor may send, exactly: {"kind":"list","place":<the id of a place in the graph>}. The place id,
 *  or null for anything else. */
export function readCount(text: string): number | null {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 2) return null;
  const { kind, place } = body as { kind?: unknown; place?: unknown };
  return kind === "list" && typeof place === "number" && PLACE_IDS.has(place) ? place : null;
}

const key = (week: string) => `pulse:${week}`;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const background: Later = (work) => void work.catch(() => {});

/** This isolate's share of the pulse: the batch not yet written, the newest counts it has seen, and its last read. */
export class Counter {
  private batch = new Map<string, Week>();
  private known = new Map<string, Week>();
  private waiting = false;
  private quietUntil = 0;
  private chain: Promise<void> = Promise.resolve();
  private memo: { at: number; pulse: Pulse } | null = null;

  constructor(private readonly wait = FLUSH_MS) {}

  /** Add counts to this week's batch; the batch is written `wait` ms after its first count, in one read and one write. */
  add(kv: KV | undefined, counts: Partial<Week>, later: Later = background, now = new Date()): void {
    if (!kv) return;
    const week = isoWeek(now);
    this.batch.set(week, sum(this.batch.get(week) ?? empty(), { ...empty(), ...counts }));
    if (this.waiting || Date.now() < this.quietUntil) return;
    this.waiting = true;
    later(
      sleep(this.wait).then(() => {
        // counts that arrive while this batch is being written start the next one, from their own request
        this.waiting = false;
        return this.flush(kv);
      }),
    );
  }

  /** Write the batch now. One write at a time per isolate. */
  flush(kv: KV): Promise<void> {
    this.chain = this.chain.then(() => this.write(kv));
    return this.chain;
  }

  private async write(kv: KV): Promise<void> {
    const batch = this.batch;
    this.batch = new Map();
    for (const [week, counts] of batch) {
      try {
        const next = merge(parseWeek(await kv.get(key(week))), this.known.get(week) ?? null, counts);
        await kv.put(key(week), JSON.stringify(next), { expirationTtl: KEEP_S });
        this.remember(week, next);
        this.memo = { at: Date.now(), pulse: toPulse(week, next) };
      } catch {
        // KV refused: keep the counts for a later batch, and leave KV alone for a while
        this.batch.set(week, sum(this.batch.get(week) ?? empty(), counts));
        this.quietUntil = Date.now() + BACKOFF_MS;
      }
    }
  }

  private remember(week: string, w: Week) {
    this.known.set(week, w);
    for (const k of this.known.keys()) if (this.known.size > 2) this.known.delete(k);
  }

  /** This week's pulse: KV's counts, raised to what this isolate has written; zeros if KV is missing or fails. */
  async read(kv: KV | undefined, now = new Date()): Promise<Pulse> {
    const week = isoWeek(now);
    const m = this.memo;
    if (m && m.pulse.week === week && Date.now() - m.at < MEMO_MS) return m.pulse;
    let w = this.known.get(week) ?? empty();
    try {
      if (kv) w = newest(parseWeek(await kv.get(key(week))) ?? empty(), w);
      this.remember(week, w);
    } catch {
      // KV failed: what this isolate knows, or zeros
    }
    const pulse = toPulse(week, w);
    this.memo = { at: Date.now(), pulse };
    return pulse;
  }
}

/** The isolate's counter, shared by /api/pulse and the answers counted in claude.ts. */
export const pulse = new Counter();

const fail = (status: number, message: string) =>
  new Response(JSON.stringify({ type: "error", error: { message } }), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/** A request body of at most `max` bytes, or null if it is longer. */
async function readCapped(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > max) {
      void reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** GET /api/pulse: this week's counts. POST /api/pulse {kind:"list", place}: count one opened list. */
export async function handlePulse(req: Request, env: PulseEnv, o: PulseOptions = {}): Promise<Response> {
  const counter = o.counter ?? pulse;
  if (req.method === "GET" || req.method === "HEAD") {
    let body: Pulse;
    try {
      body = await counter.read(env.PULSE);
    } catch {
      body = toPulse(isoWeek(), empty());
    }
    return new Response(req.method === "HEAD" ? null : JSON.stringify(body), { status: 200, headers: { "content-type": "application/json", "cache-control": "public, max-age=60" } });
  }
  if (req.method !== "POST") return fail(405, "Use GET to read the pulse, POST to count a list.");
  // a page on this site, and nothing else: browsers send Origin with every POST
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin) return fail(403, "Count from the STOWAWAY site.");
  const text = await readCapped(req, MAX_BODY);
  if (text === null) return fail(413, "Too long.");
  const place = readCount(text);
  if (place === null) return fail(400, 'Send {"kind":"list","place":<a place id>}.');
  if (o.allow && !(await o.allow(req))) return fail(429, "Too many counts in the last minute.");
  counter.add(env.PULSE, { lists: 1, places: { [place]: 1 } }, o.waitUntil ?? background);
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}

/** KV in memory, for `pnpm dev`, `vite preview` and the tests: the same get and put, with expiry. */
export function memoryKV(limit = 2000): KV {
  const m = new Map<string, { value: string; until: number }>();
  return {
    async get(k) {
      const e = m.get(k);
      if (!e) return null;
      if (e.until <= Date.now()) {
        m.delete(k);
        return null;
      }
      return e.value;
    },
    async put(k, value, options) {
      m.delete(k);
      m.set(k, { value, until: options?.expirationTtl ? Date.now() + options.expirationTtl * 1000 : Infinity });
      for (const first of m.keys()) if (m.size > limit) m.delete(first);
    },
  };
}
