// The arrivals test, end to end: cut and blind the data, build the graphs and tables, check nothing names a real
// species or place, run the arms within the budget (or the scripted fake model in a dry run), grade against what
// really arrived in 2001-2010, and write the results. apps/web/scripts/arrivals-eval.mts reads the command line.
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Exec } from "../../engine/graph";
import { ApiError, anthropicClient, checkKey, PRICES, PRICES_AS_OF, priceOf, type Message, type ModelClient } from "../model";
import { PLACEBO_SEED, shuffleRoutes } from "../placebo";
import { blindData, CODE_SEED, CUTOFF, makeCodeBook, readCore, readRoutes } from "./blind";
import { fakeArrivalsClient } from "./fake";
import { parity } from "./parity";
import { ARRIVAL_COLUMNS, flatTables } from "./flat";
import { gradePicks, picksOf, truthFor } from "./grade";
import { buildGraph, GRAPH_TOOLS, likelyNext } from "./graph";
import { ALL_ARMS, N, questionFor, runAll, systemFor, toolsFor, type Arm } from "./harness";
import { findLeaks, nameIndex } from "./leak";
import { combinedTables, findRuns, pairs, summarise, writeRun, type Checks, type GradedTask, type Reference, type RunFile, type RunMeta } from "./report";

export interface ArrivalsOptions {
  webDir: string;
  dryRun: boolean;
  checkKey: boolean;
  model: string;
  maxTokens: number;
  maxUsd: number;
  taskCapUsd: number | null;
  limit: number | null;
  only: string[] | null;
  arms: Arm[];
  reps: number;
  concurrency: number;
  timeoutMs: number;
  out: string | null;
  key: string | undefined;
  command: string;
  log: (line: string) => void;
  /** the dry-run test reads every message as sent */
  onMessages?: (m: Message[]) => void;
}

export const PLAN_FILE = "results/arrivals-2026-12-11/PLAN.md";

function git(dir: string): string {
  try {
    const sha = execSync("git rev-parse --short HEAD", { cwd: dir, encoding: "utf8" }).trim();
    const dirty = execSync("git status --porcelain", { cwd: dir, encoding: "utf8" }).trim() ? "+uncommitted changes" : "";
    return `${sha}${dirty}`;
  } catch {
    return "unknown";
  }
}

/** The default cap for one arm on one place: 0.06 x the model's output price per million tokens ($0.60 on Sonnet). */
export const defaultTaskCap = (model: string) => 0.06 * priceOf(model).output;

interface Scorecard {
  prereg: { sha256: string };
  years: Record<string, { places: { id: number; name: string }[]; chance_per_100: number; methods: Record<string, { p20: number; p100: number; hits20: number; hits100: number; places: number }> }>;
}

export function reference(root: string): { ref: Reference; placeIds: number[] } {
  const sc = JSON.parse(readFileSync(join(root, "results", "scorecard.json"), "utf8")) as Scorecard;
  const y = sc.years[String(CUTOFF)];
  const m = (k: string) => ({ p100: y.methods[k].p100, p20: y.methods[k].p20, hits100: y.methods[k].hits100, hits20: y.methods[k].hits20 });
  return {
    ref: { source: `results/scorecard.json, years.${CUTOFF} (docs/PREREG.md SHA-256 ${sc.prereg.sha256.slice(0, 12)}…)`, places: y.places.length, graph: m("graph"), neighbour: m("neighbour"), size: m("size"), chance_per_100: y.chance_per_100 },
    placeIds: y.places.map((p) => p.id),
  };
}

function maxYear(exec: Exec): number | null {
  const r = exec("MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS y", null);
  if (r.error) throw new Error(r.error);
  return (r.rows[0]?.y as number) ?? null;
}

function graphKeys(exec: Exec): string[] {
  const out: string[] = [];
  for (const [what, query] of [
    ["node", "MATCH (n) RETURN DISTINCT labels(n) AS l, keys(n) AS k"],
    ["rel", "MATCH ()-[r]->() RETURN DISTINCT type(r) AS l, keys(r) AS k"],
  ] as const) {
    const r = exec(query, null);
    if (r.error) throw new Error(r.error);
    const seen = new Set<string>();
    for (const row of r.rows) {
      const label = Array.isArray(row.l) ? (row.l as string[]).join(":") : String(row.l);
      const s = `${what === "node" ? `(:${label})` : `[:${label}]`} {${[...(row.k as string[])].sort().join(", ")}}`;
      if (!seen.has(s)) {
        seen.add(s);
        out.push(s);
      }
    }
  }
  return out.sort();
}

