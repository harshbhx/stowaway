import { useEffect, useState, useSyncExternalStore } from "react";
import type { TrailOp, TrailRead } from "./trail";
import type { EngineInfo, FromWorker, Params, QueryName, QueryResult, Stage, ToWorker } from "./types";

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };
type DistributiveOmit<T, K extends keyof never> = T extends unknown ? Omit<T, K> : never;

class Engine {
  private worker: Worker | null = null;
  private next = 1;
  private pending = new Map<number, Pending>();
  private listeners = new Set<() => void>();
  stage: Stage = { stage: "manifest", label: "Waiting to start", pct: 0 };
  info: EngineInfo | null = null;
  error: string | null = null;
  last: QueryResult | null = null;

  private ensure(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = (e: MessageEvent<FromWorker>) => {
        const m = e.data;
        if (m.type === "progress") {
          this.stage = m.stage;
          this.emit();
          return;
        }
        const p = this.pending.get(m.id);
        if (!p) return;
        this.pending.delete(m.id);
        if (m.type === "ok") p.resolve(m.result);
        else p.reject(new Error(m.error));
      };
    }
    return this.worker;
  }

  private call<T>(msg: DistributiveOmit<ToWorker, "id">): Promise<T> {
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

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  private starting: Promise<EngineInfo> | null = null;

  /** Open the graph. Called again while it opens, or once it is open, it returns the same promise; after a
   *  failure the next call tries again. */
  start(): Promise<EngineInfo> {
    this.starting ??= this.call<EngineInfo>({ type: "init" }).then(
      (info) => {
        this.info = info;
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

  routes(asOf: number) {
    return this.call<number>({ type: "routes", asOf });
  }

  genome() {
    return this.call<boolean>({ type: "genome" });
  }

  /** Load GBIF's present-day evidence (needed by seen_in): for one place, or for every place. */
  seen(place?: number) {
    return this.call<boolean>({ type: "seen", place });
  }

  async query<R = Record<string, unknown>>(name: QueryName, params: Params): Promise<QueryResult<R>> {
    const r = await this.call<QueryResult<R>>({ type: "query", name, params });
    this.last = r as QueryResult;
    this.emit();
    return r;
  }

  async cypher<R = Record<string, unknown>>(text: string, params: Params = {}): Promise<QueryResult<R>> {
    const r = await this.call<QueryResult<R>>({ type: "cypher", text, params });
    this.last = r as QueryResult;
    this.emit();
    return r;
  }

  /** Bumped whenever the agent's trail changes, so views of it can read it again. */
  trailVersion = 0;

  /** Keep a lookup or an answer in the agent's trail, or clear the trail (engine/trail.ts). */
  trail = async (op: TrailOp): Promise<Record<string, unknown>> => {
    const r = await this.call<Record<string, unknown>>({ type: "trail", op });
    this.trailVersion++;
    this.emit();
    return r;
  };

  /** Read the trail with one of queries/trail/*.cypher. */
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

/** Live engine status; starts the engine on first use. */
export function useEngine() {
  const s = useSyncExternalStore(engine.subscribe, getSnapshot);
  useEffect(() => {
    if (!engine.info && !engine.error) engine.start().catch(() => {});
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
      .catch((e: Error) => live && setState({ result: null, error: e.message }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, name, version, ...deps]);
  return state;
}

/** Run a named query whenever its inputs change. */
export function useQuery<R = Record<string, unknown>>(name: QueryName | null, params: Params, deps: unknown[], before?: () => Promise<unknown>) {
  const { info } = useEngine();
  const [state, setState] = useState<{ result: QueryResult<R> | null; loading: boolean; error: string | null }>({
    result: null,
    loading: false,
    error: null,
  });
  useEffect(() => {
    if (!info || !name) return;
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    (before ? before() : Promise.resolve())
      .then(() => engine.query<R>(name, params))
      .then((result) => live && setState({ result, loading: false, error: null }))
      .catch((e: Error) => live && setState({ result: null, loading: false, error: e.message }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, name, ...deps]);
  return state;
}
