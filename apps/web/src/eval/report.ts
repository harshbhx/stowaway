// The agent evaluation's results: per-arm scores, by kind of question and question by question, every failure
// with the answer and the gold answer side by side, the cost, and the method and its caveats. Written as
// results/agent-eval.json (with the conversations in agent-eval.transcripts.json) and results/AGENT-EVAL.md.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { Entity } from "./grade";
import { armLabel, EVAL_NOTE, MAX_TURNS, TOOLS_NOTE, UNSCORED, type Arm, type EvalRun, type Status, type TaskResult } from "./harness";
import type { Question } from "./questions";

export interface RunMeta {
  date: string;
  dry_run: boolean;
  model: string;
  max_tokens: number;
  reps: number;
  arms: Arm[];
  questions_file: string;
  questions: number;
  graph_sha256: string;
  commit: string;
  max_usd: number;
  task_cap_usd: number;
  key_check_usd: number;
  prices: unknown;
  /** "all": the graph and placebo arms had every tool the site has; absent or "recorded": the recorded run's 13 */
  tools?: "all" | "recorded";
  /** the seed of the placebo graph's route shuffle, when that arm ran */
  placebo_seed?: number;
  command: string;
}

export interface ArmSummary {
  arm: Arm;
  tasks: number;
  scored: number;
  passed: number;
  pass_rate: number;
  ci95: [number, number];
  mean_score: number;
  by_category: Record<string, { scored: number; passed: number }>;
  statuses: Partial<Record<Status, number>>;
  tool_calls_per_task: number;
  tool_errors: number;
  tokens: { input: number; output: number; cache_write: number; cache_read: number };
  cost_usd: number;
  /** mean and median cost of one question (one arm, one run), tasks that ran */
  cost_per_question: { mean: number; median: number };
  median_s: number;
}

