// The agent evaluation's three arms and its loop. Every arm gets the same model, the same question, the same
// system prompt (the site's own SYSTEM, a short note on which tools this session has, and a note asking for an
// ANSWER line), the same max_tokens, the same 12-round tool loop as the site, and tool results cut at the same
// 9,000 characters. Only the tools differ:
//   graph: the 13 STOWAWAY tools, from the same registry the site and the MCP server use, on the same graph;
//   placebo: the same 13 tools with the same names, schemas, descriptions and system prompt, on a placebo graph whose
//     learned routes are pointed at the wrong places (placebo.ts), a control for "any tool-shaped data helps";
//   flat:  query_table over the same records as flat tables, without links, routes or scores (flat.ts);
//   none:  no tools at all.
import { SYSTEM, toolSpecs } from "../agent/claude";
import { memoryShortlist } from "../agent/shortlist";
import { runTool } from "../agent/steps";
import { forModel, type AgentHost, type ToolContext } from "../agent/tools";
import { FLAT_TOOL, queryTable, type FlatTables } from "./flat";
import { answerLine, grade, type Grade } from "./grade";
import { ApiError, callCeiling, costOf, type ApiRequest, type Block, type Message, type ModelClient, type ToolSpec } from "./model";
import type { Question } from "./questions";

export type Arm = "graph" | "flat" | "none" | "placebo";
/** The arms of the recorded run. The placebo arm is opt-in (--arms graph,flat,none,placebo). */
export const ARMS: Arm[] = ["graph", "flat", "none"];
export const ALL_ARMS: Arm[] = ["graph", "flat", "none", "placebo"];

export const ARM_LABEL: Record<Arm, string> = {
  graph: "graph: the 13 STOWAWAY tools",
  flat: "flat: the same records as tables, one filter tool",
  none: "none: no tools, the model's own knowledge",
  placebo: "placebo: the same 13 tools on a graph with shuffled routes",
};

/** An arm's label, with the tool count of this run (`all`: every tool the site has). */
export const armLabel = (arm: Arm, all = false) =>
  all ? ARM_LABEL[arm].replace("the 13 ", `the ${toolSpecs.length} `).replace("same 13 ", `same ${toolSpecs.length} `) : ARM_LABEL[arm];

const GRAPH_NOTE = "Tools in this session: STOWAWAY's graph tools, as listed.";
export const TOOLS_NOTE: Record<Arm, string> = {
  graph: GRAPH_NOTE,
  /** word for word the graph arm's: the model is not told its tools are a control */
  placebo: GRAPH_NOTE,
  flat:
    "Tools in this session: the graph and its tools (find_place, watch_list, route_evidence, run_cypher and the rest) are not available. " +
    "You have one tool, query_table, over the same records as flat tables (places, species, first records and GBIF records), without the graph's links, learned routes or scores. " +
    "Where the guidance above names a graph tool, do the closest you can with query_table.",
  none: "Tools in this session: none. The graph and its tools are not available, so answer from what you know. Where the guidance above says to use a tool, give your best estimate instead.",
};

export const EVAL_NOTE =
  'This conversation is part of an automated evaluation. Answer the question as well as you can, then end your reply with exactly one line that starts with "ANSWER:" in the form the question asks for. ' +
  "Give your best answer even when you are unsure; never leave the ANSWER line empty.";

export const systemFor = (arm: Arm) => `${SYSTEM}\n\n${TOOLS_NOTE[arm]}\n\n${EVAL_NOTE}`;

/** Tools added to the site after the recorded A/B run (results/AGENT-EVAL.md): left out of the graph arm, so a re-run
 *  offers the same 13 tools the recorded one did and compares like with like. */
export const ADDED_AFTER_RUN = new Set(["how_it_could_get_here"]);

/** The graph and placebo arms get the recorded run's 13 tools, or with `all` every tool the site has. */
export function toolsFor(arm: Arm, all = false): ToolSpec[] {
  if (arm === "graph" || arm === "placebo") return all ? toolSpecs : toolSpecs.filter((t) => !ADDED_AFTER_RUN.has(t.name));
  if (arm === "flat") return [{ name: FLAT_TOOL.name, description: FLAT_TOOL.description, input_schema: FLAT_TOOL.input_schema }];
  return [];
}

/** As src/agent/claude.ts: at most this many rounds of tool calls before giving up. */
export const MAX_TURNS = 12;
const SITE = "https://stowaway.byharsh.cv";

export type Status = "answered" | "no_answer" | "truncated" | "refusal" | "turn_limit" | "cost_cap" | "timeout" | "error" | "skipped";
/** Statuses that say nothing about the model (an outage, a timeout, no budget left): left out of the scores, shown apart. */
export const UNSCORED: Status[] = ["timeout", "error", "skipped"];

export interface ToolCallLog {
  name: string;
  input: unknown;
  ok: boolean;
  error?: string;
  ms: number;
  result_chars: number;
}

