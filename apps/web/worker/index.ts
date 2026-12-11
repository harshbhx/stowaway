// The live site's Worker. Cloudflare serves every file in apps/web/dist directly; only /api/* runs this
// (wrangler.jsonc: assets.run_worker_first). There are four routes: /api/claude (claude.ts), Claude on the site's key,
// and /api/pulse (pulse.ts), a few anonymous weekly counts, both keeping what they keep in the KV namespace PULSE; and
// /api/live-score (live.ts), which only reads the daily early-signals value from the same namespace.
// It also passes /mcp, the public MCP endpoint, unchanged to the Worker "stowaway-mcp" (deploy/mcp) over a service binding.
import { handleClaude, type ClaudeEnv } from "./claude";
import { feedScope, handleFeed } from "./feeds";
import { handleLive } from "./live";
import { handlePulse, pulse, type KV } from "./pulse";

interface RateLimit {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}

interface Env extends ClaudeEnv {
  ASSETS: { fetch(req: Request): Promise<Response> };
  /** each visitor (by IP): model calls per minute; also, under its own key, counts sent to /api/pulse */
  ASK_VISITOR?: RateLimit;
  /** the whole site: model calls per minute */
  ASK_SITE?: RateLimit;
  /** the pulse and the cache of answers */
  PULSE?: KV;
  /** the Worker "stowaway-mcp", in front of the MCP server's container */
  MCP?: { fetch(req: Request): Promise<Response> };
}

interface Ctx {
  waitUntil(work: Promise<unknown>): void;
}

export default {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(req.url);
    const later = (work: Promise<unknown>) => ctx.waitUntil(work);
    // the IP is only a key for the rate limiter, which counts in memory for a minute; it is never stored
    const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
    if (url.pathname === "/mcp") {
      if (!env.MCP) {
        const body = { jsonrpc: "2.0", error: { code: -32000, message: "The MCP server is not available here." }, id: null };
        return new Response(JSON.stringify(body), { status: 503, headers: { "content-type": "application/json", "cache-control": "no-store" } });
      }
      return env.MCP.fetch(req);
    }
    if (url.pathname === "/api/pulse") {
      return handlePulse(req, env, {
        waitUntil: later,
        allow: async () => (await env.ASK_VISITOR?.limit({ key: `pulse:${ip}` }))?.success ?? true,
      });
    }
    if (url.pathname === "/api/live-score") {
      // the snapshot that shipped with the site is a static file; the daily value is in KV (written by a job in another repo)
      const snapshot = async () => (await env.ASSETS.fetch(new Request(new URL("/live-snapshot.json", req.url)))).json();
      return handleLive(req, { kv: env.PULSE, snapshot });
    }
    if (url.pathname.startsWith("/feeds/")) {
      // Atom feeds of the early signals, built from the same KV value; the edge keeps each for an hour (no writes to KV)
      if (feedScope(url.pathname) == null) return handleFeed(req, { kv: env.PULSE, places: async () => null });
      const edge = (globalThis as { caches?: { default?: { match(r: Request): Promise<Response | undefined>; put(r: Request, res: Response): Promise<void> } } }).caches?.default;
      const key = new Request(url.origin + url.pathname, { method: "GET" });
      const hit = req.method === "GET" ? await edge?.match(key).catch(() => undefined) : undefined;
      if (hit) return hit;
      const places = async () => (await env.ASSETS.fetch(new Request(new URL("/graph/places.json", req.url)))).json();
      const res = await handleFeed(req, { kv: env.PULSE, places });
      if (res.status === 200 && req.method === "GET" && edge) later(edge.put(key, res.clone()).catch(() => undefined));
      return res;
    }
    if (url.pathname !== "/api/claude") return env.ASSETS.fetch(req);
    return handleClaude(req, env, {
      waitUntil: later,
      count: (c) => pulse.add(env.PULSE, c, later),
      allow: async () => {
        const visitor = (await env.ASK_VISITOR?.limit({ key: ip }))?.success ?? true;
        const site = visitor && ((await env.ASK_SITE?.limit({ key: "site" }))?.success ?? true);
        return visitor && site;
      },
    });
  },
};
