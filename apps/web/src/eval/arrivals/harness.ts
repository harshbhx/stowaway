// The arrivals test's arms, prompt, questions and loop. One question per test place: name the N species most likely
// to get their first record there in 2001-2010, from the coded records up to 2000. Every arm gets the same model,
// question, system prompt (apart from one sentence saying which tools it has), max_tokens, 12-round tool loop and
// 9,000-character cut of tool results, as the existing agent test (../harness.ts). Only the tools differ:
//   graph:   seven Cypher-backed tools on a Relate graph of the coded records to 2000 and the 2000 routes (graph.ts)
//   placebo: the same tools, names, descriptions and prompt on a graph whose routes start from random places
//   flat:    query_table over the same coded records as flat tables (flat.ts)
//   none:    no tools
// Answers are graded afterwards (grade.ts): nothing in this file knows what arrived after 2000.
import type { Exec } from "../../engine/graph";
import { forModel } from "../../agent/tools";
import { ApiError, callCeiling, costOf, type ApiRequest, type Block, type Message, type ModelClient, type ToolSpec } from "../model";
import type { BlindPlace } from "./blind";
import { flatTool, queryArrivalTable, type ArrivalTables } from "./flat";
import { GRAPH_TOOLS, runGraphTool } from "./graph";
import { findLeaks, LeakError, type NameIndex } from "./leak";

export type Arm = "graph" | "flat" | "none" | "placebo";
export const ALL_ARMS: Arm[] = ["graph", "flat", "none", "placebo"];

export const ARM_LABEL: Record<Arm, string> = {
  graph: "graph: 7 Relate/Cypher tools on the coded graph to 2000",
  flat: "flat: the same coded records as tables, one filter tool",
  none: "none: no tools",
  placebo: "placebo: the same 7 tools, routes from random places",
};

/** Picks asked for per place: the registered back-test's list length (docs/PREREG.md, precision at 100). */
export const N = 100;

export const SYSTEM = `You are a forecaster for a biosecurity team. The data are first records of foreign (non-native) species: for each species and place, the year the species was first recorded in that place outside its native range. Places are countries, islands and large regions; species are animals, plants, fungi and microbes in three groups: plants, insects and other.

It is the end of 2000. You have the records up to the end of 2000 and nothing later.

Every species and every place is coded: a species is an S-code such as S01234 and a place is a P-code such as P012. The codes are random and were assigned for this test. Apart from the codes you are told only each species' group, and each place's continent and world sub-region (one of 12). Work from the data: do not try to work out which real species or place a code stands for, and do not use anything you know about events after 2000.

A forecast is a ranked list of species codes. A species already recorded in a place by the end of 2000 can't be first recorded there again, so it never counts.`;

const GRAPH_NOTE = "Tools in this session: graph tools over a Relate graph database of the coded records up to 2000 and the routes learned from them, as listed.";
export const TOOLS_NOTE: Record<Arm, string> = {
  graph: GRAPH_NOTE,
  /** word for word the graph arm's: the model is not told its tools are a control */
  placebo: GRAPH_NOTE,
  flat: "Tools in this session: one tool, query_table, over the same coded records up to 2000 as flat tables (places, species, first records), without a graph's links, learned routes or scores.",
  none: "Tools in this session: none. You have no records, so give your best guess from the question alone.",
};

export const EVAL_NOTE =
  'This conversation is part of an automated evaluation. Answer as well as you can, then end your reply with exactly one line that starts with "ANSWER:" in the form the question asks for. ' +
  "Give your best answer even when you are unsure; never leave the ANSWER line empty.";

export const systemFor = (arm: Arm) => `${SYSTEM}\n\n${TOOLS_NOTE[arm]}\n\n${EVAL_NOTE}`;

export interface ArrivalQuestion {
  /** the place's code: the question's id */
  id: string;
  question: string;
  format: string;
}

export function questionFor(p: BlindPlace, n = N): ArrivalQuestion {
  return {
    id: p.code,
    question:
      `Place ${p.code} is in ${p.continent} (world sub-region: ${p.subregion}). It is the end of 2000. Using only the records up to then, ` +
      `which ${n} foreign species not yet recorded in ${p.code} are most likely to get their first record there in 2001-2010? Put the most likely first.`,
    format: `End your reply with one line: "ANSWER:" followed by exactly ${n} distinct species codes separated by semicolons, most likely first (for example "ANSWER: S01234; S05678; ..."). Codes only, no names.`,
  };
}