export interface TaskResult {
  id: string;
  arm: Arm;
  rep: number;
  category: string;
  status: Status;
  pass: boolean;
  score: number;
  grade: Grade | null;
  answer_line: string | null;
  answer: string;
  turns: number;
  tool_calls: ToolCallLog[];
  usage: { input: number; output: number; cache_write: number; cache_read: number };
  cost_usd: number;
  ms: number;
  model_ms: number;
  tool_ms: number;
  api_attempts: number;
  served_model: string | null;
  stop_reason: string | null;
  refusal_category?: string | null;
  error?: string;
  transcript: Message[];
}

export interface RunDeps {
  client: ModelClient;
  model: string;
  maxTokens: number;
  /** the graph, for the graph arm */
  host: AgentHost | null;
  /** the graph with shuffled routes, for the placebo arm */
  placeboHost?: AgentHost | null;
  /** the flat tables, for the flat arm */
  flat: FlatTables | null;
  /** one arm on one question may spend at most this */
  taskCapUsd: number;
  timeoutMs: number;
  /** offer the graph and placebo arms every tool the site has, not the recorded run's 13 */
  allTools?: boolean;
}

function blank(q: Question, arm: Arm, rep: number): TaskResult {
  return {
    id: q.id,
    arm,
    rep,
    category: q.category,
    status: "error",
    pass: false,
    score: 0,
    grade: null,
    answer_line: null,
    answer: "",
    turns: 0,
    tool_calls: [],
    usage: { input: 0, output: 0, cache_write: 0, cache_read: 0 },
    cost_usd: 0,
    ms: 0,
    model_ms: 0,
    tool_ms: 0,
    api_attempts: 0,
    served_model: null,
    stop_reason: null,
    transcript: [],
  };
}

export const skipped = (q: Question, arm: Arm, rep: number, why: string): TaskResult => ({ ...blank(q, arm, rep), status: "skipped", error: why });

async function runArmTool(arm: Arm, name: string, input: Record<string, unknown>, ctx: ToolContext | null, flat: FlatTables | null): Promise<unknown> {
  if ((arm === "graph" || arm === "placebo") && ctx) return (await runTool(name, input, ctx, () => {})).output;
  if (arm === "flat" && flat && name === FLAT_TOOL.name) return queryTable(flat, input);
  throw new Error(`there is no tool called ${name}`);
}

/** What is kept of a conversation: thinking as its length only, tool results cut at 3,000 characters. */
function keep(messages: Message[]): Message[] {
  return messages.map((m) => ({
    role: m.role,
    content:
      typeof m.content === "string"
        ? m.content
        : m.content.map((b): Block => {
            if (b.type === "thinking" || b.type === "redacted_thinking") return { type: b.type, chars: String(b.thinking ?? b.data ?? "").length };
            if (b.type === "tool_result" && typeof b.content === "string" && b.content.length > 3000) return { ...b, content: `${b.content.slice(0, 3000)}… (kept 3,000 of ${b.content.length} characters)` };
            return b;
          }),
  }));
}

/** One arm answers one question. Throws only when the key or the model is refused, which stops the whole run. */
export async function runTask(q: Question, arm: Arm, rep: number, d: RunDeps): Promise<TaskResult> {
  const t0 = performance.now();
  const r = blank(q, arm, rep);
  const messages: Message[] = [{ role: "user", content: `${q.question}\n\n${q.format}` }];
  const system: ApiRequest["system"] = [{ type: "text", text: systemFor(arm), cache_control: { type: "ephemeral" } }];
  const tools = toolsFor(arm, d.allTools);
  const armHost = arm === "graph" ? d.host : arm === "placebo" ? d.placeboHost ?? null : null;
  const ctx: ToolContext | null = armHost ? { host: armHost, shortlist: memoryShortlist(), baseUrl: SITE } : null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(new Error(`no answer within ${d.timeoutMs / 1000} s`)), d.timeoutMs);
  try {
    for (let turn = 0; ; turn++) {
      if (turn >= MAX_TURNS) {
        r.status = "turn_limit";
        break;
      }
      const req: ApiRequest = { model: d.model, max_tokens: d.maxTokens, system, ...(tools.length ? { tools } : {}), messages, cache_control: { type: "ephemeral" } };
      if (r.cost_usd + callCeiling(req) > d.taskCapUsd) {
        r.status = "cost_cap";
        break;
      }
      const { response, attempts, ms } = await d.client.create(req, ctl.signal, { arm });
      r.turns++;
      r.api_attempts += attempts;
      r.model_ms += ms;
      const u = response.usage;
      r.usage.input += u.input_tokens;
      r.usage.output += u.output_tokens;
      r.usage.cache_write += u.cache_creation_input_tokens ?? 0;
      r.usage.cache_read += u.cache_read_input_tokens ?? 0;
      r.cost_usd += costOf(d.model, u);
      r.served_model = response.model;
      r.stop_reason = response.stop_reason;
      if (response.model !== d.model) throw new Error(`answered by ${response.model}, not ${d.model}`);
      messages.push({ role: "assistant", content: response.content });
      const text = response.content
        .filter((b) => b.type === "text")
        .map((b) => b.text ?? "")
        .join("\n\n")
        .trim();
      if (response.stop_reason === "refusal") {
        r.status = "refusal";
        r.refusal_category = response.stop_details?.category ?? null;
        r.answer = text;
        break;
      }
      const uses = response.content.filter((b) => b.type === "tool_use");
      if (response.stop_reason !== "tool_use" || !uses.length) {
        r.answer = text;
        r.status = response.stop_reason === "max_tokens" ? "truncated" : "answered";
        break;
      }
      // every result of one turn goes back in one message, as the site does
      const results: Block[] = [];
      for (const use of uses) {
        const s = performance.now();
        const input = use.input ?? {};
        try {
          const content = forModel(await runArmTool(arm, String(use.name), input, ctx, d.flat));
          results.push({ type: "tool_result", tool_use_id: use.id, content });
          r.tool_calls.push({ name: String(use.name), input, ok: true, ms: Math.round(performance.now() - s), result_chars: content.length });
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          results.push({ type: "tool_result", tool_use_id: use.id, content: message, is_error: true });
          r.tool_calls.push({ name: String(use.name), input, ok: false, error: message, ms: Math.round(performance.now() - s), result_chars: 0 });
        }
        r.tool_ms += performance.now() - s;
      }
      messages.push({ role: "user", content: results });
    }
  } catch (e) {
    if (e instanceof ApiError && [401, 403, 404].includes(e.status)) throw e;
    r.status = ctl.signal.aborted ? "timeout" : "error";
    r.error = e instanceof Error ? e.message : String(e);
  } finally {
    clearTimeout(timer);
  }
  if (r.status === "answered" || r.status === "truncated") {
    const g = grade(q, r.answer);
    r.grade = g;
    r.pass = g.pass;
    r.score = g.score;
    r.answer_line = answerLine(r.answer);
    if (g.status === "no_answer" && r.status === "answered") r.status = "no_answer";
  }
  r.ms = performance.now() - t0;
  r.transcript = keep(messages);
  return r;
}

