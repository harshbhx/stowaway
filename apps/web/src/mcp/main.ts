// Start the STOWAWAY MCP server over stdio, or with --http over Streamable HTTP (http.ts). Built to dist-mcp/main.js
// by `pnpm build:mcp`.
//   node apps/web/dist-mcp/main.js [--graph-dir DIR] [--shortlist FILE] [--query-timeout SECONDS]
//   node apps/web/dist-mcp/main.js --http [--port 8080] [--host 127.0.0.1] [--graph-dir DIR] [--query-timeout SECONDS]
// Logs go to stderr; stdout carries only the protocol. The graph runs in a worker thread started from this same
// file (engine/workerHost.ts), so a query that runs too long is stopped instead of blocking every later call.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AddressInfo } from "node:net";
import { isMainThread, workerData } from "node:worker_threads";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { serveHost, workerHost, type HostWorkerData } from "../engine/workerHost";
import { memoryShortlist } from "../agent/shortlist";
import { TrailRecorder } from "../agent/trail";
import type { ShortlistItem } from "../agent/tools";
import { startHttp, Warmup } from "./http";
import { createServer, VERSION } from "./server";

const HELP = `stowaway-mcp ${VERSION}: STOWAWAY's agent tools as an MCP server over stdio, or over HTTP with --http.

Usage: node apps/web/dist-mcp/main.js [options]

Options:
  --graph-dir DIR    the exported graph (default: apps/web/public/graph next to this file)
  --shortlist FILE   where the shortlist is kept (default: $STOWAWAY_SHORTLIST or ~/.stowaway/shortlist.json)
  --query-timeout S  stop a query that runs longer than S seconds and reload the graph (default: 30)
  --http             serve Streamable HTTP at /mcp instead of stdio: stateless, nothing kept between requests
                     (no shortlist file, no trail); GET /health answers 200 once the whole graph is loaded
  --port N           the HTTP port (default: 8080)
  --host ADDR        the address to listen on (default: 127.0.0.1; 0.0.0.0 in a container)
  --help             show this

Environment:
  STOWAWAY_SHORTLIST      same as --shortlist
  STOWAWAY_QUERY_TIMEOUT  same as --query-timeout`;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  if (i < 0) return undefined;
  const v = process.argv[i + 1];
  if (!v || v.startsWith("--")) throw new Error(`${name} needs a value`);
  return v;
}

if (!isMainThread) {
  serveHost(workerData as HostWorkerData);
} else {
  if (process.argv.includes("--help")) {
    process.stderr.write(`${HELP}\n`);
    process.exit(0);
  }

  const here = dirname(fileURLToPath(import.meta.url));
  const graphDir = arg("--graph-dir") ?? join(here, "..", "public", "graph");
  const log = (m: string) => process.stderr.write(`[stowaway] ${m}\n`);
  const timeoutArg = arg("--query-timeout") ?? process.env.STOWAWAY_QUERY_TIMEOUT ?? "30";
  const timeoutS = Number(timeoutArg);
  if (!(timeoutS > 0)) throw new Error(`--query-timeout needs a number of seconds above 0, not ${timeoutArg}`);
  const graphHost = (onRestart: (why: string) => void) =>
    workerHost({
      file: fileURLToPath(import.meta.url),
      workerData: { graphDir, wasmPath: createRequire(import.meta.url).resolve("@relate/relate-wasm/relate_bg.wasm") } satisfies HostWorkerData,
      queryTimeoutMs: timeoutS * 1000,
      onProgress: log,
      onRestart,
    });

  if (process.argv.includes("--http")) {
    const portArg = arg("--port") ?? "8080";
    const port = Number(portArg);
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`--port needs a port number, not ${portArg}`);
    const hostname = arg("--host") ?? "127.0.0.1";
    // the warm-up is made before the host, which needs it to reload the graph after a restart
    let warmup: Warmup | undefined;
    const host = graphHost((why) => {
      log(`graph restarted: ${why}; reloading`);
      void warmup?.start();
    });
    warmup = new Warmup(host, log);
    const server = await startHttp({ host, warmup, port, hostname, log });
    const at = server.address() as AddressInfo;
    log(`stowaway-mcp ${VERSION} listening on http://${hostname.includes(":") ? `[${hostname}]` : hostname}:${at.port}/mcp; loading the graph from ${graphDir}`);
    for (const signal of ["SIGTERM", "SIGINT"] as const)
      process.once(signal, () => {
        log(`${signal}: stopping`);
        server.close();
        process.exit(0);
      });
    await warmup.start();
  } else {
    const shortlistFile = arg("--shortlist") ?? process.env.STOWAWAY_SHORTLIST ?? join(homedir(), ".stowaway", "shortlist.json");

    function readShortlist(): ShortlistItem[] {
      try {
        const v = JSON.parse(readFileSync(shortlistFile, "utf8")) as unknown;
        return Array.isArray(v) ? (v as ShortlistItem[]) : [];
      } catch {
        return [];
      }
    }

    const shortlist = memoryShortlist(readShortlist(), (items) => {
      mkdirSync(dirname(shortlistFile), { recursive: true });
      writeFileSync(shortlistFile, `${JSON.stringify(items, null, 2)}\n`);
    });

    const host = graphHost((why) => log(`graph restarted: ${why}; reloading`));
    // every call is kept in the graph as the agent's trail, which run_cypher can read back (lost if the graph restarts)
    const trail = new TrailRecorder(host.trail, `mcp-${new Date().toISOString()}`, "mcp", (e) => log(`trail: ${e.message}`));
    trail.begin("calls from an MCP client", "mcp");
    await createServer({ host, shortlist, trail }, log).connect(new StdioServerTransport());
    // connect first, so the client sees the server at once; then build the graph before the first call needs it
    const t0 = performance.now();
    await host.ready().then(
      () => log(`graph ready in ${((performance.now() - t0) / 1000).toFixed(1)} s from ${graphDir}; shortlist at ${shortlistFile}`),
      (e: Error) => log(`graph not loaded yet (${e.message}); the next call loads it`),
    );
  }
}
