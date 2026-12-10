/// <reference lib="webworker" />
// Relate runs here, in a dedicated worker, so the page never blocks and OPFS storage is allowed.
import init, { RelateDb } from "@relate/relate-wasm";
import wasmUrl from "@relate/relate-wasm/relate_bg.wasm?url";
import { QUERIES, loadCore, loadRoutes, routeBatches, must, routesLoaded, loadGenome, genomeLoaded, loadSeen, seenLoaded, seenLoadedFor, stats, isReadOnly, type Core, type Exec, type RoutesFile, type GenomeFile, type SeenFile } from "./graph";
import { readPlan } from "./plan";
import { openWithRetry } from "./openRetry";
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
// Today's routes, fetched during a first visit's build (the network is idle while the graph is built), so the
// first list after "Graph ready" waits only for loading them, not for the download too.
const routeFiles = new Map<number, Promise<RoutesFile>>();
let genomeLoad: Promise<void> | null = null;
// Evidence loads run one after another, so the same place is never loaded twice.
let seenChain: Promise<unknown> = Promise.resolve();
let seenFile: Promise<SeenFile> | null = null;
// The agent's trail is written only here, by fixed statements from queries/trail/; the console stays read-only.
let writeTrail: ((op: TrailOp) => Record<string, unknown>) | null = null;

const post = (m: FromWorker) => self.postMessage(m);
/** Why this tab builds its own graph although the browser keeps one, told with every step of the build. */
let note: string | undefined;
const progress = (id: number, stage: Stage["stage"], label: string, pct: number) =>
  post({ id, type: "progress", stage: { stage, label, pct, note } });

async function json<T>(name: string): Promise<T> {
  const res = await fetch(`${BASE}${name}`);
  if (!res.ok) throw new Error(`could not fetch ${name}: ${res.status}`);
  return (await res.json()) as T;
}

/** A download read as it arrives, so the first visit can show how far along it is. `seen` is told the bytes
 *  so far after every chunk. The body is passed on untouched, so the wasm still compiles while it streams. */
async function counted(url: string, seen: (bytes: number) => void, signal?: AbortSignal): Promise<Response> {
  // low priority: a page's precomputed answers (a few kB) go first
  const res = await fetch(url, { signal, priority: "low" } as RequestInit);
  if (!res.ok) throw new Error(`could not fetch ${url.split("/").pop()}: ${res.status}`);
  if (!res.body) return res;
  let got = 0;
  const body = res.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, out) {
      got += chunk.byteLength;
      seen(got);
      out.enqueue(chunk);
    },
  }));
  return new Response(body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/octet-stream" } });
}

const MB = (n: number) => (n / 1e6).toFixed(1);

