// STOWAWAY's MCP server over Streamable HTTP, for remote MCP clients (claude.ai connectors, Claude Code's
// `--transport http`, any client that speaks the 2025-03-26 transport or later). Started by `main.js --http`.
//
// Stateless and read-only by design, because one server answers everyone:
//   - every POST /mcp gets a new MCP server and transport (the SDK's stateless pattern), so nothing is shared
//     between requests: no session id, no trail of calls in the graph, and the shortlist lives in memory for that
//     one request only (the three shortlist tools still work inside a request; nothing is kept after it);
//   - GET and DELETE /mcp answer 405, as the transport spec allows for a server without sessions or SSE streams;
//   - the graph is loaded at start (every capsule's routes and the GBIF evidence too), and GET /health answers 200
//     only once it is, so no request pays for the load;
//   - the query time limit stays on (engine/workerHost.ts); logs go to stderr.
import { createServer as createHttpServer, type IncomingMessage, type Server as HttpServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { memoryShortlist } from "../agent/shortlist";
import { CAPSULES } from "../agent/tools";
import type { NodeHost } from "../engine/nodeHost";
import { createServer, VERSION } from "./server";

/** The largest request body taken, in bytes. A tool call is a few hundred bytes. */
export const MAX_BODY = 256 * 1024;

export interface WarmOptions {
  /** the capsules whose routes are loaded before the server says it is ready (default: all of them) */
  years?: readonly number[];
  /** load every place's GBIF evidence too (default true) */
  seen?: boolean;
}

/** Loads the graph and keeps track of whether it is loaded. start() again after the graph worker restarts. */
export class Warmup {
  state: "loading" | "ready" | "failed" = "loading";
  seconds = 0;
  error: string | undefined;
  private run = 0;
  private retry: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly host: NodeHost,
    private readonly log: (m: string) => void,
    private readonly o: WarmOptions = {},
  ) {}

  start(): Promise<void> {
    const me = ++this.run;
    clearTimeout(this.retry);
    this.state = "loading";
    this.error = undefined;
    const t0 = performance.now();
    const years = this.o.years ?? CAPSULES;
    return (async () => {
      await this.host.ready();
      for (const y of years) await this.host.routes(y);
      if (this.o.seen ?? true) await this.host.seen();
    })().then(
      () => {
        if (me !== this.run) return;
        this.state = "ready";
        this.seconds = (performance.now() - t0) / 1000;
        this.log(`graph ready in ${this.seconds.toFixed(1)} s (records, routes for ${years.join(", ") || "no capsule"}${(this.o.seen ?? true) ? ", GBIF evidence" : ""})`);
      },
      (e: Error) => {
        if (me !== this.run) return;
        this.state = "failed";
        this.error = e.message;
        this.log(`graph failed to load (${e.message}); trying again in 5 s`);
        this.retry = setTimeout(() => void this.start(), 5000);
        this.retry.unref();
      },
    );
  }
}

export interface HttpOptions {
  host: NodeHost;
  warmup: Warmup;
  /** 0 picks a free port (the tests) */
  port: number;
  /** the address to listen on: 127.0.0.1 by default; 0.0.0.0 in a container */
  hostname?: string;
  log?: (m: string) => void;
  maxBody?: number;
}

class TooLarge extends Error {}

async function readBody(req: IncomingMessage, max: number): Promise<string> {
  const declared = Number(req.headers["content-length"]);
  if (declared > max) throw new TooLarge();
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > max) throw new TooLarge();
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", ...headers });
  res.end(JSON.stringify(body));
}

const rpcError = (code: number, message: string) => ({ jsonrpc: "2.0", error: { code, message }, id: null });

/** What a request asked for, for the log: the JSON-RPC method, and the tool for tools/call. Never the arguments. */
function summary(body: unknown): string {
  const one = (m: unknown): string => {
    const x = m as { method?: unknown; params?: { name?: unknown } };
    if (typeof x?.method !== "string") return "?";
    return x.method === "tools/call" && typeof x.params?.name === "string" ? `tools/call ${x.params.name}` : x.method;
  };
  return Array.isArray(body) ? `[${body.map(one).join(", ")}]` : one(body);
}

const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1"]);

/** Start the HTTP server. Resolves once it listens; the graph loads on its own (opts.warmup). */
export function startHttp(o: HttpOptions): Promise<HttpServer> {
  const log = o.log ?? (() => {});
  const max = o.maxBody ?? MAX_BODY;
  const hostname = o.hostname ?? "127.0.0.1";
  let port = o.port;

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    const t0 = performance.now();
    let what = "";
    // one line per request, but not for /health, which the container's host polls
    if (path !== "/health") res.on("finish", () => log(`${req.method} ${path}${what ? ` ${what}` : ""} -> ${res.statusCode} in ${(performance.now() - t0).toFixed(0)} ms`));

    if (path === "/health") {
      const w = o.warmup;
      if (w.state === "ready") return send(res, 200, { status: "ok", name: "stowaway", version: VERSION, graph: "loaded", load_seconds: Number(w.seconds.toFixed(1)) });
      return send(res, 503, { status: w.state, name: "stowaway", version: VERSION, ...(w.error ? { error: w.error } : {}) }, { "retry-after": "5" });
    }
    if (path !== "/mcp") return send(res, 404, { error: "not found: the MCP endpoint is POST /mcp" });
    if (req.method === "GET" || req.method === "DELETE") {
      // no sessions and no server-sent stream on this server: the spec's answer for both is 405
      return send(res, 405, rpcError(-32000, "Method not allowed: this server is stateless; send JSON-RPC with POST."), { allow: "POST" });
    }
    if (req.method !== "POST") return send(res, 405, rpcError(-32000, "Method not allowed."), { allow: "POST" });

    let body: unknown;
    try {
      body = JSON.parse(await readBody(req, max));
    } catch (e) {
      if (e instanceof TooLarge) return send(res, 413, rpcError(-32600, `Request body larger than ${max} bytes.`));
      return send(res, 400, rpcError(-32700, "Parse error: the body must be JSON-RPC."));
    }
    what = summary(body);

    // the request line above names the tool, so the server itself logs nothing more
    const server = createServer({ host: o.host, shortlist: memoryShortlist() }, () => {}, { remote: true });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
      // on a loopback address, refuse requests that reach it through another host name (DNS rebinding)
      ...(LOOPBACK.has(hostname) ? { enableDnsRebindingProtection: true, allowedHosts: [`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`] } : {}),
    });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  };

  const http = createHttpServer((req, res) => {
    handle(req, res).catch((e: unknown) => {
      log(`request failed: ${e instanceof Error ? e.message : String(e)}`);
      if (!res.headersSent) send(res, 500, rpcError(-32603, "Internal server error."));
      else res.end();
    });
  });
  return new Promise((resolve, reject) => {
    http.once("error", reject);
    http.listen(o.port, hostname, () => {
      port = (http.address() as AddressInfo).port;
      resolve(http);
    });
  });
}
