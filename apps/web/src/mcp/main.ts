// Start the STOWAWAY MCP server over stdio. Built to dist-mcp/main.js by `pnpm build:mcp`.
//   node apps/web/dist-mcp/main.js [--graph-dir DIR] [--shortlist FILE]
// Logs go to stderr; stdout carries only the protocol.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { nodeHost } from "../engine/nodeHost";
import { memoryShortlist } from "../agent/shortlist";
import { TrailRecorder } from "../agent/trail";
import type { ShortlistItem } from "../agent/tools";
import { createServer, VERSION } from "./server";

const HELP = `stowaway-mcp ${VERSION}: STOWAWAY's agent tools as an MCP server over stdio.

Usage: node apps/web/dist-mcp/main.js [options]

Options:
  --graph-dir DIR    the exported graph (default: apps/web/public/graph next to this file)
  --shortlist FILE   where the shortlist is kept (default: $STOWAWAY_SHORTLIST or ~/.stowaway/shortlist.json)
  --help             show this

Environment:
  STOWAWAY_SHORTLIST  same as --shortlist`;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  if (i < 0) return undefined;
  const v = process.argv[i + 1];
  if (!v || v.startsWith("--")) throw new Error(`${name} needs a value`);
  return v;
}

if (process.argv.includes("--help")) {
  process.stderr.write(`${HELP}\n`);
  process.exit(0);
}

const here = dirname(fileURLToPath(import.meta.url));
const graphDir = arg("--graph-dir") ?? join(here, "..", "public", "graph");
const shortlistFile = arg("--shortlist") ?? process.env.STOWAWAY_SHORTLIST ?? join(homedir(), ".stowaway", "shortlist.json");
const log = (m: string) => process.stderr.write(`[stowaway] ${m}\n`);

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

const host = nodeHost({ graphDir, wasmPath: createRequire(import.meta.url).resolve("@relate/relate-wasm/relate_bg.wasm"), onProgress: log });
// every call is kept in this process's graph as the agent's trail, which run_cypher can read back
const trail = new TrailRecorder(host.trail, `mcp-${new Date().toISOString()}`, "mcp", (e) => log(`trail: ${e.message}`));
trail.begin("calls from an MCP client", "mcp");
await createServer({ host, shortlist, trail }, log).connect(new StdioServerTransport());
// connect first, so the client sees the server at once; then build the graph before the first call needs it
const t0 = performance.now();
await host.ready();
log(`graph ready in ${((performance.now() - t0) / 1000).toFixed(1)} s from ${graphDir}; shortlist at ${shortlistFile}`);
