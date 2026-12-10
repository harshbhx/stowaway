// The arrivals test's results: per arm, hits per 100 picks pooled over the test places with a 95% bootstrap interval
// over places, the paired differences between arms, the reference lines from the registered back-test, and the
// blinding and cutoff checks. One run writes arrivals-eval.json, arrivals-eval.transcripts.json and ARRIVALS-EVAL.md
// into its folder; combine() reads several runs' JSON and writes the summary tables of the whole test.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { bootstrapCI, pairedDiffCI, per100, type PlaceGrade } from "./grade";
import type { Parity } from "./parity";
import { ARM_LABEL, UNSCORED, type Arm, type Status, type TaskResult } from "./harness";

export interface Reference {
  source: string;
  places: number;
  /** STOWAWAY's sealed 2000 list and the neighbour and size rules: hits per 100 picks in the top 100 and the top 20 */
  graph: { p100: number; p20: number; hits100: number; hits20: number };
  neighbour: { p100: number; p20: number; hits100: number; hits20: number };
  size: { p100: number; p20: number; hits100: number; hits20: number };
  chance_per_100: number;
}

export interface Checks {
  /** max RECORDED_IN year in the graph(s) and the flat table */
  max_year_graph: number | null;
  max_year_placebo: number | null;
  max_year_flat: number | null;
  records: number;
  species: number;
  places: number;
  routes: number;
  routes_as_of: number;
  routes_learned: string;
  /** property keys on every node label and relationship type in the graph */
  graph_keys: string[];
  flat_columns: Record<string, string[]>;
  /** real names found in prompts, tool descriptions and questions before the run (must be empty) */
  preflight_leaks: string[];
  /** tool results scanned during the run, and the real names found in them that the model hadn't written itself (must be 0: a hit stops the run) */
  tool_results_scanned: number;
  /** STOWAWAY's list recomputed on the coded graph (likely_next top N, ties broken by code), graded here */
  sealed_recomputed: { hits100: number; hits20: number };
  /** the coded graph against the site's own sealed 2000 watch list on the real graph */
  parity: Parity;
}

export interface RunMeta {
  date: string;
  dry_run: boolean;
  model: string;
  max_tokens: number;
  reps: number;
  arms: Arm[];
  n: number;
  places: number;
  commit: string;
  max_usd: number;
  task_cap_usd: number;
  key_check_usd: number;
  prices: unknown;
  code_seed: number;
  placebo_seed?: number;
  plan: { file: string; sha256: string | null };
  command: string;
}

export interface GradedTask extends Omit<TaskResult, "transcript"> {
  grade: PlaceGrade | null;
  /** share of the graded picks that are in STOWAWAY's own top N for the place */
  overlap_with_list: number | null;
}

export interface ArmSummary {
  arm: Arm;
  tasks: number;
  places_scored: number;
  picks_graded: number;
  hits: number;
  per100: number;
  ci95: [number, number];
  hits20: number;
  per100_top20: number;
  ci95_top20: [number, number];
  given_mean: number;
  unknown: number;
  already: number;
  overlap_with_list: number | null;
  statuses: Partial<Record<Status, number>>;
  tool_calls_per_task: number;
  tool_errors: number;
  tokens: { input: number; output: number; cache_write: number; cache_read: number };
  cost_usd: number;
  model_named_tasks: number;
}

export interface Pair {
  a: Arm | "list";
  b: Arm | "list";
  places: number;
  diff: number;
  ci95: [number, number];
}

/** Per place, the mean hits over the reps that scored. */
export function placeHits(tasks: GradedTask[], arm: Arm, metric: "hits" | "hits20" = "hits"): Map<string, number> {
  const by = new Map<string, number[]>();
  for (const t of tasks) {
    if (t.arm !== arm || UNSCORED.includes(t.status)) continue;
    const h = t.grade ? t.grade[metric] : 0;
    const l = by.get(t.id);
    if (l) l.push(h);
    else by.set(t.id, [h]);
  }
  return new Map([...by].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]));
}

