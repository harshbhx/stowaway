// The live site's Worker. Cloudflare serves every file in apps/web/dist directly; only /api/* runs this
// (wrangler.jsonc: assets.run_worker_first). There are two routes: /api/claude (claude.ts), Claude on the site's key,
// and /api/pulse (pulse.ts), a few anonymous weekly counts. Both keep what they keep in the KV namespace PULSE.
import { handleClaude, type ClaudeEnv } from "./claude";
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
    if (url.pathname === "/api/pulse") {
      return handlePulse(req, env, {
        waitUntil: later,
        allow: async () => (await env.ASK_VISITOR?.limit({ key: `pulse:${ip}` }))?.success ?? true,
      });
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
