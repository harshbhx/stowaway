import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { answersRevision, cacheKey, ResultCache } from "./cache";
import { sharedPort } from "./share";
import type { TrailOp, TrailRead } from "./trail";
import type { EngineInfo, FromWorker, Params, ProfiledResult, QueryName, QueryResult, Stage, ToWorker } from "./types";

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };
type DistributiveOmit<T, K extends keyof never> = T extends unknown ? Omit<T, K> : never;

/** What the worker has loaded beyond the core graph, as far as this tab has been told. */
export interface Loaded {
  routes: ReadonlySet<number>;
  /** places whose GBIF evidence is loaded; "all" once every place's is */
  seen: ReadonlySet<number | "all">;
  genome: boolean;
}

/** Queries whose answer depends on a capsule's routes being loaded (their `asOf`). */
const NEEDS_ROUTES = new Set<QueryName>(["watchlist", "routes_into", "hubs", "where_next", "list_sources", "route_chains", "support_set"]);

/** Queries that write to the graph and undo it in the same statement: the what-if (a sighting) and closing a route.
 *  Each always runs. */
const WRITES = new Set<QueryName>(["whatif", "close_route"]);

/** Whether an answer can be kept for the rest of the visit. A query that writes always runs; a query that needs
 *  routes, evidence or spread profiles is kept only once they are known to be loaded, so an answer asked too early
 *  is never kept. */
export function cacheable(name: QueryName, params: Params, loaded: Loaded): boolean {
  if (WRITES.has(name)) return false;
  if (NEEDS_ROUTES.has(name)) return loaded.routes.has(Number(params.asOf));
  if (name === "seen_in") return loaded.seen.has("all") || loaded.seen.has(Number(params.place));
  if (name === "spreads_like") return loaded.genome;
  return true;
}

/** Someone who answers the engine's messages: the worker, or a stand-in in tests. */
export interface Port {
  postMessage(m: ToWorker): void;
  onmessage: ((e: MessageEvent<FromWorker>) => void) | null;
}

/** Remembered across visits: this browser has built the graph before, so the next opening reads it back from
 *  storage. Lets the first frames of a reopen stay quiet instead of telling a first visit's story. */
const KEPT = "stowaway.graph.v1";
function wasKept(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(KEPT) !== null;
  } catch {
    return false;
  }
}

/** Relate's worker for this tab. Leaving the page (a reload, a link away) ends it at once, so it lets go of the
 *  kept graph and the next page can open it instead of waiting; a page kept for the back button keeps it. */
function spawnWorker(): Port {
  const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  window.addEventListener("pagehide", (e) => {
    if (!e.persisted) w.terminate();
  });
  return w as unknown as Port;
}

export class Engine {
  private worker: Port | null = null;
  private next = 1;
  private pending = new Map<number, Pending>();
  private listeners = new Set<() => void>();
  private answers = new ResultCache<QueryResult>(400);
  private routeLoads = new Map<number, Promise<number>>();
  private seenLoads = new Map<number | "all", Promise<boolean>>();
  private genomeLoad: Promise<boolean> | null = null;
  private loaded = { routes: new Set<number>(), seen: new Set<number | "all">(), genome: false };
  /** capsules a page is waiting on (not a background load): the top line and the graph card say so */
  private waitingRoutes = new Set<number>();
  stage: Stage = { stage: "manifest", label: "Waiting to start", pct: 0 };
  info: EngineInfo | null = null;
  error: string | null = null;
  last: QueryResult | null = null;
  /** true when this browser has opened the graph before: a reopen, unless the store turns out to be gone */
  readonly kept: boolean;

  constructor(private readonly spawn: () => Port = () => sharedPort(spawnWorker)) {
    this.kept = wasKept();
  }

  private ensure(): Port {
    if (!this.worker) {
      this.worker = this.spawn();
      this.worker.onmessage = (e: MessageEvent<FromWorker>) => {
        const m = e.data;
        if (m.type === "progress") {
          // the worker tells how the graph opens; after that, what a page waits for is told by this side (routes())
          if (this.info) return;
          this.tellStage(m.stage);
          return;
        }
        const p = this.pending.get(m.id);
        if (!p) return;
        this.pending.delete(m.id);
        if (!this.pending.size) this.quietSince = performance.now();
        if (m.type === "ok") p.resolve(m.result);
        else p.reject(new Error(m.error));
      };
    }
    return this.worker;
  }