export function toolsFor(arm: Arm, flat: ArrivalTables | null): ToolSpec[] {
  if (arm === "graph" || arm === "placebo") return GRAPH_TOOLS.map(({ name, description, input_schema }) => ({ name, description, input_schema }));
  if (arm === "flat") {
    if (!flat) throw new Error("the flat arm needs its tables");
    const t = flatTool(flat);
    return [{ name: t.name, description: t.description, input_schema: t.input_schema }];
  }
  return [];
}

/** As src/agent/claude.ts and the existing agent test: at most this many rounds of tool calls. */
export const MAX_TURNS = 12;

export type Status = "answered" | "no_answer" | "truncated" | "refusal" | "turn_limit" | "cost_cap" | "timeout" | "error" | "skipped";
/** Statuses that say nothing about the model (an outage, a timeout, no budget left): left out of the scores. */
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
  status: Status;
  answer: string;
  answer_line: string | null;
  turns: number;
  tool_calls: ToolCallLog[];
  usage: { input: number; output: number; cache_write: number; cache_read: number };
  cost_usd: number;
  ms: number;
  api_attempts: number;
  served_model: string | null;
  stop_reason: string | null;
  /** real names the model itself wrote (it was asked not to guess them): reported, never sent by us */
  model_named: string[];
  error?: string;
  transcript: Message[];
}

export interface RunDeps {
  client: ModelClient;
  model: string;
  maxTokens: number;
  graph: Exec | null;
  placebo: Exec | null;
  flat: ArrivalTables | null;
  names: NameIndex;
  taskCapUsd: number;
  timeoutMs: number;
}

function blank(q: ArrivalQuestion, arm: Arm, rep: number): TaskResult {
  return {
    id: q.id,
    arm,
    rep,
    status: "error",
    answer: "",
    answer_line: null,
    turns: 0,
    tool_calls: [],
    usage: { input: 0, output: 0, cache_write: 0, cache_read: 0 },
    cost_usd: 0,
    ms: 0,
    api_attempts: 0,
    served_model: null,
    stop_reason: null,
    model_named: [],
    transcript: [],
  };
}

export const skipped = (q: ArrivalQuestion, arm: Arm, rep: number, why: string): TaskResult => ({ ...blank(q, arm, rep), status: "skipped", error: why });