export function summarise(tasks: GradedTask[], arms: Arm[], n: number): ArmSummary[] {
  return arms.map((arm) => {
    const all = tasks.filter((t) => t.arm === arm);
    const scored = all.filter((t) => !UNSCORED.includes(t.status));
    const ph = [...placeHits(tasks, arm).values()];
    const ph20 = [...placeHits(tasks, arm, "hits20").values()];
    const sum = (f: (t: GradedTask) => number, from = all) => from.reduce((a, t) => a + f(t), 0);
    const statuses: ArmSummary["statuses"] = {};
    for (const t of all) statuses[t.status] = (statuses[t.status] ?? 0) + 1;
    const ran = all.filter((t) => t.status !== "skipped");
    const ov = scored.filter((t) => t.overlap_with_list !== null);
    return {
      arm,
      tasks: all.length,
      places_scored: ph.length,
      picks_graded: n * scored.length,
      hits: sum((t) => t.grade?.hits ?? 0, scored),
      per100: per100(ph, n),
      ci95: bootstrapCI(ph, n),
      hits20: sum((t) => t.grade?.hits20 ?? 0, scored),
      per100_top20: per100(ph20, 20),
      ci95_top20: bootstrapCI(ph20, 20),
      given_mean: scored.length ? sum((t) => t.grade?.given ?? 0, scored) / scored.length : 0,
      unknown: sum((t) => t.grade?.unknown ?? 0, scored),
      already: sum((t) => t.grade?.already ?? 0, scored),
      overlap_with_list: ov.length ? ov.reduce((a, t) => a + (t.overlap_with_list ?? 0), 0) / ov.length : null,
      statuses,
      tool_calls_per_task: ran.length ? sum((t) => t.tool_calls.length, ran) / ran.length : 0,
      tool_errors: sum((t) => t.tool_calls.filter((c) => !c.ok).length),
      tokens: { input: sum((t) => t.usage.input), output: sum((t) => t.usage.output), cache_write: sum((t) => t.usage.cache_write), cache_read: sum((t) => t.usage.cache_read) },
      cost_usd: sum((t) => t.cost_usd),
      model_named_tasks: all.filter((t) => t.model_named.length).length,
    };
  });
}

/** Paired differences between arms (and against STOWAWAY's own list, recomputed per place), over places both scored. */
export function pairs(tasks: GradedTask[], arms: Arm[], n: number, list: Map<string, number>): Pair[] {
  const out: Pair[] = [];
  const get = (x: Arm | "list") => (x === "list" ? list : placeHits(tasks, x));
  const want: [Arm | "list", Arm | "list"][] = [
    ["graph", "flat"],
    ["graph", "placebo"],
    ["graph", "none"],
    ["flat", "none"],
    ["placebo", "flat"],
    ["graph", "list"],
  ];
  for (const [a, b] of want) {
    if ((a !== "list" && !arms.includes(a)) || (b !== "list" && !arms.includes(b))) continue;
    const A = get(a);
    const B = get(b);
    const ids = [...A.keys()].filter((k) => B.has(k)).sort();
    const r = pairedDiffCI(
      ids.map((k) => A.get(k)!),
      ids.map((k) => B.get(k)!),
      n,
    );
    out.push({ a, b, places: ids.length, ...r });
  }
  return out;
}

const f1 = (x: number) => x.toFixed(1);
const f2 = (x: number) => x.toFixed(2);
const usd = (x: number) => `$${x.toFixed(x < 1 ? 3 : 2)}`;
const k = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));
const sign = (x: number) => (x > 0 ? `+${f2(x)}` : f2(x));
const ci = (c: [number, number], f = f1) => `${f(c[0])}–${f(c[1])}`;
const pctOrDash = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);

