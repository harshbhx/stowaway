// STOWAWAY's public remote MCP server: this Worker in front of the MCP server (apps/web/src/mcp/http.ts) running
// in a Cloudflare Container (./Dockerfile). Each container belongs to one Durable Object, McpBox, which starts it,
// waits until its graph is loaded, keeps it running (SLEEP_AFTER_MS, 5 hours, after the last call), and forwards
// requests to it. The Worker answers / itself, adds CORS for browser-based MCP clients, limits each address's
// requests and the size of a request, and spreads requests over INSTANCES containers by the caller's address.
// A Cron Trigger pings every instance's /health every 5 minutes, which keeps it running all the time and starts it
// again within 5 minutes if it ever stops (a host restart, say). The site's Worker serves it at
// https://stowaway.byharsh.cv/mcp through a service binding; this Worker also keeps its workers.dev address.
// Deployed by deploy/mcp/deploy.sh (.github/workflows/mcp-deploy.yml). It never touches the site's Worker.
import { DurableObject } from "cloudflare:workers";

interface Env {
  MCP: DurableObjectNamespace<McpBox>;
  RATE: RateLimit;
  /** this deploy's generation: its instances get new names, so they start from the new image */
  GEN: string;
  /** how many containers requests are spread over (1 to MAX_INSTANCES) */
  INSTANCES: string;
  /** the container's size: lite, basic, standard-1 ... standard-4 */
  INSTANCE_TYPE: string;
}

type InstanceType = "lite" | "basic" | "standard-1" | "standard-2" | "standard-3" | "standard-4";

const PORT = 8080;
/** far longer than the 5-minute keep-alive ping, so the container never goes to sleep (Cloudflare allows at most
 *  6 hours: "the maximum amount of time that a container can stay disconnected from a Durable Object") */
const SLEEP_AFTER_MS = 5 * 60 * 60_000;
/** how long a request waits for a cold container: starting it and loading the whole graph */
const READY_TIMEOUT_MS = 5 * 60_000;
const MAX_BODY = 64 * 1024;
const MAX_INSTANCES = 3;
const RATE_PER_MINUTE = 120;
const SITE = "https://stowaway.byharsh.cv";
const REPO = "https://github.com/harshbhx/stowaway";

const CORS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "content-type, accept, authorization, mcp-session-id, mcp-protocol-version, last-event-id",
  "access-control-expose-headers": "mcp-session-id, mcp-protocol-version, www-authenticate",
  "access-control-max-age": "86400",
};

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...CORS, ...headers } });
const rpcError = (status: number, code: number, message: string, headers: Record<string, string> = {}) =>
  json({ jsonrpc: "2.0", error: { code, message }, id: null }, status, headers);

export class McpBox extends DurableObject<Env> {
  private starting: Promise<void> | undefined;
  private ready = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const c = ctx.container;
    // the inactivity timeout doesn't survive a restart of this object (a deploy): set it again
    if (c?.running) void ctx.blockConcurrencyWhile(() => c.setInactivityTimeout(SLEEP_AFTER_MS));
  }

  private get container(): Container {
    const c = this.ctx.container;
    if (!c) throw new Error("this Durable Object has no container configured");
    return c;
  }

  /** Resolves once the container answers /health with 200, i.e. its graph is loaded. Concurrent callers share one wait. */
  private whenReady(): Promise<void> {
    if (this.ready && this.container.running) return Promise.resolve();
    this.ready = false;
    this.starting ??= this.start().finally(() => {
      this.starting = undefined;
    });
    return this.starting;
  }

  private async start(): Promise<void> {
    const c = this.container;
    const boot = () => c.start({ image: c.images.base, instance: (this.env.INSTANCE_TYPE || "standard-2") as InstanceType, enableInternet: false });
    if (!c.running) boot();
    await c.setInactivityTimeout(SLEEP_AFTER_MS);
    const port = c.getTcpPort(PORT);
    const deadline = Date.now() + READY_TIMEOUT_MS;
    let last = "no answer yet";
    let restarts = 0;
    while (Date.now() < deadline) {
      // it stopped while starting (it crashed, or the host moved it): start it once more
      if (!c.running && restarts++ < 1) boot();
      try {
        const r = await port.fetch("http://container/health", { signal: AbortSignal.timeout(2000) });
        last = `health ${r.status}`;
        await r.body?.cancel();
        if (r.ok) {
          this.ready = true;
          return;
        }
      } catch (e) {
        last = e instanceof Error ? e.message : String(e);
      }
      await scheduler.wait(500);
    }
    throw new Error(`the container wasn't ready within ${READY_TIMEOUT_MS / 1000} s (${last})`);
  }

  private forward(request: Request, body: ArrayBuffer | null): Promise<Response> {
    const url = new URL(request.url);
    url.protocol = "http:";
    url.host = "container";
    const headers = new Headers(request.headers);
    headers.delete("host");
    return this.container.getTcpPort(PORT).fetch(new Request(url, { method: request.method, headers, body }));
  }

  async fetch(request: Request): Promise<Response> {
    const body = request.method === "POST" ? await request.arrayBuffer() : null;
    for (let attempt = 0; ; attempt++) {
      try {
        await this.whenReady();
      } catch (e) {
        console.error(`not ready: ${e instanceof Error ? e.message : String(e)}`);
        return rpcError(503, -32000, "The STOWAWAY server is starting; try again in a minute.", { "retry-after": "60" });
      }
      try {
        return await this.forward(request, body);
      } catch (e) {
        // the container went away between the check and the request: wait for it once more
        this.ready = false;
        if (attempt >= 1) {
          console.error(`forward failed: ${e instanceof Error ? e.message : String(e)}`);
          return rpcError(502, -32000, "The STOWAWAY server didn't answer; try again.");
        }
      }
    }
  }

  /** The keep-alive ping: start the container if it has stopped, wait for its graph, and say how it went. */
  async ping(): Promise<{ ok: boolean; ms: number; cold: boolean; detail: string }> {
    const t0 = Date.now();
    const cold = !(this.ctx.container?.running ?? false);
    try {
      await this.whenReady();
      const r = await this.container.getTcpPort(PORT).fetch("http://container/health", { signal: AbortSignal.timeout(10_000) });
      return { ok: r.ok, ms: Date.now() - t0, cold, detail: `${r.status} ${(await r.text()).slice(0, 200)}` };
    } catch (e) {
      return { ok: false, ms: Date.now() - t0, cold, detail: e instanceof Error ? e.message : String(e) };
    }
  }
}

