// The live site's Worker. Cloudflare serves every file in apps/web/dist directly; only /api/* runs this
// (wrangler.jsonc: assets.run_worker_first), and the only route is /api/claude (see claude.ts).
import { handleClaude, type ClaudeEnv } from "./claude";

interface RateLimit {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}

interface Env extends ClaudeEnv {
  ASSETS: { fetch(req: Request): Promise<Response> };
  /** each visitor (by IP): model calls per minute */
  ASK_VISITOR?: RateLimit;
  /** the whole site: model calls per minute */
  ASK_SITE?: RateLimit;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname !== "/api/claude") return env.ASSETS.fetch(req);
    return handleClaude(req, env, {
      allow: async (r) => {
        const ip = r.headers.get("cf-connecting-ip") ?? "unknown";
        const visitor = (await env.ASK_VISITOR?.limit({ key: ip }))?.success ?? true;
        const site = visitor && ((await env.ASK_SITE?.limit({ key: "site" }))?.success ?? true);
        return visitor && site;
      },
    });
  },
};