/** The keys the blinded graph may carry: anything else is a bug that could leak. */
export const ALLOWED_KEYS = new Set(["(:Place) {code, continent, subregion}", "(:Species) {code, group}", "[:RECORDED_IN] {year}", "[:ROUTE] {eligible, group, moved, q}"]);

export async function main(o: ArrivalsOptions): Promise<number> {
  const root = join(o.webDir, "..", "..");
  const graphDir = join(o.webDir, "public", "graph");
  const core = readCore(graphDir);
  const routes = readRoutes(graphDir, CUTOFF);
  const book = makeCodeBook(core);
  const data = blindData(core, routes, book);
  const placeboData = o.arms.includes("placebo") ? blindData(core, shuffleRoutes(routes, core.regions.length), book) : null;
  const { ref, placeIds } = reference(root);
  const idToIndex = new Map(core.regions.map((r, i) => [r[0], i]));
  const placeCodes = placeIds.map((id) => {
    const c = book.placeCode.get(idToIndex.get(id)!);
    if (!c) throw new Error(`test place ${id} has no record by ${CUTOFF}`);
    return c;
  });
  const byCode = new Map(data.places.map((p) => [p.code, p]));
  let questions = placeCodes.map((c) => questionFor(byCode.get(c)!));
  if (o.only) {
    const unknown = o.only.filter((id) => !questions.some((q) => q.id === id));
    if (unknown.length) throw new Error(`no test place ${unknown.join(", ")}`);
    questions = questions.filter((q) => o.only!.includes(q.id));
  }
  if (o.limit !== null) questions = questions.slice(0, o.limit);
  priceOf(o.model);
  const taskCap = o.taskCapUsd ?? defaultTaskCap(o.model);

  // the name layer, before anything is sent: prompts, tool descriptions and questions
  const labels = [...new Set(data.places.flatMap((p) => [p.subregion, p.continent])), ...core.groups];
  const names = nameIndex(core, labels);
  const flat = o.arms.includes("flat") ? flatTables(data) : null;
  const preflight = new Set<string>();
  for (const arm of ALL_ARMS) {
    for (const l of findLeaks(systemFor(arm), names)) preflight.add(`system(${arm}): ${l}`);
    for (const l of findLeaks(JSON.stringify(toolsFor(arm, flat ?? flatTables(data))), names)) preflight.add(`tools(${arm}): ${l}`);
  }
  for (const q of questions) for (const l of findLeaks(`${q.question}\n${q.format}`, names)) preflight.add(`question ${q.id}: ${l}`);
  if (preflight.size) {
    o.log(`Stopped before the run: real names in what the model would see: ${[...preflight].join("; ")}`);
    return 5;
  }

  let client: ModelClient;
  let keyCheckUsd = 0;
  if (o.dryRun) {
    client = fakeArrivalsClient();
  } else {
    if (!o.key) {
      o.log("ANTHROPIC_API_KEY is not set. Set it in the environment (it is read only from there and never printed), or use --dry-run.");
      return 2;
    }
    client = anthropicClient(o.key);
    o.log(`Checking the key with one tiny call to ${o.model}…`);
    try {
      keyCheckUsd = await checkKey(client, o.model);
    } catch (e) {
      o.log(e instanceof ApiError ? e.message : `The key check failed: ${(e as Error).message}`);
      return 3;
    }
    o.log(`The key works ($${keyCheckUsd.toFixed(5)}).`);
    if (o.checkKey) return 0;
  }

  const t0 = performance.now();
  const wasmPath = createRequire(join(o.webDir, "package.json")).resolve("@relate/relate-wasm/relate_bg.wasm");
  // the real coded graph is always built: it gives STOWAWAY's own list for the overlap column and the parity check
  const graph = buildGraph(data, wasmPath);
  const placebo = placeboData ? buildGraph(placeboData, wasmPath) : null;
  o.log(`Ready in ${((performance.now() - t0) / 1000).toFixed(1)} s: ${questions.length} places × ${o.arms.join(", ")} × ${o.reps} run(s), ${N} picks each, budget $${o.maxUsd} ($${taskCap.toFixed(3)} per place per arm).`);

  let scanned = 0;
  const onMessages = (m: Message[]) => {
    for (const msg of m) if (typeof msg.content !== "string") scanned += msg.content.filter((b) => b.type === "tool_result").length;
    o.onMessages?.(m);
  };
  const run = await runAll({
    client,
    model: o.model,
    maxTokens: o.maxTokens,
    graph: o.arms.includes("graph") ? graph : null,
    placebo,
    flat,
    names,
    taskCapUsd: taskCap,
    timeoutMs: o.timeoutMs,
    questions,
    arms: o.arms,
    reps: o.reps,
    maxUsd: o.dryRun ? Number.MAX_SAFE_INTEGER : o.maxUsd,
    spentBefore: keyCheckUsd,
    concurrency: o.concurrency,
    log: o.log,
    onMessages,
  });

  // grading, after every answer is in
  const codes = questions.map((q) => q.id);
  const truth = truthFor(core, book, codes);
  const known = (c: string) => book.speciesIndex.has(c);
  const lists = new Map(codes.map((c) => [c, likelyNext(graph, c, N).map((r) => String(r.species))]));
  const listGrades = new Map(codes.map((c) => [c, gradePicks(lists.get(c)!, c, truth, known, N)]));
  const tasks: GradedTask[] = run.results.map(({ transcript: _t, ...r }) => {
    const scored = !["timeout", "error", "skipped"].includes(r.status);
    const picks = picksOf(r.answer_line);
    const g = scored ? gradePicks(picks, r.id, truth, known, N) : null;
    const list = new Set(lists.get(r.id)!);
    const top = picks.slice(0, N);
    return { ...r, grade: g, overlap_with_list: scored ? top.filter((s) => list.has(s)).length / N : null };
  });
  const listHits = [...listGrades.values()].reduce((a, g) => a + g.hits, 0);
  const listHits20 = [...listGrades.values()].reduce((a, g) => a + g.hits20, 0);
  const allPlaces = questions.length === placeIds.length;
  o.log("Checking the coded graph against the site's own sealed 2000 watch list…");
  const testIds = placeIds.filter((id) => codes.includes(book.placeCode.get(idToIndex.get(id)!)!));
  const par = await parity({ graphDir, wasmPath, core, book, graph, placeIds: testIds, truth, n: N });
  const parityOk = par.ok && (!allPlaces || (par.real_hits === ref.graph.hits100 && par.real_hits20 === ref.graph.hits20));

  const checks: Checks = {
    max_year_graph: maxYear(graph),
    max_year_placebo: placebo ? maxYear(placebo) : null,
    max_year_flat: flat ? Math.max(...flat.first_records.map((r) => r.year as number)) : null,
    records: data.records.length,
    species: data.species.length,
    places: data.places.length,
    routes: data.routes.length,
    routes_as_of: routes.asOf,
    routes_learned: (() => {
      const c = core.capsules.find((x) => x.year === CUTOFF)!;
      return `${c.routesFrom}–${c.routesUntil}`;
    })(),
    graph_keys: graphKeys(graph),
    flat_columns: ARRIVAL_COLUMNS,
    preflight_leaks: [],
    tool_results_scanned: scanned,
    sealed_recomputed: { hits100: listHits, hits20: listHits20 },
    parity: { ...par, ok: parityOk },
  };

  const summary = summarise(tasks, o.arms, N);
  const planPath = join(root, PLAN_FILE);
  const plan = { file: PLAN_FILE, sha256: existsSync(planPath) ? createHash("sha256").update(readFileSync(planPath)).digest("hex") : null };
  const meta: RunMeta = {
    date: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
    dry_run: o.dryRun,
    model: o.model,
    max_tokens: o.maxTokens,
    reps: o.reps,
    arms: o.arms,
    n: N,
    places: questions.length,
    commit: git(o.webDir),
    max_usd: o.maxUsd,
    task_cap_usd: taskCap,
    key_check_usd: keyCheckUsd,
    prices: { [o.model]: PRICES[o.model], per: "USD per million tokens", as_of: PRICES_AS_OF },
    code_seed: CODE_SEED,
    placebo_seed: o.arms.includes("placebo") ? PLACEBO_SEED : undefined,
    plan,
    command: o.command,
  };
  const file: RunFile = {
    meta,
    reference: ref,
    checks,
    places: codes.map((c) => ({ code: c, continent: byCode.get(c)!.continent, subregion: byCode.get(c)!.subregion, arrived: truth.arrived.get(c)!.size, list_hits: listGrades.get(c)!.hits, list_hits20: listGrades.get(c)!.hits20 })),
    summary,
    pairs: pairs(tasks, o.arms, N, new Map([...listGrades].map(([c, g]) => [c, g.hits]))),
    tasks,
    stopped: run.stopped,
  };
  const out = o.out ?? (o.dryRun ? join(tmpdir(), "stowaway-arrivals-dry-run") : join(root, "results", "arrivals-2026-12-11", o.model));
  const w = writeRun(
    out,
    file,
    run.results.map((r) => ({ id: r.id, arm: r.arm, rep: r.rep, transcript: r.transcript })),
  );
  o.log(`\n${summary.map((s) => `${s.arm} ${s.per100.toFixed(2)} per 100 (${s.hits} hits, ${s.places_scored} places)`).join(", ")} · $${run.spent.toFixed(4)} spent${o.dryRun ? " (fake usage)" : ""}`);
  o.log(`STOWAWAY's list on the coded graph: ${listHits} hits in the top ${N}, ${listHits20} in the top 20; the site's sealed list graded here: ${par.real_hits}, ${par.real_hits20} (scorecard: ${ref.graph.hits100}, ${ref.graph.hits20}). Parity ${parityOk ? "OK" : "FAILED"}: ${par.same_scores}/${par.places} places with identical ranked scores, ${par.same_species} with identical species, ${par.differ_only_in_ties} differing only in ties at the cut.`);
  if (!o.dryRun && !parityOk) o.log(`Warning: the parity check failed: ${par.details.join("; ")}`);
  o.log(`Wrote ${w.md}\n      ${w.json}\n      ${w.transcripts}`);
  if (run.stopped) o.log(`Stopped early: ${run.stopped}`);

  if (o.dryRun) {
    const bad: string[] = [];
    const keysOk = checks.graph_keys.every((k) => ALLOWED_KEYS.has(k));
    if (!keysOk) bad.push(`graph keys ${checks.graph_keys.join("; ")}`);
    if ((checks.max_year_graph ?? 0) > CUTOFF || (checks.max_year_placebo ?? 0) > CUTOFF || (checks.max_year_flat ?? 0) > CUTOFF) bad.push("a record after the cutoff");
    if (!parityOk) bad.push(`parity with the site's sealed list: ${par.details.join("; ")}; real list ${par.real_hits}/${par.real_hits20}, scorecard ${ref.graph.hits100}/${ref.graph.hits20}`);
    for (const t of tasks) {
      if (t.status !== "answered" && !(t.arm === "none" && t.status === "no_answer")) bad.push(`${t.arm} ${t.id}: ${t.status} ${t.error ?? ""}`);
      if (t.arm !== "none" && t.tool_calls.some((c) => !c.ok)) bad.push(`${t.arm} ${t.id}: a tool failed (${t.tool_calls.find((c) => !c.ok)?.error})`);
      if (t.arm === "graph" && (t.grade?.hits !== listGrades.get(t.id)!.hits || t.overlap_with_list !== 1)) bad.push(`graph ${t.id}: ${t.grade?.hits} hits, the list ${listGrades.get(t.id)!.hits}`);
      if (t.arm === "none" && (t.grade?.hits ?? 0) > 0) bad.push(`none ${t.id} hit`);
    }
    if (o.arms.includes("graph") && o.arms.includes("placebo")) {
      const g = tasks.filter((t) => t.arm === "graph");
      const same = g.filter((t) => {
        const p = run.results.find((r) => r.arm === "placebo" && r.id === t.id);
        return p && p.answer_line === t.answer_line;
      }).length;
      o.log(`Placebo check: likely_next gave the same list on the placebo graph for ${same} of ${g.length} places.`);
      if (same === g.length) bad.push("the placebo graph ranked exactly like the real one");
    }
    if (bad.length) {
      o.log(`Dry run FAILED: ${bad.slice(0, 10).join("; ")}${bad.length > 10 ? ` (and ${bad.length - 10} more)` : ""}`);
      return 1;
    }
    o.log(`Dry run OK: ${scanned} tool results scanned with no real name, every record ≤ ${CUTOFF}, the coded graph matched the site's sealed list, the graph arm's oracle scored that list exactly, the none arm scored 0.`);
  }
  return run.stopped && !run.stopped.startsWith("not run") ? 4 : 0;
}

/** --report DIR: the combined tables of every real run under DIR, written to DIR/TABLES.md. */
export function combine(dir: string, log: (l: string) => void): number {
  const runs = findRuns(dir);
  if (!runs.length) {
    log(`no runs under ${dir}`);
    return 1;
  }
  const md = `# Arrivals test: tables of every run\n\nGenerated from ${runs.length} run file(s) by \`node --experimental-strip-types scripts/arrivals-eval.mts --report ${dir.replace(/\\/g, "/")}\`.\n\n${combinedTables(runs)}`;
  const p = join(dir, "TABLES.md");
  writeFileSync(p, md);
  log(`Wrote ${p}`);
  return 0;
}

export { ALL_ARMS, GRAPH_TOOLS };
