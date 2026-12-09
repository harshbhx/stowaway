// The model side of the agent evaluation: the Messages API over fetch (the way src/agent/claude.ts and
// worker/claude.ts already call it), prices and costs from the API's own usage counts, and a scripted fake
// model for the dry run, which needs no network and no key.
// The key is passed in by the caller and only ever goes into the x-api-key header: it is never printed,
// logged or written anywhere, and no error message includes it.
import { oracleAnswer } from "./grade";
import type { Question } from "./questions";

export const API_URL = "https://api.anthropic.com/v1/messages";

export interface Block {
  type: string;
  text?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
  tool_use_id?: string;
  content?: unknown;
  is_error?: boolean;
  [k: string]: unknown;
}

export interface Message {
  role: "user" | "assistant";
  content: string | Block[];
}

export interface ToolSpec {
  name: string;
  description: string;
  input_schema: unknown;
}

export interface ApiRequest {
  model: string;
  max_tokens: number;
  system?: string | { type: "text"; text: string; cache_control?: { type: "ephemeral" } }[];
  tools?: ToolSpec[];
  messages: Message[];
  cache_control?: { type: "ephemeral" };
}

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

export interface ApiResponse {
  id: string;
  model: string;
  content: Block[];
  stop_reason: string | null;
  stop_details?: { type?: string; category?: string | null; explanation?: string | null } | null;
  usage: Usage;
}

export interface ModelClient {
  readonly fake: boolean;
  /** `ctx.arm` is for the scripted fake only (the placebo arm's tools look like the graph arm's); it is never sent */
  create(req: ApiRequest, signal?: AbortSignal, ctx?: { arm?: string }): Promise<{ response: ApiResponse; attempts: number; ms: number }>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly type: string;
  readonly attempts: number;
  constructor(message: string, status: number, type: string, attempts: number) {
    super(message);
    this.status = status;
    this.type = type;
    this.attempts = attempts;
  }
}

/** US dollars per million tokens, first-party API (claude-api skill's model table, cached 2026-11-03, see PRICES_AS_OF).
 *  Cache writes are the 5-minute TTL's 1.25 times input. */
export const PRICES_AS_OF = "2026-11-03";
export const PRICES: Record<string, { input: number; output: number; cache_write: number; cache_read: number }> = {
  "claude-sonnet-5-5": { input: 2, output: 10, cache_write: 2.5, cache_read: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cache_write: 0.125, cache_read: 0.01 },
  "claude-opus-5-5": { input: 4, output: 20, cache_write: 5, cache_read: 0.2 },
};

export function priceOf(model: string) {
  const p = PRICES[model];
  if (!p) throw new Error(`no price for ${model}: add it to PRICES in src/eval/model.ts (known: ${Object.keys(PRICES).join(", ")})`);
  return p;
}

export function costOf(model: string, u: Usage): number {
  const p = priceOf(model);
  return (u.input_tokens * p.input + u.output_tokens * p.output + (u.cache_creation_input_tokens ?? 0) * p.cache_write + (u.cache_read_input_tokens ?? 0) * p.cache_read) / 1e6;
}

/** An upper bound on one call's cost before it is made: every input character as 0.4 tokens (real text and JSON
 *  run nearer 0.25 to 0.3), all of it written to the cache, and max_tokens of output. */
export function callCeiling(req: ApiRequest): number {
  const p = priceOf(req.model);
  const chars = JSON.stringify([req.system, req.tools, req.messages]).length;
  return (chars * 0.4 * Math.max(p.input, p.cache_write) + req.max_tokens * p.output) / 1e6;
}

const RETRY = new Set([408, 409, 429, 500, 502, 503, 504, 529]);
const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), reject(signal.reason ?? new Error("aborted"))), { once: true });
  });

/** The Messages API with the caller's key. Retries rate limits, overloads and server errors with backoff. */
export function anthropicClient(key: string, o: { fetch?: typeof fetch; maxAttempts?: number } = {}): ModelClient {
  const doFetch = o.fetch ?? fetch;
  const maxAttempts = o.maxAttempts ?? 4;
  return {
    fake: false,
    async create(req, signal) {
      for (let attempt = 1; ; attempt++) {
        const t0 = performance.now();
        let res: Response;
        try {
          res = await doFetch(API_URL, {
            method: "POST",
            signal,
            headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
            body: JSON.stringify(req),
          });
        } catch (e) {
          if (signal?.aborted || attempt >= maxAttempts) throw new ApiError(`couldn't reach Anthropic's API: ${(e as Error).message}`, 0, "connection", attempt);
          await sleep(1000 * 2 ** attempt, signal);
          continue;
        }
        if (res.ok) return { response: (await res.json()) as ApiResponse, attempts: attempt, ms: performance.now() - t0 };
        let type = "";
        let message = "";
        try {
          const body = (await res.json()) as { error?: { type?: string; message?: string } };
          type = body.error?.type ?? "";
          message = body.error?.message ?? "";
        } catch {
          // no JSON body
        }
        if (RETRY.has(res.status) && attempt < maxAttempts) {
          const after = Number(res.headers.get("retry-after"));
          const wait = Number.isFinite(after) && after > 0 ? Math.min(after, 60) * 1000 : Math.min(30_000, 1000 * 2 ** attempt) * (0.5 + Math.random());
          await sleep(wait, signal);
          continue;
        }
        throw new ApiError(`Anthropic's API answered ${res.status}${type ? ` ${type}` : ""}${message ? `: ${message}` : ""}`, res.status, type, attempt);
      }
    },
  };
}