async function boot(id: number, kept = false): Promise<EngineInfo> {
  const t0 = performance.now();
  progress(id, "manifest", "Starting Relate in this tab", 0.01);
  // A first visit downloads Relate (the wasm) and the first records. Both start at once; if the browser already
  // keeps the graph, the records download is dropped as soon as that is known. Until the graph is built, the
  // bar counts their bytes: the first 45% of the bar is the two downloads, the rest is building the graph.
  const WASM = __WASM_BYTES__ || 7.4e6;
  const CORE = __CORE_BYTES__ || 2.7e6;
  let gotWasm = 0;
  let gotCore = 0;
  let needCore = false;
  let last = 0; // when the bar was last told
  let floor = 0; // how far the bar has got: a later step never moves it back
  // A first visit is assumed until the store says otherwise: both downloads count toward the bar together.
  // Nothing is said for the first 250 ms, so a reopen (Relate from the browser's cache) never claims to download.
  const tell = () => {
    const now = performance.now();
    if (now - last < 90 || now - t0 < 250) return;
    last = now;
    const total = WASM + CORE;
    const f = Math.min(0.99, (gotWasm + gotCore) / total);
    const label = `(${MB(gotWasm + gotCore)} of ${MB(total)} MB)`;
    if (needCore) progress(id, "download", `Downloading the first records ${label}`, (floor = Math.max(floor, 0.03 + 0.42 * f)));
    else if (gotWasm < WASM) progress(id, "manifest", `Downloading Relate and the records ${label}`, (floor = Math.max(floor, 0.01 + 0.44 * f)));
  };
  const stop = new AbortController();
  const coreFile = counted(`${BASE}core.json`, (b) => ((gotCore = b), tell()), stop.signal).then((r) => r.text());
  coreFile.catch(() => undefined); // dropped when the graph is already kept
  await init({ module_or_path: counted(wasmUrl, (b) => ((gotWasm = b), tell())).then((r) => new Response(r.body, { headers: { "content-type": "application/wasm" } })) });
  gotWasm = WASM;
  const manifest = await json<{ sha256: string; builtAt: string; capsules: number[]; counts: Record<string, number> }>("manifest.json");
  // bump LOADER when the browser graph changes shape, so an old cached store is not reused
  const LOADER = 4;
  const name = `opfs://stowaway-${manifest.sha256.slice(0, 16)}-v${LOADER}`;
  let storage: EngineInfo["storage"] = "browser storage (OPFS)";
  progress(id, "open", "Opening browser storage", Math.max(0.02, floor));
  // A reload can start before the page it replaces has let go of the store. When this browser has kept the graph
  // before, wait a moment for it (up to 3 s) rather than building the whole graph again in memory.
  // Opening browser storage normally takes well under a second. A browser can leave it hanging (a handle from an
  // earlier page that was never let go), and then the open never settles: give it a time limit, after which this tab
  // builds its own copy in memory instead of waiting for ever.
  const OPEN_LIMIT_MS = 10_000;
  let stalled = false;
  for (let tries = 0; ; tries++) {
    try {
      const opening = openWithRetry(() => RelateDb.open(name));
      const timer = new Promise<"stalled">((go) => setTimeout(() => go("stalled"), OPEN_LIMIT_MS));
      const got = await Promise.race([opening, timer]);
      if (got === "stalled") {
        stalled = true;
        // if it opens after all, let it go again so it doesn't hold the store
        opening.then((late) => late.free()).catch(() => undefined);
        throw new Error(`browser storage did not open within ${OPEN_LIMIT_MS / 1000} s`);
      }
      db = got;
      break;
    } catch (err) {
      if (kept && !stalled && tries < 12) {
        await new Promise((go) => setTimeout(go, 250));
        continue;
      }
      // OPFS missing (private window, older browser) or another tab holds the store (one that can't share it:
      // engine/share.ts). Say so plainly, in the console and on the page, then build a copy in memory.
      const why = err instanceof Error ? err.message : String(err);
      console.warn(`STOWAWAY: could not open the graph kept in browser storage (${why}); building a copy in memory for this tab`);
      if (stalled) note = "Browser storage didn't answer, so this tab builds its own copy of the graph. It is gone when the tab closes.";
      else if (kept) note = "The graph this browser keeps is open in another tab, so this tab builds its own copy. It is gone when the tab closes.";
      progress(id, "open", stalled ? "Browser storage didn't answer" : kept ? "The kept graph is open in another tab" : "Browser storage is unavailable", Math.max(0.02, floor));
      db = new RelateDb();
      storage = "memory";
      break;
    }
  }
  exec = (q, p) => JSON.parse(db!.execute(q, p ? JSON.stringify(p) : null));
  let fromCache = false;
  const has = exec("MATCH (m:Meta) RETURN m.sha256 AS sha");
  if (!has.error && (has.rows[0] as { sha?: string } | undefined)?.sha === manifest.sha256) {
    fromCache = true;
    stop.abort();
    progress(id, "cached", "Graph found in browser storage", 0.95);
  } else {
    // Not a finished graph of this export: start from an empty store. A visit that left mid-build (tab closed,
    // page reloaded) can leave constraints and part of the records behind without the Meta node, and building
    // on top of that fails with ConstraintAlreadyExists on every later visit.
    db.reset();
    needCore = true;
    last = 0;
    tell();
    const core = JSON.parse(await coreFile) as Core;
    groups = core.groups;
    // The network is idle while the graph is built: fetch what the first page asks for next (today's routes and
    // GBIF's evidence), then let the worker turn once so the requests go out before the build holds it.
    const today = json<RoutesFile>("routes-2023.json");
    today.catch(() => undefined); // fetched again when needed
    routeFiles.set(2023, today);
    seenFile ??= json<SeenFile>("seen.json").catch((e) => {
      seenFile = null;
      throw e;
    });
    seenFile.catch(() => undefined);
    await new Promise((go) => setTimeout(go, 0));
    // building the graph is the next 43% of the bar
    loadCore(exec, core, (label, pct) => progress(id, pct < 0.05 ? "places" : pct < 0.92 ? "species" : "indexes", label, Math.max(floor, 0.45 + 0.43 * pct)));
    // Then today's routes, which nearly every page asks for first. Loading them here keeps one bar and one wait, so
    // "Graph ready" means the first list can be ranked at once. If they fail, a page loads them when it asks.
    try {
      const early = routeFiles.get(2023);
      routeFiles.delete(2023);
      const file = (await early?.catch(() => null)) ?? (await json<RoutesFile>("routes-2023.json"));
      loadRoutes(exec, file, groups, (done, of) => progress(id, "indexes", `Loading today's routes (${done.toLocaleString("en")} of ${of.toLocaleString("en")})`, 0.88 + 0.11 * (done / of)));
    } catch {
      // loaded on demand instead
    }
  }
  // the graph's size is counted when a page asks for it (the engine room), not here: counting walks the whole
  // graph, and the first page's answer shouldn't wait for it
  info = {
    version: "1.5.0",
    storage,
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

function ensureRoutes(asOf: number): Promise<number> {
  if (!routeLoads.has(asOf)) routeLoads.set(asOf, loadRoutesOnce(asOf).catch((e) => {
    routeLoads.delete(asOf);
    throw e;
  }));
  return routeLoads.get(asOf)!;
}

/** Let the worker take the next message: a page's question asked during a load runs between two batches. */
const pause = () => new Promise((go) => setTimeout(go, 0));

/** A capsule's routes, after the graph is open. Nothing is said about it here: the page side knows whether a page
 *  is waiting on them (engine/client.ts) or they are loading in the background. */
async function loadRoutesOnce(asOf: number): Promise<number> {
  if (routesLoaded(exec, asOf)) return 0;
  const early = routeFiles.get(asOf);
  routeFiles.delete(asOf);
  const file = (await early?.catch(() => null)) ?? (await json<RoutesFile>(`routes-${asOf}.json`));
  for (const [q, p] of routeBatches(file, groups)) {
    await pause();
    must(exec, q, p);
  }
  return file.routes.length;
}

function run(name: string, query: string, params: Record<string, unknown>, profile = false) {
  // Only a read is ever profiled: PROFILE runs the statement. The plan comes back beside the rows, from the same run.
  if (profile && !isReadOnly(query)) throw new Error("Only read queries can be profiled.");
  const t0 = performance.now();
  const r = exec(profile ? `PROFILE ${query}` : query, params);
  const ms = performance.now() - t0;
  if (r.error) throw new Error(r.error);
  const out = { name, query, params, rows: r.rows, columns: r.columns, ms };
  if (!profile) return out;
  const got = readPlan(r);
  if (!got) throw new Error("Relate returned no plan for this statement.");
  return { ...out, ...got };
}

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  try {
    if (m.type === "init") {
      ready ??= boot(m.id, m.kept);
      post({ id: m.id, type: "ok", result: await ready });
      return;
    }
    await (ready ??= boot(m.id));
    if (m.type === "routes") {
      post({ id: m.id, type: "ok", result: await ensureRoutes(m.asOf) });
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
      });
      seenChain = job.catch(() => {});
      await job;
      post({ id: m.id, type: "ok", result: true });
    } else if (m.type === "query") {
      post({ id: m.id, type: "ok", result: run(m.name, QUERIES[m.name], m.params, m.profile) });
    } else if (m.type === "cypher") {
      if (!isReadOnly(m.text)) throw new Error("The console runs read queries only. Writes are refused so the graph stays as published.");
      post({ id: m.id, type: "ok", result: run("console", m.text, m.params, m.profile) });
    } else if (m.type === "trail") {
      writeTrail ??= trailWriter(exec);
      post({ id: m.id, type: "ok", result: writeTrail(m.op) });
    } else if (m.type === "stats") {
      post({ id: m.id, type: "ok", result: stats(exec) });
    } else if (m.type === "trail_read") {
      post({ id: m.id, type: "ok", result: readTrail(exec, m.name, m.params) });
    }
  } catch (err) {
    post({ id: m.id, type: "error", error: err instanceof Error ? err.message : String(err) });
  }
};