  private call<T>(msg: DistributiveOmit<ToWorker, "id">): Promise<T> {
    // the graph opens first, whoever asks first
    if (msg.type !== "init" && !this.starting && !this.info) this.start().catch(() => {});
    const id = this.next++;
    const w = this.ensure();
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      w.postMessage({ ...msg, id } as ToWorker);
    });
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  private toldAt = 0;
  private nextStage: Stage | null = null;
  /** Pass the worker's progress on to the pages at most four times a second (a new step at once): each one redraws
   *  whatever shows it, and the page the visitor is reading shouldn't redraw ten times a second while the graph builds. */
  private tellStage(stage: Stage) {
    const now = performance.now();
    const step = stage.stage !== this.stage.stage || stage.note !== this.stage.note;
    if (step || now - this.toldAt >= 250) {
      this.nextStage = null;
      this.toldAt = now;
      this.stage = stage;
      this.emit();
      return;
    }
    if (!this.nextStage)
      setTimeout(() => {
        const next = this.nextStage;
        this.nextStage = null;
        if (!next || this.info) return;
        this.toldAt = performance.now();
        this.stage = next;
        this.emit();
      }, 250 - (now - this.toldAt));
    this.nextStage = stage;
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  /** How many requests are out to the worker: background loading waits for zero. */
  get busy(): number {
    return this.pending.size;
  }

  /** When the worker last finished everything it was asked: background loading waits a moment after it. */
  quietSince = 0;

  private starting: Promise<EngineInfo> | null = null;

  /** Open the graph. Called again while it opens, or once it is open, it returns the same promise; after a
   *  failure the next call tries again. */
  start(): Promise<EngineInfo> {
    this.starting ??= this.call<EngineInfo>({ type: "init", kept: this.kept }).then(
      (info) => {
        this.info = info;
        this.stage = { stage: "ready", label: "Ready", pct: 1 };
        try {
          if (info.storage !== "memory") localStorage.setItem(KEPT, info.sha256);
        } catch {
          /* storage blocked: every opening tells the whole story */
        }
        this.emit();
        return info;
      },
      (err: Error) => {
        this.error = err.message;
        this.starting = null;
        this.emit();
        throw err;
      },
    );
    return this.starting;
  }

  private waitStage(): Stage {
    const y = [...this.waitingRoutes][0];
    return y === undefined
      ? { stage: "ready", label: "Ready", pct: 1 }
      : { stage: "routes", label: `Loading ${y === 2023 ? "today's" : `the ${y}`} routes`, pct: 0.4 };
  }

  /** Load a capsule's routes, once per visit. A page waiting on them shows the top line; `quiet` (background
   *  loading) shows nothing, and a page that asks while a quiet load is under way turns the line on. */
  routes(asOf: number, opts: { quiet?: boolean } = {}): Promise<number> {
    let load = this.routeLoads.get(asOf);
    if (!load) {
      load = this.call<number>({ type: "routes", asOf }).then(
        (n) => {
          this.loaded.routes.add(asOf);
          return n;
        },
        (err: Error) => {
          this.routeLoads.delete(asOf);
          throw err;
        },
      );
      this.routeLoads.set(asOf, load);
    }
    if (!opts.quiet && !this.loaded.routes.has(asOf) && !this.waitingRoutes.has(asOf)) {
      this.waitingRoutes.add(asOf);
      if (this.info) {
        this.stage = this.waitStage();
        this.emit();
      }
      const done = () => {
        this.waitingRoutes.delete(asOf);
        if (this.info) {
          this.stage = this.waitStage();
          this.emit();
        }
      };
      load.then(done, done);
    }
    return load;
  }

  /** Spread profiles (needed by spreads_like), loaded once. */
  genome(): Promise<boolean> {
    this.genomeLoad ??= this.call<boolean>({ type: "genome" }).then(
      (ok) => {
        this.loaded.genome = true;
        return ok;
      },
      (err: Error) => {
        this.genomeLoad = null;
        throw err;
      },
    );
    return this.genomeLoad;
  }

  /** Load GBIF's present-day evidence (needed by seen_in): for one place, or for every place. Once per visit. */
  seen(place?: number): Promise<boolean> {
    const key = place ?? "all";
    const all = this.seenLoads.get("all");
    if (key !== "all" && all && this.loaded.seen.has("all")) return all;
    let load = this.seenLoads.get(key);
    if (!load) {
      load = this.call<boolean>({ type: "seen", place }).then(
        (ok) => {
          this.loaded.seen.add(key);
          return ok;
        },
        (err: Error) => {
          this.seenLoads.delete(key);
          throw err;
        },
      );
      this.seenLoads.set(key, load);
    }
    return load;
  }

  /** Ask a named query. An answer that can be kept comes from memory the second time, and identical
   *  questions asked at once share one trip to the worker. */
  async query<R = Record<string, unknown>>(name: QueryName, params: Params): Promise<QueryResult<R>> {
    if (!cacheable(name, params, this.loaded)) return this.run<R>(name, params);
    return this.answers.get(cacheKey(name, params), () => this.run(name, params)) as Promise<QueryResult<R>>;
  }

  /** A kept answer, if there is one, without asking: so a page can draw it in its very first frame. */
  peek<R = Record<string, unknown>>(name: QueryName, params: Params): QueryResult<R> | undefined {
    if (!cacheable(name, params, this.loaded)) return undefined;
    return this.answers.peek(cacheKey(name, params)) as QueryResult<R> | undefined;
  }

  private async run<R>(name: QueryName, params: Params): Promise<QueryResult<R>> {
    const r = await this.call<QueryResult<R>>({ type: "query", name, params });
    this.last = r as QueryResult;
    this.emit();
    return r;
  }

  /** The console: read-only, never kept (the trail it may read changes). */
  async cypher<R = Record<string, unknown>>(text: string, params: Params = {}): Promise<QueryResult<R>> {
    const r = await this.call<QueryResult<R>>({ type: "cypher", text, params });
    this.last = r as QueryResult;
    this.emit();
    return r;
  }

  /** The plan Relate chose for a read query, with its timing: the statement runs under PROFILE, so this is a second
   *  run of it (it costs a little more than the first), and the plan's numbers (rows, db hits, time per operator) are
   *  the ones measured in that run. Never kept, and not shown in the top bar's pill: it is a look at the query, not
   *  an answer to a page's question. */
  profile<R = Record<string, unknown>>(text: string, params: Params = {}): Promise<ProfiledResult<R>> {
    return this.call<ProfiledResult<R>>({ type: "cypher", text, params, profile: true });
  }

  /** The graph's size now (it grows as capsules load), counted when asked: it walks the whole graph. */
  stats(): Promise<{ nodes: number; relationships: number }> {
    return this.call({ type: "stats" });
  }

  /** Bumped whenever the agent's trail changes, so views of it can read it again. */
  trailVersion = 0;

  /** Keep a lookup or an answer in the agent's trail, or clear the trail (engine/trail.ts). Never kept. */
  trail = async (op: TrailOp): Promise<Record<string, unknown>> => {
    const r = await this.call<Record<string, unknown>>({ type: "trail", op });
    this.trailVersion++;
    this.emit();
    return r;
  };

  /** Read the trail with one of queries/trail/*.cypher. Never kept: the trail changes. */
  async trailRead<R = Record<string, unknown>>(name: TrailRead, params: Params = {}): Promise<QueryResult<R>> {
    const r = await this.call<QueryResult<R>>({ type: "trail_read", name, params });
    this.last = r as QueryResult;
    this.emit();
    return r;
  }
}