/** One tiny call before a real run, to learn whether the key works for this model. Returns its cost. */
export async function checkKey(client: ModelClient, model: string): Promise<number> {
  try {
    const { response } = await client.create({ model, max_tokens: 16, messages: [{ role: "user", content: "Reply with the word OK." }] });
    return costOf(model, response.usage);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      throw new ApiError("Anthropic refused ANTHROPIC_API_KEY (401 authentication_error). Set a working key and run again; nothing was spent.", 401, e.type, e.attempts);
    }
    if (e instanceof ApiError && (e.status === 403 || e.status === 404)) {
      throw new ApiError(`This key can't use ${model} (${e.status}). Pick another model with --model, or another key.`, e.status, e.type, e.attempts);
    }
    throw e;
  }
}

/** The dry run's scripted model, by arm:
 *  - placebo: makes the same reference tool calls as graph (on the placebo graph), then gives a wrong answer (every question should fail);
 *  - graph: makes the question's reference tool calls on the real graph, then gives the gold answer (an oracle:
 *    every question should pass, which checks the tools, the loop and the grader together);
 *  - flat: makes one real query_table call, then gives a plausible wrong answer (every question should fail);
 *  - none: gives no usable answer, half with no ANSWER line at all (every question should fail). */
export function fakeClient(questions: Question[]): ModelClient {
  const byText = new Map(questions.map((q) => [`${q.question}\n\n${q.format}`, q]));
  let n = 0;
  return {
    fake: true,
    async create(req, _signal, ctx) {
      const first = req.messages[0];
      const q = byText.get(typeof first.content === "string" ? first.content : "");
      if (!q) throw new ApiError("the fake model got a question it doesn't know", 400, "invalid_request_error", 1);
      const turn = req.messages.filter((m) => m.role === "assistant").length;
      const tools = new Set((req.tools ?? []).map((t) => t.name));
      const arm = tools.has("query_table") ? "flat" : tools.size ? (ctx?.arm === "placebo" ? "placebo" : "graph") : "none";
      let content: Block[];
      if ((arm === "graph" || arm === "placebo") && turn === 0) {
        content = [{ type: "text", text: "Looking it up in the graph." }, ...q.reference_calls.map((c, i) => ({ type: "tool_use", id: `toolu_fake_${++n}_${i}`, name: c.name, input: c.input }))];
      } else if (arm === "flat" && turn === 0) {
        content = [{ type: "tool_use", id: `toolu_fake_${++n}`, name: "query_table", input: { table: "first_records", where: [{ column: "year", op: "between", value: [2001, 2010] }], group_by: "place", limit: 5 } }];
      } else if (arm === "graph") {
        content = [{ type: "text", text: `From the graph.\n\n${oracleAnswer(q)}` }];
      } else if (arm === "flat" || arm === "placebo") {
        content = [{ type: "text", text: `A guess from the tables.\n\n${wrongAnswer(q)}` }];
      } else {
        content = [{ type: "text", text: n++ % 2 ? "I can't say without the data." : "ANSWER: I don't know" }];
      }
      const usage = { input_tokens: Math.ceil(JSON.stringify(req).length / 4), output_tokens: Math.ceil(JSON.stringify(content).length / 4), cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
      return {
        response: { id: `msg_fake_${n}`, model: req.model, content, stop_reason: content.some((b) => b.type === "tool_use") ? "tool_use" : "end_turn", usage },
        attempts: 1,
        ms: 0,
      };
    },
  };
}

/** A plausible answer that the grader must fail: the right shape with the wrong content. */
function wrongAnswer(q: Question): string {
  const { rule, gold } = q;
  if (gold.kind === "number") return `ANSWER: ${gold.value * 2 + 7}`;
  const last = gold.items[gold.items.length - 1];
  switch (rule.kind) {
    case "item":
      return "ANSWER: Atlantis";
    case "set":
      return `ANSWER: ${gold.items.length > 1 ? last.name : "Vespa mandarinia"}`;
    case "topk":
      return `ANSWER: ${[last.name, "Atlantis", "Lemuria", "Hy-Brasil", "Thule"].slice(0, rule.k).join("; ")}`;
    default:
      return "ANSWER: 0";
  }
}
