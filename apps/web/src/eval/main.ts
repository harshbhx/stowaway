// The agent evaluation, end to end: compute the gold answers (--write-gold), or check the key with one tiny
// call and run the three arms within the budget, then write the results. apps/web/scripts/agent-eval.mts reads
// the command line and calls main(). In a dry run a scripted fake model stands in for Claude: no network, no key.
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { nodeHost } from "../engine/nodeHost";
import { loadFlatTables } from "./flat";
import { ARMS, runEval, type Arm } from "./harness";
import { ApiError, anthropicClient, checkKey, fakeClient, PRICES, priceOf } from "./model";
import { buildQuestions, type Question } from "./questions";
import { writeOutputs, type RunMeta } from "./report";

export interface MainOptions {
  /** apps/web */
  webDir: string;
  writeGold: boolean;
  dryRun: boolean;
  /** only make the key-check call */
  checkKey: boolean;
  model: string;
  maxTokens: number;
  maxUsd: number;
  taskCapUsd: number;
  limit: number | null;
  only: string[] | null;
  arms: Arm[];
  reps: number;
  concurrency: number;
  timeoutMs: number;
  out: string | null;
  /** the key, from the environment; never printed */
  key: string | undefined;
  command: string;
  log: (line: string) => void;
}

export interface QuestionsFile {
  version: number;
  about: string;
  graph_sha256: string;
  questions: Question[];
}

export const questionsPath = (webDir: string) => join(webDir, "eval", "questions.json");

const ABOUT =
  "STOWAWAY's agent evaluation: questions a biosecurity officer could ask, with gold answers computed on the graph by the agent's own tools " +
  "(reference_calls), and the rule each answer is graded by. Regenerate with `node --experimental-strip-types scripts/agent-eval.mts --write-gold` " +
  "from apps/web; src/eval/eval.test.ts checks this file against the graph.";

function git(webDir: string): string {
  try {
    const sha = execSync("git rev-parse --short HEAD", { cwd: webDir, encoding: "utf8" }).trim();
    const dirty = execSync("git status --porcelain", { cwd: webDir, encoding: "utf8" }).trim() ? "+uncommitted changes" : "";
    return `${sha}${dirty}`;
  } catch {
    return "unknown";
  }
}

export async function main(o: MainOptions): Promise<number> {
  const graphDir = join(o.webDir, "public", "graph");
  const core = JSON.parse(readFileSync(join(graphDir, "core.json"), "utf8")) as { store: { sha256: string } };
  const host = nodeHost({ graphDir, wasmPath: createRequire(join(o.webDir, "package.json")).resolve("@relate/relate-wasm/relate_bg.wasm") });

  if (o.writeGold) {
    o.log("Computing the gold answers on the graph…");
    const questions = await buildQuestions(host);
    const file: QuestionsFile = { version: 1, about: ABOUT, graph_sha256: core.store.sha256, questions };
    writeFileSync(questionsPath(o.webDir), `${JSON.stringify(file, null, 2)}\n`);
    o.log(`Wrote ${questions.length} questions to ${questionsPath(o.webDir)}`);
    return 0;
  }

  const file = JSON.parse(readFileSync(questionsPath(o.webDir), "utf8")) as QuestionsFile;
  if (file.graph_sha256 !== core.store.sha256) o.log(`Warning: the gold answers were computed on graph ${file.graph_sha256.slice(0, 12)}…, this is ${core.store.sha256.slice(0, 12)}…; run --write-gold.`);
  let questions = file.questions;
  if (o.only) {
    const unknown = o.only.filter((id) => !questions.some((q) => q.id === id));
    if (unknown.length) throw new Error(`no question ${unknown.join(", ")}`);
    questions = questions.filter((q) => o.only!.includes(q.id));
  }
  if (o.limit !== null) questions = questions.slice(0, o.limit);
  priceOf(o.model);

  let client;
  let keyCheckUsd = 0;
  if (o.dryRun) {
    client = fakeClient(questions);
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
  const flat = o.arms.includes("flat") ? loadFlatTables(graphDir) : null;
  if (o.arms.includes("graph")) await host.ready();
  o.log(`Ready in ${((performance.now() - t0) / 1000).toFixed(1)} s: ${questions.length} questions × ${o.arms.join(", ")} × ${o.reps} run(s), budget $${o.maxUsd} ($${o.taskCapUsd} per question per arm).`);

  const run = await runEval({
    client,
    model: o.model,
    maxTokens: o.maxTokens,
    host: o.arms.includes("graph") ? host : null,
    flat,
    taskCapUsd: o.taskCapUsd,
    timeoutMs: o.timeoutMs,
    questions,
    arms: o.arms,
    reps: o.reps,
    maxUsd: o.maxUsd,
    spentBefore: keyCheckUsd,
    concurrency: o.concurrency,
    log: o.log,
  });

  const out = o.out ?? (o.dryRun ? join(tmpdir(), "stowaway-agent-eval-dry-run") : join(o.webDir, "..", "..", "results"));
  const meta: RunMeta = {
    date: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
    dry_run: o.dryRun,
    model: o.model,
    max_tokens: o.maxTokens,
    reps: o.reps,
    arms: o.arms,
    questions_file: relative(join(o.webDir, "..", ".."), questionsPath(o.webDir)).replace(/\\/g, "/"),
    questions: questions.length,
    graph_sha256: core.store.sha256,
    commit: git(o.webDir),
    max_usd: o.maxUsd,
    task_cap_usd: o.taskCapUsd,
    key_check_usd: keyCheckUsd,
    prices: { [o.model]: PRICES[o.model], per: "USD per million tokens" },
    command: o.command,
  };
  const w = writeOutputs(out, meta, questions, run);
  o.log(`\n${w.summary.map((s) => `${s.arm} ${s.passed}/${s.scored}`).join(", ")} · $${(run.spent).toFixed(4)} spent${o.dryRun ? " (fake usage)" : ""}`);
  o.log(`Wrote ${w.md}\n      ${w.json}\n      ${w.transcripts}`);
  if (run.stopped) o.log(`Stopped early: ${run.stopped}`);

  if (o.dryRun) {
    // the scripted model is an oracle on the graph arm and wrong on the others: anything else is a harness or grader bug
    const bad = run.results.filter((r) => (r.arm === "graph" ? !r.pass || r.tool_calls.some((c) => !c.ok) : r.pass));
    if (bad.length) {
      o.log(`Dry run FAILED: ${bad.map((r) => `${r.arm} ${r.id} (${r.status}${r.grade ? `, ${r.grade.detail}` : ""}${r.error ? `, ${r.error}` : ""})`).join("; ")}`);
      return 1;
    }
    o.log("Dry run OK: the oracle passed every question on the graph arm, the wrong answers failed every question on the others.");
  }
  return run.stopped && !run.stopped.startsWith("not run") ? 4 : 0;
}

export { ARMS };