export const engine = new Engine();

/** True while Relate builds the graph from the export (a first visit); false while it opens a kept one. */
export const building = (stage: Stage["stage"]) => stage === "download" || stage === "places" || stage === "species" || stage === "indexes";

let snapshot = { stage: engine.stage, info: engine.info, error: engine.error };
const getSnapshot = () => {
  if (snapshot.stage !== engine.stage || snapshot.info !== engine.info || snapshot.error !== engine.error) {
    snapshot = { stage: engine.stage, info: engine.info, error: engine.error };
  }
  return snapshot;
};

/** Live engine status, without starting the engine: for parts that only report on it (Pip's ring). */
export function useEngineStatus() {
  return useSyncExternalStore(engine.subscribe, getSnapshot);
}

let soon = false;
/** Open the graph once the page has painted and the browser has a quiet moment: the first screen (drawn from
 *  answers computed ahead of time) comes first, and the graph builds or opens behind it. A question asked of the
 *  graph before then starts it at once. */
export function startSoon() {
  if (soon || engine.info || engine.error) return;
  soon = true;
  const go = () => void engine.start().catch(() => {});
  const idle = () => (typeof requestIdleCallback === "function" ? requestIdleCallback(go, { timeout: 1000 }) : setTimeout(go, 50));
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(idle, 0));
  else idle();
  // a tab in the background paints no frames: start anyway, a little later
  setTimeout(go, 3000);
}

