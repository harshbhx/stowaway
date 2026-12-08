/// <reference lib="webworker" />
// Relate runs here, in a dedicated worker, so the page never blocks and OPFS storage is allowed.
import init, { RelateDb } from "@relate/relate-wasm";
import wasmUrl from "@relate/relate-wasm/relate_bg.wasm?url";
import { QUERIES, loadCore, loadRoutes, routesLoaded, loadGenome, genomeLoaded, loadSeen, seenLoaded, seenLoadedFor, stats, isReadOnly, type Core, type Exec, type RoutesFile, type GenomeFile, type SeenFile } from "./graph";
import { readTrail, trailWriter, type TrailOp } from "./trail";
import type { EngineInfo, FromWorker, Stage, ToWorker } from "./types";

declare const self: DedicatedWorkerGlobalScope;

const BASE = `${import.meta.env.BASE_URL}graph/`;
let db: RelateDb | null = null;
let exec: Exec = () => ({ columns: [], rows: [], error: "engine not ready" });
let info: EngineInfo | null = null;
let groups: string[] = ["plants", "insects", "other"];
let ready: Promise<EngineInfo> | null = null;
// One load per capsule and one genome load, however many callers ask at once:
// two concurrent loads would create every route twice and double its weight in the score.
const routeLoads = new Map<number, Promise<number>>();
let genomeLoad: Promise<void> | null = null;
// Evidence loads run one after another, so the same place is never loaded twice.
let seenChain: Promise<unknown> = Promise.resolve();
let seenFile: Promise<SeenFile> | null = null;
// The agent's trail is written only here, by fixed statements from queries/trail/; the console stays read-only.
let writeTrail: ((op: TrailOp) => Record<string, unknown>) | null = null;

const post = (m: FromWorker) => self.postMessage(m);
const progress = (id: number, stage: Stage["stage"], label: string, pct: number) =>
  post({ id, type: "progress", stage: { stage, label, pct } });

async function json<T>(name: string): Promise<T> {
  const res = await fetch(`${BASE}${name}`);
  if (!res.ok) throw new Error(`could not fetch ${name}: ${res.status}`);
  return (await res.json()) as T;
}

async function boot(id: number): Promise<EngineInfo> {
  const t0 = performance.now();
  progress(id, "manifest", "Starting Relate in this tab", 0.01);
  await init({ module_or_path: wasmUrl });
  const manifest = await json<{ sha256: string; builtAt: string; capsules: number[]; counts: Record<string, number> }>("manifest.json");
  // bump LOADER when the browser graph changes shape, so an old cached store is not reused
  const LOADER = 4;
  const name = `opfs://stowaway-${manifest.sha256.slice(0, 16)}-v${LOADER}`;
  let storage: EngineInfo["storage"] = "browser storage (OPFS)";
  progress(id, "open", "Opening browser storage", 0.02);
  try {
    db = await RelateDb.open(name);
  } catch {
    // OPFS missing (private window, older browser) or another tab holds the store
    db = new RelateDb();
    storage = "memory";
  }
  exec = (q, p) => JSON.parse(db!.execute(q, p ? JSON.stringify(p) : null));
  let fromCache = false;
  const has = exec("MATCH (m:Meta) RETURN m.sha256 AS sha");
  if (!has.error && (has.rows[0] as { sha?: string } | undefined)?.sha === manifest.sha256) {
    fromCache = true;
    progress(id, "cached", "Graph found in browser storage", 0.95);
  } else {
    // Not a finished graph of this export: start from an empty store. A visit that left mid-build (tab closed,
    // page reloaded) can leave constraints and part of the records behind without the Meta node, and building
    // on top of that fails with ConstraintAlreadyExists on every later visit.
    db.reset();
    progress(id, "download", "Downloading 79,621 first records", 0.03);
    const core = await json<Core>("core.json");
    groups = core.groups;
    loadCore(exec, core, (label, pct) => progress(id, pct < 0.05 ? "places" : pct < 0.92 ? "species" : "indexes", label, pct));
  }
  const s = stats(exec);
  info = {
    version: "1.5.0",
    storage,
    nodes: s.nodes,
    relationships: s.relationships,
    places: manifest.counts.places,
    species: manifest.counts.species,
    records: manifest.counts.records,
    sha256: manifest.sha256,
    builtAt: manifest.builtAt,
    loadMs: performance.now() - t0,
    fromCache,
    capsules: manifest.capsules,
  };
  progress(id, "ready", "Ready", 1);
  return info;
}

function ensureRoutes(id: number, asOf: number): Promise<number> {
  if (!routeLoads.has(asOf)) routeLoads.set(asOf, loadRoutesOnce(id, asOf).catch((e) => {
    routeLoads.delete(asOf);
    throw e;
  }));
  return routeLoads.get(asOf)!;
}

async function loadRoutesOnce(id: number, asOf: number): Promise<number> {
  if (routesLoaded(exec, asOf)) return 0;
  progress(id, "routes", `Loading the ${asOf === 2023 ? "today" : asOf} routes`, 0.4);
  const file = await json<RoutesFile>(`routes-${asOf}.json`);
  const n = loadRoutes(exec, file, groups);
  const s = stats(exec);
  if (info) Object.assign(info, s);
  progress(id, "ready", "Ready", 1);
  return n;
}

function run(name: string, query: string, params: Record<string, unknown>) {
  const t0 = performance.now();
  const r = exec(query, params);
  const ms = performance.now() - t0;
  if (r.error) throw new Error(r.error);
  return { name, query, params, rows: r.rows, columns: r.columns, ms };
}

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  try {
    if (m.type === "init") {
      ready ??= boot(m.id);
      post({ id: m.id, type: "ok", result: await ready });
      return;
    }
    await (ready ??= boot(m.id));
    if (m.type === "routes") {
      post({ id: m.id, type: "ok", result: await ensureRoutes(m.id, m.asOf) });
    } else if (m.type === "genome") {
      genomeLoad ??= (async () => {
        if (!genomeLoaded(exec)) loadGenome(exec, await json<GenomeFile>("genome.json"));
      })().catch((e) => {
        genomeLoad = null;
        throw e;
      });
      await genomeLoad;
      post({ id: m.id, type: "ok", result: true });
    } else if (m.type === "seen") {
      const place = m.place;
      const job = seenChain.then(async () => {
        if (place === undefined ? seenLoaded(exec) : seenLoadedFor(exec, place)) return;
        seenFile ??= json<SeenFile>("seen.json").catch((e) => {
          seenFile = null;
          throw e;
        });
        loadSeen(exec, await seenFile, place === undefined ? undefined : [place]);
        if (info) Object.assign(info, stats(exec));
      });
      seenChain = job.catch(() => {});
      await job;
      post({ id: m.id, type: "ok", result: true });
    } else if (m.type === "query") {
      post({ id: m.id, type: "ok", result: run(m.name, QUERIES[m.name], m.params) });
    } else if (m.type === "cypher") {
      if (!isReadOnly(m.text)) throw new Error("The console runs read queries only. Writes are refused so the graph stays as published.");
      post({ id: m.id, type: "ok", result: run("console", m.text, m.params) });
    } else if (m.type === "trail") {
      writeTrail ??= trailWriter(exec);
      post({ id: m.id, type: "ok", result: writeTrail(m.op) });
    } else if (m.type === "trail_read") {
      post({ id: m.id, type: "ok", result: readTrail(exec, m.name, m.params) });
    }
  } catch (err) {
    post({ id: m.id, type: "error", error: err instanceof Error ? err.message : String(err) });
  }
};
