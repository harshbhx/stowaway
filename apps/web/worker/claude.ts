// Claude with the site's own Anthropic key, so a visitor can ask Claude without one. With /api/pulse (pulse.ts), this
// is the only code STOWAWAY runs on a server: the graph, the tools and the trail all stay in the visitor's tab. The
// route adds the key and passes the conversation to Anthropic's Messages API, and nothing else:
//   - the system prompt and the tools are the site's own (agent-spec.json, checked against the agent's
//     source by src/agent/spec.test.ts), never the caller's, so the key can't be borrowed for other work;
//   - only same-origin requests, only the models below, at most MAX_MESSAGES messages, max_tokens fixed;
//   - per-visitor and overall rate limits (Cloudflare's rate-limiting bindings, in wrangler.jsonc);
//   - no logging: neither the question nor the answer is logged.
// One thing is kept: a cache of answers in Cloudflare KV (the PULSE binding), so a question asked again with the
// same lookups (the suggested questions, above all) is answered at once without spending the key. Its key is the
// SHA-256 of the exact body sent to Anthropic (the model, the messages and the site's whole prompt and tools, so a
// new prompt or tool starts afresh), its value Anthropic's reply, for CACHE_TTL. Only a 200 reply to a request
// within the caps is kept. A hit isn't charged to the rate limits, which guard the key's spending; it costs one KV
// read. Each new answer costs one of the namespace's daily writes (about 1,000 on the free plan, shared with the
// pulse); when they run out, the put fails and the answer simply isn't kept.
// The key is a Worker secret on the live site (wrangler secret put ANTHROPIC_API_KEY) and the
// ANTHROPIC_API_KEY environment variable in local development (vite.config.ts). It never reaches the browser.
import spec from "./agent-spec.json" with { type: "json" };
import type { KV, Later } from "./pulse";

export const API_URL = "https://api.anthropic.com/v1/messages";
/** The models the site's key may be used with: Opus needs the visitor's own key. */
export const SITE_MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"];
export const MAX_MESSAGES = 60;
export const MAX_BODY = 400_000;
const MAX_TOKENS = 2048;
/** how long an answer stays in the cache: 7 days */
export const CACHE_TTL = 7 * 24 * 3600;

export interface ClaudeEnv {
  ANTHROPIC_API_KEY?: string;
  /** Cloudflare KV: the cache of answers (and the pulse, pulse.ts). Without it nothing is cached. */
  PULSE?: KV;
}

export interface ClaudeOptions {
  /** false when this visitor, or the site as a whole, has asked too often in the last minute */
  allow?: (req: Request) => Promise<boolean>;
  fetch?: typeof fetch;
  /** ctx.waitUntil: an answer is stored in the cache after the response */
  waitUntil?: Later;
  /** count an answer for the pulse, and whether it came from the cache */
  count?: (counts: { answers: number; cached: number }) => void;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const fail = (status: number, type: string, message: string) => json(status, { type: "error", error: { type, message } });
const reply = (text: string, cache: "hit" | "miss") =>
  new Response(text, { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store", "x-stowaway-cache": cache } });

type Message = { role?: unknown; content?: unknown };

/** The cache's key for one request to Anthropic: the SHA-256 of the exact body sent. */
export async function cacheKey(upstream: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(upstream));
  return `answer:${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Anthropic's reply, if it is a message (JSON with content); null otherwise. */
function message(text: string): { stop_reason?: unknown } | null {
  try {
    const m = JSON.parse(text) as { content?: unknown; stop_reason?: unknown } | null;
    return m && typeof m === "object" && Array.isArray(m.content) ? m : null;
  } catch {
    return null;
  }
}

export async function handleClaude(req: Request, env: ClaudeEnv, o: ClaudeOptions = {}): Promise<Response> {
  const key = env.ANTHROPIC_API_KEY?.trim();
  if (req.method === "GET") return json(200, { available: !!key, models: key ? SITE_MODELS : [] });
  if (req.method !== "POST") return fail(405, "method", "Use GET to ask whether Claude is available, POST to ask it.");

  // a page on this site, and nothing else: browsers send Origin with every POST
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin) return fail(403, "origin", "Ask from the STOWAWAY site.");
  if (!key) return fail(503, "unavailable", "Claude isn't set up on this site.");

  const text = await req.text();
  if (text.length > MAX_BODY) return fail(413, "too_long", "This conversation is too long.");
  let body: { model?: unknown; messages?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return fail(400, "body", "The request isn't JSON.");
  }
  const model = typeof body.model === "string" ? body.model : "";
  if (!SITE_MODELS.includes(model)) return fail(400, "model", `The site's key works with ${SITE_MODELS.join(" and ")}.`);
  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) return fail(400, "messages", "No messages.");
  if (messages.length > MAX_MESSAGES) return fail(413, "too_long", "This conversation is too long.");
  const ok = (m: Message) => (m.role === "user" || m.role === "assistant") && (typeof m.content === "string" || Array.isArray(m.content));
  if (!messages.every((m) => m && typeof m === "object" && ok(m as Message))) return fail(400, "messages", "A message isn't in the Messages API's shape.");

  // the exact body Anthropic gets; the same body always gets the same answer from the cache
  const upstream = JSON.stringify({ model, max_tokens: MAX_TOKENS, system: spec.system, tools: spec.tools, messages });
  const kv = env.PULSE;
  const id = kv ? await cacheKey(upstream) : null;
  if (kv && id) {
    const hit = await kv.get(id).catch(() => null);
    const m = hit ? message(hit) : null;
    if (hit && m) {
      if (m.stop_reason === "end_turn") o.count?.({ answers: 1, cached: 1 });
      return reply(hit, "hit");
    }
  }

  // only a question that costs the key counts against the rate limits
  if (o.allow && !(await o.allow(req))) return fail(429, "busy", "Too many questions in the last minute.");

  let res: Response;
  try {
    res = await (o.fetch ?? fetch)(API_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: upstream,
    });
  } catch {
    return fail(502, "upstream", "Couldn't reach Anthropic's API.");
  }
  if (res.ok) {
    let answer: string;
    try {
      answer = await res.text();
    } catch {
      return fail(502, "upstream", "Anthropic's API is having trouble.");
    }
    const m = message(answer);
    if (res.status === 200 && m && kv && id) (o.waitUntil ?? ((w) => void w))(kv.put(id, answer, { expirationTtl: CACHE_TTL }).catch(() => {}));
    if (m?.stop_reason === "end_turn") o.count?.({ answers: 1, cached: 0 });
    return reply(answer, "miss");
  }
  // the caller learns what happened, never anything about the key
  let detail = "";
  try {
    detail = ((await res.json()) as { error?: { message?: string } }).error?.message ?? "";
  } catch {
    // no JSON body
  }
  if (res.status === 401 || res.status === 403) return fail(502, "site_key", "Anthropic refused the site's key.");
  if (res.status === 429 || res.status === 529) return fail(429, "busy", "Anthropic is busy for the site's key.");
  if (res.status === 400) return fail(400, "request", detail || "Anthropic refused the request.");
  return fail(502, "upstream", "Anthropic's API is having trouble.");
}