export interface EvalOptions extends RunDeps {
  questions: Question[];
  arms: Arm[];
  reps: number;
  /** the whole run may spend at most this, including what was spent before it started (the key check) */
  maxUsd: number;
  spentBefore: number;
  concurrency: number;
  log: (line: string) => void;
}

export interface EvalRun {
  results: TaskResult[];
  spent: number;
  /** why the run stopped early, if it did */
  stopped: string | null;
}

/** Run every arm on every question, question by question so a budget cut leaves the arms equally covered.
 *  A task starts only when what has been spent plus every running task's cap plus its own still fits under
 *  maxUsd, and no task spends more than its cap, so the run can't go over budget. */
export async function runEval(o: EvalOptions): Promise<EvalRun> {
  const tasks = Array.from({ length: o.reps }, (_, rep) => o.questions.flatMap((q) => o.arms.map((arm) => ({ q, arm, rep: rep + 1 })))).flat();
  const results: TaskResult[] = new Array(tasks.length);
  let spent = o.spentBefore;
  let reserved = 0;
  let next = 0;
  let done = 0;
  // set from inside the tasks' callbacks, so kept in an object TypeScript doesn't narrow
  const stop: { fatal: Error | null } = { fatal: null };
  const running = new Set<Promise<void>>();
  while (next < tasks.length && !stop.fatal) {
    if (running.size < o.concurrency && spent + reserved + o.taskCapUsd <= o.maxUsd + 1e-9) {
      const i = next++;
      const { q, arm, rep } = tasks[i];
      reserved += o.taskCapUsd;
      const p: Promise<void> = runTask(q, arm, rep, o)
        .then((r) => {
          results[i] = r;
          spent += r.cost_usd;
          const tools = r.tool_calls.length ? `, ${r.tool_calls.length} tool calls` : "";
          o.log(`[${++done}/${tasks.length}] ${q.id} ${arm}${o.reps > 1 ? ` rep ${rep}` : ""}: ${r.pass ? "pass" : "fail"} (${r.status}${tools}, $${r.cost_usd.toFixed(4)}, ${(r.ms / 1000).toFixed(1)} s; spent $${spent.toFixed(3)})`);
        })
        .catch((e: unknown) => {
          stop.fatal ??= e instanceof Error ? e : new Error(String(e));
        })
        .finally(() => {
          reserved -= o.taskCapUsd;
          running.delete(p);
        });
      running.add(p);
    } else if (running.size) {
      await Promise.race(running);
    } else {
      break;
    }
  }
  await Promise.all(running);
  const why = stop.fatal ? `stopped: ${stop.fatal.message}` : `not run: the budget of $${o.maxUsd} would not cover another task's cap of $${o.taskCapUsd}`;
  for (let i = 0; i < tasks.length; i++) results[i] ??= skipped(tasks[i].q, tasks[i].arm, tasks[i].rep, why);
  const stopped = stop.fatal ? stop.fatal.message : next < tasks.length ? why : null;
  return { results, spent, stopped };
}