export function referenceLines(ref: Reference): string[] {
  return [
    `| STOWAWAY's sealed 2000 list (registered back-test) | ${f2(ref.graph.p100)} (${ref.graph.hits100} hits) | ${f2(ref.graph.p20)} (${ref.graph.hits20} hits) |`,
    `| Neighbour rule (registered back-test) | ${f2(ref.neighbour.p100)} (${ref.neighbour.hits100}) | ${f2(ref.neighbour.p20)} (${ref.neighbour.hits20}) |`,
    `| Size rule (registered back-test) | ${f2(ref.size.p100)} (${ref.size.hits100}) | ${f2(ref.size.p20)} (${ref.size.hits20}) |`,
    `| Chance (share of candidates that arrived) | ${f2(ref.chance_per_100)} | ${f2(ref.chance_per_100)} |`,
  ];
}

export function armTable(sums: ArmSummary[], n: number): string[] {
  const out = [
    `| Arm | Hits per 100 picks (top ${n}) | 95% CI over places | Hits per 100 in the first 20 | Places · picks graded | Unknown / already-there picks | Overlap with STOWAWAY's list | Tool calls per place | Tokens in / out | Cost |`,
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  for (const s of sums) {
    const t = s.tokens;
    out.push(
      `| ${ARM_LABEL[s.arm]} | **${f2(s.per100)}** (${s.hits} hits) | ${ci(s.ci95, f2)} | ${f2(s.per100_top20)} (${ci(s.ci95_top20, f2)}) | ${s.places_scored} · ${s.picks_graded.toLocaleString("en-US")} | ${s.unknown} / ${s.already} | ${pctOrDash(s.overlap_with_list)} | ${f1(s.tool_calls_per_task)}${s.tool_errors ? ` (${s.tool_errors} refused)` : ""} | ${k(t.input + t.cache_write + t.cache_read)} / ${k(t.output)} | ${usd(s.cost_usd)} |`,
    );
  }
  return out;
}

export function pairTable(ps: Pair[], n: number): string[] {
  const name = (x: Arm | "list") => (x === "list" ? "STOWAWAY's list (recomputed)" : x);
  return [
    `| Difference (hits per 100 picks, top ${n}) | Places | Difference | 95% CI (paired bootstrap over places) |`,
    "| --- | --- | --- | --- |",
    ...ps.map((p) => `| ${name(p.a)} − ${name(p.b)} | ${p.places} | **${sign(p.diff)}** | ${ci(p.ci95, sign)} |`),
  ];
}

export interface RunFile {
  meta: RunMeta;
  reference: Reference;
  checks: Checks;
  places: { code: string; continent: string; subregion: string; arrived: number; list_hits: number; list_hits20: number }[];
  summary: ArmSummary[];
  pairs: Pair[];
  tasks: GradedTask[];
  stopped: string | null;
}

export function runMarkdown(f: RunFile): string {
  const { meta, reference: ref, checks: c } = f;
  const total = f.tasks.reduce((a, t) => a + t.cost_usd, 0) + meta.key_check_usd;
  const out: string[] = [];
  out.push("# Arrivals test: forecasting real first records of 2001–2010 from coded records up to 2000", "");
  if (meta.dry_run)
    out.push(
      "> **Dry run.** A scripted fake model, no network and no key: this checks the tools, the blinding, the loop and the grader, not Claude. The graph arm is scripted to answer with likely_next's top 100 (STOWAWAY's own list on the coded graph), so it must score exactly that list's hits, and the site's own sealed list graded here must score exactly the scorecard's; the none arm answers with codes that don't exist or no ANSWER line.",
      "",
    );
  out.push(
    `${meta.date} · model \`${meta.model}\` · ${meta.places} places × ${meta.arms.length} arms × ${meta.reps} run${meta.reps > 1 ? "s" : ""} · ${meta.n} picks per place · commit \`${meta.commit}\` · plan SHA-256 \`${meta.plan.sha256 ?? "none"}\``,
    "",
    `Spent ${usd(total)}${meta.dry_run ? " (fake usage)" : ""} of a ${usd(meta.max_usd)} cap.${f.stopped ? ` The run stopped early: ${f.stopped}` : ""}`,
    "",
    "## Result",
    "",
    ...armTable(f.summary, meta.n),
    "",
    "## Reference lines (from results/scorecard.json, the registered back-test, same 30 places)",
    "",
    "| Method | Hits per 100 picks, top 100 | Hits per 100 picks, top 20 |",
    "| --- | --- | --- |",
    ...referenceLines(ref),
    "",
    "## Paired differences",
    "",
    ...pairTable(f.pairs, meta.n),
  );
  const odd = f.summary.flatMap((s) => Object.entries(s.statuses).filter(([st]) => st !== "answered").map(([st, n]) => `${s.arm}: ${n} ${st}`));
  if (odd.length) out.push("", `Not a plain answer: ${odd.join("; ")}. Timeouts, errors and skipped tasks are left out of the scores; the rest are graded on whatever ANSWER line they gave (none = 0 hits).`);
  const named = f.summary.filter((s) => s.model_named_tasks);
  if (named.length) out.push("", `The model wrote a real species or place name (it was asked not to guess) in: ${named.map((s) => `${s.arm} ${s.model_named_tasks} task(s)`).join(", ")}. See model_named in the JSON.`);

  out.push("", "## Every place", "", "Hits in the top 100 per place; several runs are separated by a slash.", "", `| Place | Continent · sub-region | Arrived 2001–2010 | STOWAWAY's list | ${meta.arms.join(" | ")} |`, `| --- | --- | --- | --- | ${meta.arms.map(() => "---").join(" | ")} |`);
  for (const p of f.places) {
    const cells = meta.arms.map((a) => {
      const ts = f.tasks.filter((t) => t.id === p.code && t.arm === a);
      return ts.map((t) => (UNSCORED.includes(t.status) ? `– ${t.status}` : `${t.grade?.hits ?? 0}${t.status !== "answered" ? ` (${t.status})` : ""}`)).join(" / ");
    });
    out.push(`| ${p.code} | ${p.continent} · ${p.subregion} | ${p.arrived} | ${p.list_hits} | ${cells.join(" | ")} |`);
  }

  out.push(
    "",
    "## Checks",
    "",
    `- Time: the graph holds ${c.records.toLocaleString("en-US")} first records of ${c.species.toLocaleString("en-US")} species in ${c.places} places; latest year in the graph ${c.max_year_graph}${c.max_year_placebo !== null ? `, in the placebo graph ${c.max_year_placebo}` : ""}${c.max_year_flat !== null ? `, in the flat table ${c.max_year_flat}` : ""}. Routes: ${c.routes.toLocaleString("en-US")} from routes-${c.routes_as_of}.json, learned ${c.routes_learned}.`,
    `- Names: property keys in the graph: ${c.graph_keys.join("; ")}. Flat columns: ${Object.entries(c.flat_columns).map(([t, cs]) => `${t} (${cs.join(", ")})`).join("; ")}.`,
    `- Prompts, tool descriptions and questions scanned for real names before the run: ${c.preflight_leaks.length ? `**${c.preflight_leaks.length} found: ${c.preflight_leaks.join(", ")}**` : "none found"}. Tool results scanned during the run: ${c.tool_results_scanned.toLocaleString("en-US")}, none carried a real name (a hit stops the run).`,
    `- Against the site: on each of the ${c.parity.places} places, likely_next on the coded graph gave ${c.parity.same_scores === c.parity.places ? "the same ranked scores" : `the same ranked scores on only ${c.parity.same_scores}`} as the site's own sealed 2000 watch list (queries/watchlist.cypher on the real graph), and the same species on ${c.parity.same_species}${c.parity.differ_only_in_ties ? `; on ${c.parity.differ_only_in_ties} the species differ only among ties in score at rank ${meta.n} (broken here by code, there by the dataset's alphabetical id)` : ""}. The site's list graded here: ${c.parity.real_hits} hits in the top ${meta.n} and ${c.parity.real_hits20} in the top 20 (scorecard: ${ref.graph.hits100} and ${ref.graph.hits20}). The coded list: ${c.sealed_recomputed.hits100} and ${c.sealed_recomputed.hits20}. Parity check ${c.parity.ok ? "passed" : "**FAILED**"}.`,
    "",
    "## Run",
    "",
    `Command: \`${meta.command}\`. Prices: ${JSON.stringify(meta.prices)}. Per-task cap ${usd(meta.task_cap_usd)}; key check ${usd(meta.key_check_usd)}. Codes seed ${meta.code_seed}${meta.placebo_seed ? `; placebo seed ${meta.placebo_seed}` : ""}.`,
  );
  return `${out.join("\n")}\n`;
}

export function writeRun(out: string, f: RunFile, transcripts: { id: string; arm: Arm; rep: number; transcript: unknown }[]): { md: string; json: string; transcripts: string } {
  mkdirSync(out, { recursive: true });
  const json = join(out, "arrivals-eval.json");
  const tr = join(out, "arrivals-eval.transcripts.json");
  const md = join(out, "ARRIVALS-EVAL.md");
  writeFileSync(json, `${JSON.stringify(f, null, 2)}\n`);
  writeFileSync(tr, `${JSON.stringify(transcripts)}\n`);
  writeFileSync(md, runMarkdown(f));
  return { md, json, transcripts: tr };
}

/** Every run file under a folder (one level of sub-folders), for the combined report. */
export function findRuns(dir: string): { path: string; file: RunFile }[] {
  const out: { path: string; file: RunFile }[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    const j = join(p, "arrivals-eval.json");
    try {
      const file = JSON.parse(readFileSync(j, "utf8")) as RunFile;
      if (!file.meta.dry_run) out.push({ path: relative(dir, j).replace(/\\/g, "/"), file });
    } catch {
      // not a run folder
    }
  }
  return out.sort((a, b) => a.file.meta.model.localeCompare(b.file.meta.model) || a.path.localeCompare(b.path));
}

/** The tables of the whole test: one block per run file, then all runs of one model pooled (reps of the same arm averaged per place). */
export function combinedTables(runs: { path: string; file: RunFile }[]): string {
  const out: string[] = [];
  const models = [...new Set(runs.map((r) => r.file.meta.model))];
  for (const model of models) {
    const rs = runs.filter((r) => r.file.meta.model === model);
    const n = rs[0].file.meta.n;
    const tasks = rs.flatMap((r) => r.file.tasks.map((t) => ({ ...t, rep: t.rep + 1000 * rs.indexOf(r) })));
    const arms = (["graph", "flat", "placebo", "none"] as Arm[]).filter((a) => rs.some((r) => r.file.meta.arms.includes(a)));
    const sums = summarise(tasks, arms, n);
    const list = new Map(rs[0].file.places.map((p) => [p.code, p.list_hits]));
    const reps = rs.reduce((a, r) => a + r.file.meta.reps, 0);
    const cost = rs.reduce((a, r) => a + r.file.tasks.reduce((b, t) => b + t.cost_usd, 0) + r.file.meta.key_check_usd, 0);
    out.push(
      `### ${model}`,
      "",
      `${reps} run${reps > 1 ? "s" : ""} per place and arm (${rs.map((r) => `\`${r.path}\``).join(", ")}); ${usd(cost)} in all. With several runs, a place's hits are the mean over its runs before the bootstrap.`,
      "",
      ...armTable(sums, n),
      "",
      ...pairTable(pairs(tasks, arms, n, list), n),
      "",
    );
  }
  return out.join("\n");
}
