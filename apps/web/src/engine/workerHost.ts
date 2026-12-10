// The graph in a worker thread, so a query that runs too long can be stopped. Relate's WebAssembly build can't
// interrupt a running statement (relatedb/relate#1393), and in one thread a heavy query, say
// MATCH (a)-[*1..6]-(b) RETURN count(*), would block every later call for good. Here each call has a time limit;
// when one runs over, the worker is ended, the call fails with advice on narrowing the query, and a fresh worker
// loads the graph again at once. Used by the MCP server (src/mcp/main.ts). What the worker held in memory is lost
// on a restart: the routes and GBIF evidence reload when next asked for, the agent's trail starts again.
import { parentPort, Worker } from "node:worker_threads";
import { nodeHost, type NodeHost, type NodeHostOptions } from "./nodeHost";

export type HostMethod = "ready" | "routes" | "seen" | "query" | "cypher" | "profile" | "trail" | "trailRead";
export interface HostCall {
  id: number;
  method: HostMethod;
  args: unknown[];
}
/** `started` says the worker has begun a call: its time limit runs from then, not from when it was queued. */
export type HostReply = { id: number; ok: true; value: unknown } | { id: number; ok: false; error: string } | { started: number } | { progress: string };

/** What the worker is started with: where the graph and Relate's WebAssembly are. */
export type HostWorkerData = Pick<NodeHostOptions, "graphDir" | "wasmPath">;

/** The worker's side: a nodeHost answering the calls the main thread posts, in order. */
export function serveHost(data: HostWorkerData, port = parentPort): void {
  if (!port) throw new Error("serveHost runs in a worker thread");
  const host = nodeHost({ ...data, onProgress: (label) => port.postMessage({ progress: label } satisfies HostReply) });
  port.on("message", async (c: HostCall) => {
    port.postMessage({ started: c.id } satisfies HostReply);
    try {
      const fn = host[c.method] as (...a: unknown[]) => Promise<unknown>;
      port.postMessage({ id: c.id, ok: true, value: await fn(...c.args) } satisfies HostReply);
    } catch (e) {
      port.postMessage({ id: c.id, ok: false, error: e instanceof Error ? e.message : String(e) } satisfies HostReply);
    }
  });
}

/** A call that ran over its time limit and was stopped. */
export class HostTimeout extends Error {}

const took = (ms: number) => (ms < 1000 ? `${ms} ms` : `${Math.round(ms / 1000)} s`);

export const timeoutMessage = (ms: number) =>
  `Stopped after ${took(ms)}. Relate can't interrupt a running query, so the graph was restarted; the next call reloads it in a few seconds. ` +
  "Narrow the query: start from a node found by id or name, bound variable-length patterns (for example [:ROUTE*1..2]) and add a LIMIT.";

export interface WorkerHostOptions {
  /** the script the worker runs; it must call serveHost (the MCP server passes its own file) */
  file: string | URL;
  workerData: unknown;
  /** a query, list or trail call running longer than this is stopped, in ms */
  queryTimeoutMs: number;
  /** loading the graph, a capsule's routes or the GBIF evidence, in ms */
  loadTimeoutMs?: number;
  onProgress?: (label: string) => void;
  /** after a worker was ended, with why */
  onRestart?: (why: string) => void;
}

export function workerHost(o: WorkerHostOptions): NodeHost {
  const loadMs = o.loadTimeoutMs ?? 180_000;
  let worker: Worker | null = null;
  let seq = 0;
  type Pending = { method: HostMethod; ms: number; resolve: (v: unknown) => void; reject: (e: Error) => void; timer?: ReturnType<typeof setTimeout> };
  const pending = new Map<number, Pending>();

  const start = (): Worker => {
    const w = new Worker(o.file, { workerData: o.workerData });
    w.unref();
    w.on("message", (m: HostReply) => {
      if ("progress" in m) return o.onProgress?.(m.progress);
      if ("started" in m) return startClock(m.started);
      const p = pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      clearTimeout(p.timer);
      if (m.ok) p.resolve(m.value);
      else p.reject(new Error(m.error));
    });
    // a worker that fails or stops on its own isn't reloaded here (that could loop); the next call starts one
    w.on("error", (e: Error) => worker === w && restart(`the graph worker failed: ${e.message}`, false));
    w.on("exit", (code) => worker === w && restart(`the graph worker stopped (exit code ${code})`, false));
    return w;
  };

  /** The worker began call `id`: stop it if it runs past its limit. */
  const startClock = (id: number) => {
    const p = pending.get(id);
    if (!p) return;
    p.timer = setTimeout(() => {
      if (!pending.delete(id)) return;
      p.reject(new HostTimeout(timeoutMessage(p.ms)));
      restart(`a ${p.method} call ran longer than ${took(p.ms)}`, true);
    }, p.ms);
  };

  const call = <T,>(method: HostMethod, args: unknown[], ms: number): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      worker ??= start();
      const id = ++seq;
      pending.set(id, { method, ms, resolve: resolve as (v: unknown) => void, reject });
      worker.postMessage({ id, method, args } satisfies HostCall);
    });

  /** End the worker and fail what was waiting on it; after a timeout, start loading the graph in a fresh one. */
  function restart(why: string, reload: boolean): void {
    const old = worker;
    worker = null;
    for (const p of pending.values()) {
      clearTimeout(p.timer);
      p.reject(new Error(`The graph was restarted (${why}); try again.`));
    }
    pending.clear();
    if (old) {
      old.removeAllListeners();
      void old.terminate();
    }
    o.onRestart?.(why);
    if (reload) call("ready", [], loadMs).catch(() => {});
  }

  const q = o.queryTimeoutMs;
  return {
    ready: () => call<void>("ready", [], loadMs),
    routes: (asOf: number) => call("routes", [asOf], loadMs),
    seen: (place?: number) => call("seen", place === undefined ? [] : [place], loadMs),
    query: (name, params) => call("query", [name, params], q),
    cypher: (text, params = {}) => call("cypher", [text, params], q),
    profile: (query, params = {}) => call("profile", [query, params], q),
    trail: (op) => call("trail", [op], q),
    trailRead: (name, params = {}) => call("trailRead", [name, params], q),
  } as NodeHost;
}