/** Whether the graph is open (its info), and nothing else: a part that only needs that doesn't redraw as the graph
 *  builds. Starts the engine (soon after the first paint) on first use, as useEngine does. */
export function useEngineInfo() {
  const info = useSyncExternalStore(engine.subscribe, () => engine.info);
  useEffect(() => {
    if (!engine.info && !engine.error) startSoon();
  }, []);
  return info;
}

/** Live engine status; starts the engine (soon after the first paint) on first use. */
export function useEngine() {
  const s = useSyncExternalStore(engine.subscribe, getSnapshot);
  useEffect(() => {
    if (!engine.info && !engine.error) startSoon();
  }, []);
  return s;
}

/** Read the agent's trail with one of its queries, again whenever the trail changes. */
export function useTrail<R = Record<string, unknown>>(name: TrailRead | null, params: Params = {}, deps: unknown[] = []) {
  const { info } = useEngine();
  const version = useSyncExternalStore(engine.subscribe, () => engine.trailVersion);
  const [state, setState] = useState<{ result: QueryResult<R> | null; error: string | null }>({ result: null, error: null });
  useEffect(() => {
    if (!info || !name) return;
    let live = true;
    engine
      .trailRead<R>(name, params)
      .then((result) => live && setState({ result, error: null }))
      .catch((e: Error) => live && setState((s) => ({ result: s.result, error: e.message })));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, name, version, ...deps]);
  return state;
}

/** An answer on screen, kept there while the next one is fetched (stale while revalidate). */
export interface Answer<T> {
  /** the answer for `key`, or, while that is on its way, the last answer this view showed (null before any) */
  data: T | null;
  /** true while `data` is an earlier key's answer: the page keeps it on screen, dimmed and marked busy */
  stale: boolean;
  /** true until there is an answer for `key` */
  loading: boolean;
  error: string | null;
}

/** Fetch `load()` whenever `key` changes. A kept answer (`peek`) is drawn in the first frame; otherwise the
 *  previous answer stays until the new one arrives, so a view never goes back to placeholders once it has
 *  shown something. `key` null means "not yet" (the graph isn't open). */
export function useAnswer<T>(key: string | null, load: () => Promise<T>, peek?: () => T | undefined): Answer<T> {
  const [s, setS] = useState<{ dataKey: string | null; data: T | null; errorKey: string | null; error: string | null }>(() => {
    const v = key !== null ? peek?.() : undefined;
    return { dataKey: v !== undefined ? key : null, data: v ?? null, errorKey: null, error: null };
  });
  const loadRef = useRef(load);
  loadRef.current = load;
  // an answer computed ahead of time and then checked live (lib/verify.ts): draw again, and ask again if it changed
  const rev = useSyncExternalStore(answersRevision.subscribe, answersRevision.get, answersRevision.get);
  const hit = key !== null && s.dataKey !== key ? peek?.() : undefined;
  useEffect(() => {
    if (key === null) return;
    let live = true;
    loadRef.current().then(
      (data) => live && setS((p) => ({ ...p, dataKey: key, data })),
      (e: Error) => live && setS((p) => ({ ...p, errorKey: key, error: e.message })),
    );
    return () => {
      live = false;
    };
  }, [key, rev]);
  if (hit !== undefined) return { data: hit, stale: false, loading: false, error: null };
  const current = key !== null && s.dataKey === key;
  const failed = key !== null && s.errorKey === key;
  return { data: s.data, stale: !current && s.data !== null, loading: !current && !failed, error: failed ? s.error : null };
}

/** Run a named query whenever its inputs change; the last answer stays while the next one is fetched. */
export function useQuery<R = Record<string, unknown>>(name: QueryName | null, params: Params, deps: unknown[], before?: () => Promise<unknown>) {
  const { info } = useEngine();
  const key = info && name ? cacheKey(name, { deps }) : null;
  const a = useAnswer<QueryResult<R>>(
    key,
    () => (before ? before() : Promise.resolve()).then(() => engine.query<R>(name!, params)),
    () => (name ? engine.peek<R>(name, params) : undefined),
  );
  return { result: a.data, loading: a.loading, stale: a.stale, error: a.error };
}
