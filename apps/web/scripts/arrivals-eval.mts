// STOWAWAY's arrivals test: given only the coded records up to 2000, can Claude name the species that really got
// their first record in each test place in 2001-2010, and does it do better with the Relate graph tools than with the
// same records as a flat table, with no tools, or with a placebo graph? See src/eval/arrivals/ and
// results/arrivals-2026-12-11/.
//   cd apps/web
//   node --experimental-strip-types scripts/arrivals-eval.mts --dry-run        # no network, no key
//   node --experimental-strip-types scripts/arrivals-eval.mts --max-usd 15     # a real run (ANTHROPIC_API_KEY)
// The modules import the queries as Vite does (?raw), so they are loaded through Vite's module runner.
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const HELP = `Usage: node --experimental-strip-types scripts/arrivals-eval.mts [options]   (from apps/web)

  --dry-run              a scripted fake model: no network, no key; checks the tools, the blinding and the grader
  --check-key            only make the one tiny call that checks ANTHROPIC_API_KEY
  --model ID             default claude-sonnet-5-5
  --max-usd N            the whole run spends at most this, default 15
  --max-usd-per-question N   one arm on one place spends at most this, default 0.06 x the model's output price per MTok
  --limit N              only the first N places
  --only P123,P456       only these places (codes)
  --arms graph,flat,none,placebo   default all four
  --reps N               runs per place and arm, default 1
  --max-tokens N         default 4096 for every arm
  --concurrency N        tasks at once, default 3
  --timeout-s N          one arm on one place, default 420
  --out DIR              default ../../results/arrivals-2026-12-11/<model> (a temporary folder for --dry-run)
  --report DIR           write DIR/TABLES.md from every run's arrivals-eval.json under DIR, and stop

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
const known = new Set(["--dry-run", "--check-key", "--model", "--max-usd", "--max-usd-per-question", "--limit", "--only", "--arms", "--reps", "--max-tokens", "--concurrency", "--timeout-s", "--out", "--report"]);
for (const a of argv) if (a.startsWith("--") && !known.has(a)) throw new Error(`unknown option ${a} (see --help)`);

const webDir = fileURLToPath(new URL("..", import.meta.url));
const { module } = await runnerImport<typeof import("../src/eval/arrivals/main.ts")>(fileURLToPath(new URL("../src/eval/arrivals/main.ts", import.meta.url)), {
  configFile: false,
  root: webDir,
  logLevel: "error",
  resolve: { alias: { "@queries": fileURLToPath(new URL("../../../queries", import.meta.url)) } },
});

const log = (line: string) => console.error(line);
const report = value("--report");
if (report) process.exit(module.combine(report, log));

const arms = (value("--arms") ?? "graph,flat,none,placebo").split(",").map((a) => a.trim());
for (const a of arms) if (!module.ALL_ARMS.includes(a as never)) throw new Error(`--arms takes graph, flat, none and placebo, not ${a}`);
const limit = value("--limit");
const only = value("--only");
const cap = value("--max-usd-per-question");

const code = await module.main({
  webDir,
  dryRun: flag("--dry-run"),
  checkKey: flag("--check-key"),
  model: value("--model") ?? "claude-sonnet-5-5",
  maxTokens: num("--max-tokens", 4096),
  maxUsd: num("--max-usd", 15),
  taskCapUsd: cap === undefined ? null : num("--max-usd-per-question", 0),
  limit: limit === undefined ? null : num("--limit", 0),
  only: only ? only.split(",").map((s) => s.trim().toUpperCase()) : null,
  arms: arms as ("graph" | "flat" | "none" | "placebo")[],
  reps: num("--reps", 1),
  concurrency: num("--concurrency", 3),
  timeoutMs: num("--timeout-s", 420) * 1000,
  out: value("--out") ?? null,
  key: process.env.ANTHROPIC_API_KEY || undefined,
  command: `node --experimental-strip-types scripts/arrivals-eval.mts ${argv.join(" ")}`.trim(),
  log,
});
process.exit(code);