/** Wilson score interval for k passes in n. */
export function wilson(k: number, n: number, z = 1.96): [number, number] {
  if (!n) return [0, 0];
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

export function summarise(results: TaskResult[], arms: Arm[]): ArmSummary[] {
  return arms.map((arm) => {
    const all = results.filter((r) => r.arm === arm);
    const scored = all.filter((r) => !UNSCORED.includes(r.status));
    const passed = scored.filter((r) => r.pass).length;
    const by_category: ArmSummary["by_category"] = {};
    for (const r of scored) {
      by_category[r.category] ??= { scored: 0, passed: 0 };
      by_category[r.category].scored++;
      if (r.pass) by_category[r.category].passed++;
    }
    const statuses: ArmSummary["statuses"] = {};
    for (const r of all) statuses[r.status] = (statuses[r.status] ?? 0) + 1;
    const ran = all.filter((r) => r.status !== "skipped");
    const sum = (f: (r: TaskResult) => number) => ran.reduce((a, r) => a + f(r), 0);
    return {
      arm,
      tasks: all.length,
      scored: scored.length,
      passed,
      pass_rate: scored.length ? passed / scored.length : 0,
      ci95: wilson(passed, scored.length),
      mean_score: scored.length ? scored.reduce((a, r) => a + r.score, 0) / scored.length : 0,
      by_category,
      statuses,
      tool_calls_per_task: ran.length ? sum((r) => r.tool_calls.length) / ran.length : 0,
      tool_errors: sum((r) => r.tool_calls.filter((c) => !c.ok).length),
      tokens: { input: sum((r) => r.usage.input), output: sum((r) => r.usage.output), cache_write: sum((r) => r.usage.cache_write), cache_read: sum((r) => r.usage.cache_read) },
      cost_usd: sum((r) => r.cost_usd),
      cost_per_question: { mean: ran.length ? sum((r) => r.cost_usd) / ran.length : 0, median: median(ran.map((r) => r.cost_usd)) },
      median_s: median(ran.map((r) => r.ms / 1000)),
    };
  });
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const usd = (x: number) => `$${x.toFixed(x < 1 ? 3 : 2)}`;
const k = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ");
const ruleText = (q: Question) =>
  q.rule.kind === "topk" ? `${q.rule.pass_at} of top ${q.rule.k}` : q.rule.kind === "set" ? "exact set" : q.rule.kind === "item" ? "one name" : `number ±${q.rule.tolerance_abs ?? `${(q.rule.tolerance_rel ?? 0) * 100}%`}`;
const goldText = (q: Question) =>
  q.gold.kind === "number"
    ? String(q.gold.value)
    : q.gold.items.map((e: Entity) => (e.kind === "species" && e.common ? `${e.common} (${e.name})` : e.name)).join("; ") + (q.gold.also_accept?.length ? ` (tied, also accepted: ${q.gold.also_accept.map((e) => e.name).join("; ")})` : "");

function mark(r: TaskResult | undefined, q: Question): string {
  if (!r) return "";
  if (UNSCORED.includes(r.status)) return `– ${r.status}`;
  const part = q.rule.kind === "topk" && r.grade ? ` ${Math.round(r.score * q.rule.k)}/${q.rule.k}` : q.rule.kind === "set" && r.grade ? ` F1 ${r.score.toFixed(2)}` : "";
  return `${r.pass ? "✓" : "✗"}${part}${r.status !== "answered" ? ` (${r.status})` : ""}`;
}

/** `toRoot`: the repository root as seen from the folder the report is written to, for its relative links. */
export function markdown(meta: RunMeta, questions: Question[], run: EvalRun, sums: ArmSummary[], toRoot = ".."): string {
  const { results } = run;
  const total = results.reduce((a, r) => a + r.cost_usd, 0) + meta.key_check_usd;
  const line = sums.map((s) => `${s.arm} ${s.passed}/${s.scored}`).join(", ");
  const cats = [...new Set(questions.map((q) => q.category))];
  const out: string[] = [];
  out.push("# Agent evaluation: do STOWAWAY's graph tools help Claude answer a biosecurity officer?", "");
  if (meta.dry_run) out.push("> **Dry run.** A scripted fake model, no network and no key: this checks the harness, the tools and the grader, not Claude. The graph arm is scripted to give the gold answer and every other arm (flat, none and placebo) to give wrong ones, so the scores below must read all for the graph arm and none for the rest.", "");
  out.push(
    `${meta.date} · model \`${meta.model}\` · ${meta.questions} questions × ${meta.arms.length} arms × ${meta.reps} run${meta.reps > 1 ? "s" : ""} · commit \`${meta.commit}\` · graph SHA-256 \`${meta.graph_sha256.slice(0, 12)}…\``,
    "",
    `**${line}** questions passed. Spent ${usd(total)}${meta.dry_run ? " (fake usage)" : ""} of a ${usd(meta.max_usd)} cap.${run.stopped ? ` The run stopped early: ${run.stopped}` : ""}`,
    "",
    "## Result",
    "",
    "| Arm | Passed | Mean score | Tool calls per question | Tokens in / out (cache read) | Cost (per question, mean / median) | Median time |",
    "| --- | --- | --- | --- | --- | --- | --- |",
  );
  for (const s of sums) {
    const t = s.tokens;
    out.push(
      `| ${armLabel(s.arm, meta.tools === "all")} | **${s.passed}/${s.scored}** (${pct(s.pass_rate)}, 95% CI ${pct(s.ci95[0])}–${pct(s.ci95[1])}) | ${s.mean_score.toFixed(2)} | ${s.tool_calls_per_task.toFixed(1)}${s.tool_errors ? ` (${s.tool_errors} refused)` : ""} | ${k(t.input + t.cache_write + t.cache_read)} / ${k(t.output)} (${k(t.cache_read)}) | ${usd(s.cost_usd)} (${usd(s.cost_per_question.mean)} / ${usd(s.cost_per_question.median)}) | ${s.median_s.toFixed(1)} s |`,
    );
  }
  const odd = sums.flatMap((s) => Object.entries(s.statuses).filter(([st]) => st !== "answered").map(([st, n]) => `${s.arm}: ${n} ${st}`));
  if (odd.length) out.push("", `Not a plain answer: ${odd.join("; ")}. Timeouts, errors and skipped tasks are left out of the scores; the rest count as failures.`);

  out.push("", "## By kind of question", "", `| Kind | Questions | ${sums.map((s) => s.arm).join(" | ")} |`, `| --- | --- | ${sums.map(() => "---").join(" | ")} |`);
  const about: Record<string, string> = {
    "route model": "what the learned routes say: watch lists, where a species goes next, routes in, a what-if",
    "connected records": "facts that join places, species and years: where a place's new arrivals were before, what is near",
    "single records": "one look-up or one count in the records",
  };
  for (const c of cats) {
    const n = questions.filter((q) => q.category === c).length;
    out.push(`| ${c}: ${about[c] ?? ""} | ${n} | ${sums.map((s) => (s.by_category[c] ? `${s.by_category[c].passed}/${s.by_category[c].scored}` : "–")).join(" | ")} |`);
  }

  out.push("", "## Every question", "", `| Question | Rule | ${meta.arms.join(" | ")} |`, `| --- | --- | ${meta.arms.map(() => "---").join(" | ")} |`);
  for (const q of questions) {
    for (let rep = 1; rep <= meta.reps; rep++) {
      const row = meta.arms.map((a) => mark(results.find((r) => r.id === q.id && r.arm === a && r.rep === rep), q));
      out.push(`| **${q.id}**${meta.reps > 1 ? ` (run ${rep})` : ""}: ${cell(q.question)} | ${ruleText(q)} | ${row.join(" | ")} |`);
    }
  }

  out.push("", "## Cost per question", "", `Dollars for one arm on one question at the prices in src/eval/model.ts (${meta.model}, as of ${(meta.prices as { as_of?: string }).as_of ?? "unrecorded"}), with tokens in (all input, cached or not) and out.`, "", `| Question | ${meta.arms.join(" | ")} |`, `| --- | ${meta.arms.map(() => "---").join(" | ")} |`);
  for (const q of questions) {
    const row = meta.arms.map((a) => {
      const rs = results.filter((r) => r.id === q.id && r.arm === a && r.status !== "skipped");
      if (!rs.length) return "–";
      const c = rs.reduce((x, r) => x + r.cost_usd, 0) / rs.length;
      const i = rs.reduce((x, r) => x + r.usage.input + r.usage.cache_write + r.usage.cache_read, 0) / rs.length;
      const o = rs.reduce((x, r) => x + r.usage.output, 0) / rs.length;
      return `${usd(c)} (${k(Math.round(i))} / ${k(Math.round(o))})`;
    });
    out.push(`| **${q.id}** | ${row.join(" | ")} |`);
  }

  out.push("", "## Failures", "", "Every answer that didn't pass, with the gold answer beside it.", "");
  const fails = results.filter((r) => !r.pass);
  if (!fails.length) out.push("None.");
  for (const r of fails) {
    const q = questions.find((x) => x.id === r.id)!;
    const said = r.answer_line ?? (r.status === "skipped" || r.status === "error" || r.status === "timeout" ? r.error ?? "" : "(no ANSWER line)");
    const why = r.status === "answered" ? "" : ` (${r.status}${r.refusal_category ? `: ${r.refusal_category}` : ""})`;
    out.push(`- **${r.arm} · ${r.id}**${meta.reps > 1 ? ` (run ${r.rep})` : ""}${why}: said \`${cell(said).slice(0, 300)}\`; gold \`${cell(goldText(q)).slice(0, 300)}\`${r.grade ? `; ${r.grade.detail}` : ""}`);
  }

  out.push(
    "",
    "## Method",
    "",
    `- **Questions**: ${meta.questions} questions an officer could ask, in three kinds (above), in [\`${meta.questions_file}\`](${toRoot}/${meta.questions_file}) with their gold answers. Each gold answer was computed on the graph with the agent's own tools (watch_list, where_next, what_arrived, what_if and run_cypher on the same Cypher), and \`src/eval/eval.test.ts\` checks the file still matches the graph.`,
    "- **Arms**: the same model, question, system prompt, max_tokens, loop and tool-result cap; only the tools differ.",
    `  - ${armLabel("graph", meta.tools === "all")}: the registry the site and the MCP server use, run in Node on the same graph (\`engine/nodeHost.ts\`).`,
    `  - ${armLabel("flat", meta.tools === "all")}: \`query_table\` (src/eval/flat.ts) over places, species, first records and GBIF records built from the same export: filter, sort, page, count by a column. No links, no learned routes, no scores; not SQL (no joins), so a join takes several calls.`,
    `  - ${armLabel("none", meta.tools === "all")}.`,
    ...(meta.arms.includes("placebo")
      ? [
          `  - ${armLabel("placebo", meta.tools === "all")}: a control. Same tool names, schemas and descriptions, the same system prompt (the tools note is word for word the graph arm's), the same loop and cap; the tools run on a copy of the graph in which each route's strength is kept but pointed from a random place (src/eval/placebo.ts, seed ${meta.placebo_seed}, the idea of the model's own shuffled-routes test in pipeline/stowaway/robustness.py). Records, species and GBIF evidence are the real ones. If the graph arm's lead came only from having tool-shaped data to look at, this arm would score like it; if it came from the learned routes, this arm falls.`,
        ]
      : []),
    `- **System prompt**: the site's own \`SYSTEM\` (src/agent/claude.ts), then one sentence on which tools the session has (graph: "${TOOLS_NOTE.graph}"; flat and none say the graph tools are not available and what they have instead), then: "${EVAL_NOTE}"`,
    `- **Loop**: as the site's: up to ${MAX_TURNS} rounds of tool calls, every tool result cut at 9,000 characters, thinking left at the model's default, max_tokens ${meta.max_tokens}. Prompt caching on the system prompt and the conversation (it changes cost, not answers).`,
    "- **Grading**: automatic, no model judge (src/eval/grade.ts). The reply's last line `ANSWER: ...` is split on semicolons; a species matches by its scientific name (genus and species words), its common name or a listed alias, a place by its name or an alias. Top-k questions pass when enough of the first k names are in the gold top k (items tied with the k-th are accepted); sets must be exact; numbers must be within the stated tolerance. A reply with no ANSWER line fails.",
    `- **Budget**: at most ${usd(meta.max_usd)} for the run and ${usd(meta.task_cap_usd)} for one arm on one question; a task starts only if what's spent plus every running task's cap still fits, and every call is checked against an upper bound of its cost first. Costs come from the API's usage counts at the prices in src/eval/model.ts.`,
    `- **Reproduce**, from apps/web: \`${meta.command}\``,
    "",
    "## Caveats",
    "",
    "- The questions, their wording and the grading rules are ours, written by the people who built STOWAWAY.",
    "- On the route-model questions the gold answer is STOWAWAY's own ranking, so they measure whether an agent can reproduce what the learned routes say, not whether the ranking is right. How often the ranking is right is the registered back-test in RESULTS.md: most picks miss.",
    "- The flat arm has the data but a simple tool: filtering and counting, no joins. An agent with SQL over the same tables could answer more of the connected-records questions; it still wouldn't have the learned routes.",
    "- The no-tools arm answers from memory. Some facts here are well known (where the tiger mosquito first reached Europe), and its knowledge may include records the graph doesn't have, or the reverse; the gold answer is what the records say.",
    `- ${meta.reps > 1 ? `${meta.reps} runs per question` : "One run per question"}: the confidence intervals are wide at this size, and a model's answers vary between runs.`,
    "- Today's lists use GBIF's present-day records as exported with the site (seen.json); a later export can change them.",
    "",
  );
  return out.join("\n");
}

export function writeOutputs(dir: string, meta: RunMeta, questions: Question[], run: EvalRun, repoRoot?: string): { json: string; md: string; transcripts: string; summary: ArmSummary[] } {
  mkdirSync(dir, { recursive: true });
  const summary = summarise(run.results, meta.arms);
  const json = join(dir, "agent-eval.json");
  const md = join(dir, "AGENT-EVAL.md");
  const transcripts = join(dir, "agent-eval.transcripts.json");
  const tasks = run.results.map(({ transcript: _t, ...r }) => r);
  writeFileSync(json, `${JSON.stringify({ meta, stopped: run.stopped, summary, tasks }, null, 2)}\n`);
  writeFileSync(transcripts, `${JSON.stringify(run.results.map((r) => ({ id: r.id, arm: r.arm, rep: r.rep, messages: r.transcript })), null, 1)}\n`);
  const toRoot = repoRoot ? relative(dir, repoRoot).replace(/\\/g, "/") || "." : "..";
  writeFileSync(md, markdown(meta, questions, run, summary, toRoot));
  return { json, md, transcripts, summary };
}
