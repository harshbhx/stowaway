// The same graph as the website, built with Relate's WebAssembly build in Node, behind the same
// host interface the agent's tools use in the browser. Used by the agent tests and the MCP server.
// Loads lazily, like the worker: places, species and records first, then each capsule's routes and each
// place's GBIF evidence when first asked for.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { initSync, RelateDb } from "@relate/relate-wasm";
import type { AgentHost } from "../agent/tools";
import { QUERIES, isReadOnly, loadCore, loadRoutes, loadSeen, routesLoaded, seenLoaded, seenLoadedFor, type Core, type Exec, type RoutesFile, type SeenFile } from "./graph";
import { readPlan } from "./plan";
import { readTrail, trailWriter, type TrailOp, type TrailRead } from "./trail";
import type { Params, ProfiledResult, QueryName, QueryResult } from "./types";

export type NodeHost = AgentHost & {
  ready(): Promise<void>;
  /** keep a lookup or an answer in the agent's trail (engine/trail.ts), in this process's graph */
  trail(op: TrailOp): Promise<Record<string, unknown>>;
  trailRead<R = Record<string, unknown>>(name: TrailRead, params?: Params): Promise<QueryResult<R>>;
  /** a named query, or read Cypher, run under PROFILE: the rows, Relate's plan and the timing breakdown */
  profile<R = Record<string, unknown>>(query: QueryName | { cypher: string }, params?: Params): Promise<ProfiledResult<R>>;
};

export interface NodeHostOptions {
  /** the folder holding core.json, routes-*.json and seen.json (apps/web/public/graph) */
  graphDir: string;
  /** relate_bg.wasm from @relate/relate-wasm */
  wasmPath: string;
  onProgress?: (label: string) => void;
  /** change each routes file as it is loaded (the agent evaluation's placebo graph); the real graph when left out */
  routesTransform?: (file: RoutesFile) => RoutesFile;
}

export function nodeHost(o: NodeHostOptions): NodeHost {
  let exec: Exec | null = null;
  let write: ((op: TrailOp) => Record<string, unknown>) | null = null;
  let groups: string[] = [];
  let seenFile: SeenFile | null = null;
  const read = <T,>(name: string): T => JSON.parse(readFileSync(join(o.graphDir, name), "utf8")) as T;

  const boot = (): Exec => {
    if (exec) return exec;
    initSync({ module: readFileSync(o.wasmPath) });
    const db = new RelateDb();
    const e: Exec = (q, p) => JSON.parse(db.execute(q, p ? JSON.stringify(p) : null));
    const core = read<Core>("core.json");
    groups = core.groups;
    o.onProgress?.("Loading 79,621 first records into Relate");
    loadCore(e, core);
    exec = e;
    return e;
  };

  const run = <R,>(name: string, query: string, params: Params): QueryResult<R> => {
    const e = boot();
    const t0 = performance.now();
    const r = e(query, params);
    const ms = performance.now() - t0;
    if (r.error) throw new Error(r.error);
    return { name, query, params, rows: r.rows as R[], columns: r.columns, ms };
  };
  const profiled = <R,>(name: string, query: string, params: Params): ProfiledResult<R> => {
    if (!isReadOnly(query)) throw new Error("Only read queries can be profiled.");
    const e = boot();
    const t0 = performance.now();
    const r = e(`PROFILE ${query}`, params);
    const ms = performance.now() - t0;
    if (r.error) throw new Error(r.error);
    const got = readPlan(r);
    if (!got) throw new Error("Relate returned no plan for this statement.");
    return { name, query, params, rows: r.rows as R[], columns: r.columns, ms, ...got };
  };

  return {
    async ready() {
      boot();
    },
    async routes(asOf: number) {
      const e = boot();
      if (routesLoaded(e, asOf)) return 0;
      o.onProgress?.(`Loading the ${asOf} routes`);
      const file = read<RoutesFile>(`routes-${asOf}.json`);
      return loadRoutes(e, o.routesTransform ? o.routesTransform(file) : file, groups);
    },
    async seen(place?: number) {
      const e = boot();
      if (place === undefined ? seenLoaded(e) : seenLoadedFor(e, place)) return true;
      seenFile ??= read<SeenFile>("seen.json");
      loadSeen(e, seenFile, place === undefined ? undefined : [place]);
      return true;
    },
    async query<R = Record<string, unknown>>(name: QueryName, params: Params) {
      return run<R>(name, QUERIES[name], params);
    },
    async cypher<R = Record<string, unknown>>(text: string, params: Params = {}) {
      if (!isReadOnly(text)) throw new Error("Only read queries are allowed.");
      return run<R>("cypher", text, params);
    },
    async profile<R = Record<string, unknown>>(query: QueryName | { cypher: string }, params: Params = {}) {
      return typeof query === "string" ? profiled<R>(query, QUERIES[query], params) : profiled<R>("cypher", query.cypher, params);
    },
    async trail(op: TrailOp) {
      write ??= trailWriter(boot());
      return write(op);
    },
    async trailRead<R = Record<string, unknown>>(name: TrailRead, params: Params = {}) {
      return readTrail<R>(boot(), name, params);
    },
  };
}
