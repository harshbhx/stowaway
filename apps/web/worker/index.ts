// The live site's Worker. Cloudflare serves every file in apps/web/dist directly; only /api/*, /feeds/* and /mcp run
// this (wrangler.jsonc: assets.run_worker_first). The site's own API is three routes: /api/claude (claude.ts), Claude
// on the site's key, and /api/pulse (pulse.ts), a few anonymous weekly counts, both keeping what they keep in the KV
// namespace PULSE; and /api/live-score (live.ts), which only reads the daily early-signals value from the same
// namespace. /feeds/<place id>.xml and /feeds/all.xml (feeds.ts) are Atom feeds built from that value. /mcp, the
// public MCP endpoint, goes unchanged to the Worker "stowaway-mcp" (deploy/mcp) over a service binding.
// src/lib/workerRoutes.test.ts tests the routing.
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
      // A person opening the address in a browser gets a page on how to add it; MCP clients never ask for text/html
      if (req.method === "GET" && (req.headers.get("accept") ?? "").includes("text/html")) {
        return new Response(MCP_PAGE, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
      }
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

const MCP_PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>STOWAWAY MCP server</title><link rel="icon" href="/favicon.svg">
<style>
:root{color-scheme:dark}body{margin:0;background:#06070b;color:#e7e8ef;font:16px/1.6 Inter,"Segoe UI",system-ui,sans-serif}
main{max-width:760px;margin:0 auto;padding:48px 22px 72px}h1{font-size:30px;margin:0 0 6px;letter-spacing:-.01em}
.sub{color:#9da2b6;margin:0 0 28px}h2{font-size:17px;margin:30px 0 10px;color:#c8cbff}
pre,code{font-family:"Geist Mono",ui-monospace,Consolas,monospace}pre{background:#10121a;border:1px solid #242840;border-radius:10px;padding:12px 14px;overflow-x:auto;font-size:14px}
code{background:#151826;padding:1px 6px;border-radius:5px;font-size:14px}table{border-collapse:collapse;width:100%;font-size:15px}
td{border-top:1px solid #242840;padding:9px 8px;vertical-align:top}td:first-child{color:#c3c6d6;white-space:nowrap}
a{color:#9aa4ff}.ok{display:inline-block;width:9px;height:9px;border-radius:50%;background:#3fb27f;margin-right:6px}
.tools{color:#c3c6d6;font-size:14.5px}</style></head><body><main>
<h1>STOWAWAY's MCP server</h1>
<p class="sub"><span class="ok"></span>Always on. Read-only, no sign-in, nothing kept between requests. This address is for AI agents: add it to yours.</p>
<pre>https://stowaway.byharsh.cv/mcp</pre>
<h2>Add it to your agent</h2>
<table>
<tr><td>Claude Code</td><td><code>claude mcp add --transport http stowaway https://stowaway.byharsh.cv/mcp</code></td></tr>
<tr><td>claude.ai, Claude Desktop</td><td>Customize &gt; Connectors, <b>+ Add</b>, <b>Add custom connector</b>, paste the URL above, sign-in: none</td></tr>
<tr><td>Cursor</td><td><code>{"mcpServers":{"stowaway":{"url":"https://stowaway.byharsh.cv/mcp"}}}</code> in <code>.cursor/mcp.json</code></td></tr>
<tr><td>VS Code</td><td><code>{"mcpServers":{"stowaway":{"type":"http","url":"https://stowaway.byharsh.cv/mcp"}}}</code> in <code>.mcp.json</code></td></tr>
<tr><td>On your machine</td><td><code>npx -y stowaway-mcp</code> (the same server with the graph inside)</td></tr>
</table>
<h2>14 tools, each a Cypher query on the Relate graph</h2>
<p class="tools">find_place, find_species, watch_list, where_next, how_it_could_get_here, route_evidence, what_arrived, run_cypher, what_if, add_to_shortlist, remove_from_shortlist, view_shortlist, export_csv, open_view</p>
<p>Try asking your agent: <i>"Which foreign insects could reach New Zealand next, and by which routes?"</i></p>
<h2>More</h2>
<p><a href="/">The STOWAWAY site</a> · <a href="https://github.com/harshbhx/stowaway#remote-mcp-server">How it runs</a> · <a href="https://www.npmjs.com/package/stowaway-mcp">stowaway-mcp on npm</a></p>
</main></body></html>`;