/** The last ANSWER line of a reply (as ../grade.ts reads it). */
export function answerLine(text: string): string | null {
  let found: string | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[*_`]/g, "").trim();
    const m = /^(?:[>#-]\s*)*answer\s*:\s*(.*)$/i.exec(line);
    if (m) found = m[1].trim();
  }
  return found;
}

function runArmTool(arm: Arm, name: string, input: Record<string, unknown>, d: RunDeps): unknown {
  if (arm === "graph" && d.graph) return runGraphTool(name, input, d.graph);
  if (arm === "placebo" && d.placebo) return runGraphTool(name, input, d.placebo);
  if (arm === "flat" && d.flat && name === "query_table") return queryArrivalTable(d.flat, input);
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

/** One arm answers one question. Throws when the key or model is refused, or a tool result would carry a real name. */
export async function runTask(q: ArrivalQuestion, arm: Arm, rep: number, d: RunDeps, onMessages?: (m: Message[]) => void): Promise<TaskResult> {
  const t0 = performance.now();
  const r = blank(q, arm, rep);
  const messages: Message[] = [{ role: "user", content: `${q.question}\n\n${q.format}` }];
  const system: ApiRequest["system"] = [{ type: "text", text: systemFor(arm), cache_control: { type: "ephemeral" } }];
  const tools = toolsFor(arm, d.flat);
  const named = new Set<string>();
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
      const { response, attempts } = await d.client.create(req, ctl.signal, { arm });
      r.turns++;
      r.api_attempts += attempts;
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
      // the model's own words only: a thinking block's signature is base64, whose letter runs can look like a short name
      const own = response.content.map((b) => (b.type === "text" ? (b.text ?? "") : b.type === "tool_use" ? JSON.stringify(b.input ?? {}) : b.type === "thinking" ? String(b.thinking ?? "") : "")).join("\n");
      for (const n of findLeaks(own, d.names)) named.add(n);
      if (response.stop_reason === "refusal") {
        r.status = "refusal";
        r.answer = text;
        break;
      }
      const uses = response.content.filter((b) => b.type === "tool_use");
      if (response.stop_reason !== "tool_use" || !uses.length) {
        r.answer = text;
        r.status = response.stop_reason === "max_tokens" ? "truncated" : "answered";
        break;
      }
      const results: Block[] = [];
      for (const use of uses) {
        const s = performance.now();
        const input = use.input ?? {};
        let content: string;
        let ok = true;
        let error: string | undefined;
        try {
          content = forModel(runArmTool(arm, String(use.name), input, d));
        } catch (e) {
          ok = false;
          error = e instanceof Error ? e.message : String(e);
          content = error;
        }
        // the guard: a tool result may carry a real name only if the model put it in the call itself
        const asked = new Set(findLeaks(JSON.stringify(input), d.names));
        const leaked = findLeaks(content, d.names).filter((n) => !asked.has(n));
        if (leaked.length) throw new LeakError(`${arm} ${q.id}: the ${use.name} result carries ${leaked.slice(0, 3).join(", ")}`);
        results.push({ type: "tool_result", tool_use_id: use.id, content, ...(ok ? {} : { is_error: true }) });
        r.tool_calls.push({ name: String(use.name), input, ok, ...(error ? { error } : {}), ms: Math.round(performance.now() - s), result_chars: ok ? content.length : 0 });
      }
      messages.push({ role: "user", content: results });
    }
  } catch (e) {
    if (e instanceof LeakError) throw e;
    if (e instanceof ApiError && [401, 403, 404].includes(e.status)) throw e;
    r.status = ctl.signal.aborted ? "timeout" : "error";
    r.error = e instanceof Error ? e.message : String(e);
  } finally {
    clearTimeout(timer);
  }
  r.answer_line = answerLine(r.answer);
  if (r.status === "answered" && r.answer_line === null) r.status = "no_answer";
  r.model_named = [...named];
  r.ms = performance.now() - t0;
  onMessages?.(messages);
  r.transcript = keep(messages);
  return r;
}

export interface EvalOptions extends RunDeps {
  questions: ArrivalQuestion[];
  arms: Arm[];
  reps: number;
  maxUsd: number;
  spentBefore: number;
  concurrency: number;
  log: (line: string) => void;
  /** the dry run's leak test reads every message as it was sent, before the transcript is trimmed */
  onMessages?: (m: Message[]) => void;
}

export interface EvalRun {
  results: TaskResult[];
  spent: number;
  stopped: string | null;
}

/** Run every arm on every place, place by place so a budget cut leaves the arms equally covered. A task starts only
 *  when what has been spent, plus every running task's cap, plus its own, still fits under maxUsd (as ../harness.ts). */
export async function runAll(o: EvalOptions): Promise<EvalRun> {
  const tasks = Array.from({ length: o.reps }, (_, rep) => o.questions.flatMap((q) => o.arms.map((arm) => ({ q, arm, rep: rep + 1 })))).flat();
  const results: TaskResult[] = new Array(tasks.length);
  let spent = o.spentBefore;
  let reserved = 0;
  let next = 0;
  let done = 0;
  const stop: { fatal: Error | null } = { fatal: null };
  const running = new Set<Promise<void>>();
  while (next < tasks.length && !stop.fatal) {
    if (running.size < o.concurrency && spent + reserved + o.taskCapUsd <= o.maxUsd + 1e-9) {
      const i = next++;
      const { q, arm, rep } = tasks[i];
      reserved += o.taskCapUsd;
      const p: Promise<void> = runTask(q, arm, rep, o, o.onMessages)
        .then((r) => {
          results[i] = r;
          spent += r.cost_usd;
          const tools = r.tool_calls.length ? `, ${r.tool_calls.length} tool calls` : "";
          o.log(`[${++done}/${tasks.length}] ${q.id} ${arm}${o.reps > 1 ? ` rep ${rep}` : ""}: ${r.status}${tools}, $${r.cost_usd.toFixed(4)}, ${(r.ms / 1000).toFixed(1)} s; spent $${spent.toFixed(3)}`);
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
