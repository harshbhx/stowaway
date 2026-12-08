// Claude with the site's own Anthropic key, so a visitor can ask Claude without one. This is the only code
// STOWAWAY runs on a server: the graph, the tools and the trail all stay in the visitor's tab. The route
// adds the key and passes the conversation to Anthropic's Messages API, and nothing else:
//   - the system prompt and the tools are the site's own (agent-spec.json, checked against the agent's
//     source by src/agent/spec.test.ts), never the caller's, so the key can't be borrowed for other work;
//   - only same-origin requests, only the models below, at most MAX_MESSAGES messages, max_tokens fixed;
//   - per-visitor and overall rate limits (Cloudflare's rate-limiting bindings, in wrangler.jsonc);
//   - no logging: neither the question nor the answer is kept.
// The key is a Worker secret on the live site (wrangler secret put ANTHROPIC_API_KEY) and the
// ANTHROPIC_API_KEY environment variable in local development (vite.config.ts). It never reaches the browser.
import spec from "./agent-spec.json";

export const API_URL = "https://api.anthropic.com/v1/messages";
/** The models the site's key may be used with: Opus needs the visitor's own key. */
export const SITE_MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"];
export const MAX_MESSAGES = 60;
export const MAX_BODY = 400_000;
const MAX_TOKENS = 2048;

export interface ClaudeEnv {
  ANTHROPIC_API_KEY?: string;
}

export interface ClaudeOptions {
  /** false when this visitor, or the site as a whole, has asked too often in the last minute */
  allow?: (req: Request) => Promise<boolean>;
  fetch?: typeof fetch;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const fail = (status: number, type: string, message: string) => json(status, { type: "error", error: { type, message } });

type Message = { role?: unknown; content?: unknown };

export async function handleClaude(req: Request, env: ClaudeEnv, o: ClaudeOptions = {}): Promise<Response> {
  const key = env.ANTHROPIC_API_KEY?.trim();
  if (req.method === "GET") return json(200, { available: !!key, models: key ? SITE_MODELS : [] });
  if (req.method !== "POST") return fail(405, "method", "Use GET to ask whether Claude is available, POST to ask it.");

  // a page on this site, and nothing else: browsers send Origin with every POST
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin) return fail(403, "origin", "Ask from the STOWAWAY site.");
  if (!key) return fail(503, "unavailable", "Claude isn't set up on this site.");
  if (o.allow && !(await o.allow(req))) return fail(429, "busy", "Too many questions in the last minute.");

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

  let res: Response;
  try {
    res = await (o.fetch ?? fetch)(API_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: MAX_TOKENS, system: spec.system, tools: spec.tools, messages }),
    });
  } catch {
    return fail(502, "upstream", "Couldn't reach Anthropic's API.");
  }
  if (res.ok) return new Response(res.body, { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });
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