function instanceCount(env: Env): number {
  const n = Number(env.INSTANCES);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, MAX_INSTANCES) : 1;
}

const instanceName = (env: Env, i: number) => `${env.GEN || "dev"}-${i}`;

/** The same address goes to the same instance (FNV-1a of the address). */
function instanceFor(env: Env, ip: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < ip.length; i++) h = Math.imul(h ^ ip.charCodeAt(i), 0x01000193);
  return instanceName(env, (h >>> 0) % instanceCount(env));
}

/** The body, or null when it is larger than `max` bytes (counted as it arrives, whatever Content-Length says). */
async function cappedBody(request: Request, max: number): Promise<ArrayBuffer | null> {
  if (!request.body) return new ArrayBuffer(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out.buffer;
}

function landing(origin: string): Response {
  const text = `STOWAWAY: remote MCP server

Which invasive species reaches your country next? STOWAWAY answers from a Relate graph of 79,621 first
records of 26,303 alien species in 267 places, through 14 tools: watch lists, route evidence, what arrived,
what-ifs and more. This is its public MCP endpoint: read-only, no sign-in, always on, nothing kept between
requests.

  MCP endpoint   ${origin}/mcp   (Streamable HTTP, POST)
  Health         ${origin}/health

Add it to Claude Code:
  claude mcp add --transport http stowaway ${origin}/mcp

In claude.ai or Claude Desktop: Customize > Connectors, + Add, Add custom connector, URL ${origin}/mcp, no sign-in

The site:   ${SITE}
The source: ${REPO}
`;
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300", ...CORS } });
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === "/") {
      if (request.method !== "GET" && request.method !== "HEAD") return rpcError(405, -32000, `The MCP endpoint is ${url.origin}/mcp`, { allow: "GET" });
      return landing(url.origin);
    }
    if (url.pathname !== "/mcp" && url.pathname !== "/health") return json({ error: `not found; the MCP endpoint is ${url.origin}/mcp` }, 404);

    const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
    const { success } = await env.RATE.limit({ key: ip });
    if (!success) return rpcError(429, -32000, `Too many requests: at most ${RATE_PER_MINUTE} a minute from one address.`, { "retry-after": "60" });

    let forwarded = request;
    if (request.method === "POST") {
      if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return rpcError(413, -32600, `Request body larger than ${MAX_BODY} bytes.`);
      const body = await cappedBody(request, MAX_BODY);
      if (body === null) return rpcError(413, -32600, `Request body larger than ${MAX_BODY} bytes.`);
      forwarded = new Request(request, { body });
    }
    const r = await env.MCP.getByName(instanceFor(env, ip)).fetch(forwarded);
    const out = new Response(r.body, r);
    for (const [k, v] of Object.entries(CORS)) out.headers.set(k, v);
    return out;
  },

  async scheduled(_controller, env): Promise<void> {
    const pings = Array.from({ length: instanceCount(env) }, async (_, i) => {
      const name = instanceName(env, i);
      const r = await env.MCP.getByName(name).ping();
      const line = `keep-alive ${name}: ${r.ok ? "ok" : "FAILED"} in ${r.ms} ms (${r.cold ? "was stopped: started it" : "was running"}); ${r.detail}`;
      if (r.ok) console.log(line);
      else console.error(line);
    });
    await Promise.all(pings);
  },
} satisfies ExportedHandler<Env>;
