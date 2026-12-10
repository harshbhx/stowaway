// STOWAWAY's agent evaluation: does Claude answer a biosecurity officer's questions better with the graph's
// tools than with the same records as flat tables, or with no tools? See src/eval/ and results/AGENT-EVAL.md.
//   cd apps/web
//   node --experimental-strip-types scripts/agent-eval.mts --dry-run         # no network, no key
//   node --experimental-strip-types scripts/agent-eval.mts                   # the real run (ANTHROPIC_API_KEY)
// The eval's modules import the queries as Vite does (?raw), so they are loaded through Vite's module runner.
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const HELP = `Usage: node --experimental-strip-types scripts/agent-eval.mts [options]   (from apps/web)

  --dry-run              a scripted fake model: no network, no key; checks the harness, tools and grader
  --write-gold           recompute the gold answers on the graph and write eval/questions.json
  --check-key            only make the one tiny call that checks ANTHROPIC_API_KEY
  --model ID             default claude-sonnet-5-5
  --max-usd N            the whole run spends at most this, default 5
  --max-usd-per-question N   one arm on one question spends at most this, default 0.25
  --limit N              only the first N questions
  --only ID,ID           only these questions
  --arms graph,flat,none,placebo   default graph,flat,none; placebo = the graph tools on a graph with shuffled routes (a control)
  --reps N               runs per question, default 1
  --tools recorded|all   recorded (default): the 13 tools of the recorded run; all: every tool the site has
  --max-tokens N         default 4096 for every arm (the site sends 2048)
  --concurrency N        tasks at once, default 3
  --timeout-s N          one arm on one question, default 300
  --out DIR              default ../../results (a temporary folder for --dry-run)

The key is read only from the ANTHROPIC_API_KEY environment variable and is never printed, logged or stored.`;

const argv = process.argv.slice(2);
if (argv.includes("--help") || argv.includes("-h")) {
  console.log(HELP);
  process.exit(0);
}
const flag = (name: string) => argv.includes(name);
function value(name: string): string | undefined {
  const i = argv.indexOf(name);
  if (i < 0) return undefined;
  const v = argv[i + 1];
  if (v === undefined || v.startsWith("--")) throw new Error(`${name} needs a value`);
  return v;
}
function num(name: string, def: number): number {
  const v = value(name);
  if (v === undefined) return def;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${name} must be a positive number`);
  return n;
}
const known = new Set(["--dry-run", "--write-gold", "--check-key", "--model", "--max-usd", "--max-usd-per-question", "--limit", "--only", "--arms", "--reps", "--max-tokens", "--concurrency", "--timeout-s", "--out", "--tools"]);
for (const a of argv) if (a.startsWith("--") && !known.has(a)) throw new Error(`unknown option ${a} (see --help)`);

const webDir = fileURLToPath(new URL("..", import.meta.url));
const { module } = await runnerImport<typeof import("../src/eval/main.ts")>(fileURLToPath(new URL("../src/eval/main.ts", import.meta.url)), {
  configFile: false,
  root: webDir,
  logLevel: "error",
  resolve: { alias: { "@queries": fileURLToPath(new URL("../../../queries", import.meta.url)) } },
});

const arms = (value("--arms") ?? "graph,flat,none").split(",").map((a) => a.trim());
for (const a of arms) if (!module.ALL_ARMS.includes(a as never)) throw new Error(`--arms takes graph, flat, none and placebo, not ${a}`);
const tools = value("--tools") ?? "recorded";
if (tools !== "recorded" && tools !== "all") throw new Error(`--tools takes recorded or all, not ${tools}`);
const limit = value("--limit");
const only = value("--only");

const code = await module.main({
  webDir,
  writeGold: flag("--write-gold"),
  dryRun: flag("--dry-run"),
  checkKey: flag("--check-key"),
  model: value("--model") ?? "claude-sonnet-5-5",
  maxTokens: num("--max-tokens", 4096),
  maxUsd: num("--max-usd", 5),
  taskCapUsd: num("--max-usd-per-question", 0.25),
  limit: limit === undefined ? null : num("--limit", 0),
  only: only ? only.split(",").map((s) => s.trim()) : null,
  arms: arms as ("graph" | "flat" | "none" | "placebo")[],
  reps: num("--reps", 1),
  concurrency: num("--concurrency", 3),
  timeoutMs: num("--timeout-s", 300) * 1000,
  allTools: tools === "all",
  out: value("--out") ?? null,
  key: process.env.ANTHROPIC_API_KEY || undefined,
  command: `node --experimental-strip-types scripts/agent-eval.mts ${argv.join(" ")}`.trim(),
  log: (line: string) => console.error(line),
});
process.exit(code);
