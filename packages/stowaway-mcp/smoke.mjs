#!/usr/bin/env node
// Talks to a STOWAWAY MCP server over stdio the way a client does, with plain JSON-RPC and no dependencies:
// initialize, tools/list, then find_place "New Zealand" and its watch list for insects (2023). Fails unless every
// step answers, the tool count is right, the list has species, and the README's tool list names the same tools.
//
//   node smoke.mjs -- npx --no-install stowaway-mcp       run this command
//   node smoke.mjs --mcp-json ../../plugin/.mcp.json      run the command in an .mcp.json (its first server)
//   options: --tools N (default 14), --readme FILE (default README.md next to this file), --timeout S (default 180)
//
// Prints the timings (spawn to initialize, to the first answer, which waits for the graph to build) and the list.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const argv = process.argv.slice(2);
const dash = argv.indexOf("--");
const before = dash >= 0 ? argv.slice(0, dash) : argv;
const get = (name, def) => {
  const i = before.indexOf(name);
  return i >= 0 ? before[i + 1] : def;
};

let command;
let args;
const mcpJson = get("--mcp-json");
if (mcpJson) {
  const servers = JSON.parse(readFileSync(mcpJson, "utf8")).mcpServers ?? {};
  const [name, s] = Object.entries(servers)[0] ?? [];
  if (!s?.command) throw new Error(`${mcpJson} has no server with a command`);
  ({ command, args = [] } = s);
  process.stdout.write(`server "${name}" from ${mcpJson}\n`);
} else if (dash >= 0 && argv.length > dash + 1) {
  [command, ...args] = argv.slice(dash + 1);
} else {
  process.stderr.write("usage: node smoke.mjs [--mcp-json FILE] [--tools N] [--readme FILE] [--timeout S] [-- command args...]\n");
  process.exit(2);
}
const wantTools = Number(get("--tools", "14"));
const readme = get("--readme", join(dirname(fileURLToPath(import.meta.url)), "README.md"));
const timeoutS = Number(get("--timeout", "180"));

const t0 = performance.now();
const secs = () => ((performance.now() - t0) / 1000).toFixed(1);
process.stdout.write(`$ ${command} ${args.join(" ")}\n`);
// npx is npx.cmd on Windows, which only a shell can start
const child = spawn(command, args, { stdio: ["pipe", "pipe", "pipe"], shell: process.platform === "win32" });
let stderr = "";
child.stderr.on("data", (d) => (stderr += d));

const waiting = new Map();
let buf = "";
child.stdout.on("data", (d) => {
  buf += d;
  let nl;
  while ((nl = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return die(`stdout carried something that is not JSON-RPC: ${line.slice(0, 200)}`);
    }
    const w = waiting.get(msg.id);
    if (w) {
      waiting.delete(msg.id);
      msg.error ? w.reject(new Error(`${w.method}: ${msg.error.message}`)) : w.resolve(msg.result);
    }
  }
});
child.on("exit", (code) => waiting.size && die(`the server exited (code ${code}) with calls unanswered`));

let seq = 0;
const send = (m) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...m })}\n`);
const call = (method, params) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { method, resolve, reject });
    send({ id, method, params });
  });
const tool = async (name, input) => {
  const r = await call("tools/call", { name, arguments: input });
  if (r.isError) throw new Error(`${name}: ${r.content?.[0]?.text}`);
  return r.structuredContent;
};

function die(m) {
  process.stderr.write(`\nFAIL after ${secs()} s: ${m}\n--- server stderr ---\n${stderr.slice(-3000)}\n`);
  child.kill();
  process.exit(1);
}
const timer = setTimeout(() => die(`no result within ${timeoutS} s`), timeoutS * 1000);

try {
  const init = await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "stowaway-smoke", version: "1.0.0" } });
  const tInit = secs();
  send({ method: "notifications/initialized" });
  process.stdout.write(`initialize: ${init.serverInfo.name} ${init.serverInfo.version}, protocol ${init.protocolVersion}, in ${tInit} s\n`);

  const { tools } = await call("tools/list", {});
  const names = tools.map((t) => t.name);
  process.stdout.write(`tools/list: ${names.length} tools: ${names.join(", ")}\n`);
  if (names.length !== wantTools) die(`expected ${wantTools} tools, got ${names.length}`);

  // the README's list of tools: lines like "- `find_place`: ..." or "| `find_place` |"
  const documented = new Set([...readFileSync(readme, "utf8").matchAll(/^(?:- |\| )`([a-z_]+)`/gm)].map((m) => m[1]));
  const missing = names.filter((n) => !documented.has(n));
  const extra = [...documented].filter((n) => !names.includes(n));
  if (missing.length || extra.length) die(`${readme} lists other tools than the server: missing ${missing.join(", ") || "none"}; not served ${extra.join(", ") || "none"}`);

  const place = (await tool("find_place", { name: "New Zealand" })).matches[0];
  const tFirst = secs();
  process.stdout.write(`find_place "New Zealand": place_id ${place.place_id} (${place.name}, ${place.subregion}); first answer at ${tFirst} s, graph built\n`);
  if (place.name !== "New Zealand") die(`find_place gave ${place.name}`);

  const list = await tool("watch_list", { place_id: place.place_id, group: "insects", as_of: 2023, limit: 10 });
  process.stdout.write(`watch_list ${place.name}, ${list.group}, as of ${list.as_of} (routes from ${list.routes_learned_from.join(" to ")}), top ${list.species.length}:\n`);
  for (const s of list.species) {
    const from = s.rides_in_from?.[0];
    process.stdout.write(`  ${String(s.rank).padStart(2)}. ${s.name}${s.common ? ` (${s.common})` : ""}, id ${s.id}, score ${s.score}${from ? `, strongest route from ${from.place} (q ${from.route_q})` : ""}\n`);
  }
  if (list.species.length !== 10) die(`expected 10 species, got ${list.species.length}`);
  process.stdout.write(`ids: ${list.species.map((s) => s.id).join(",")}\n`);

  process.stdout.write(`OK in ${secs()} s: initialize ${tInit} s, first answer ${tFirst} s\n`);
  clearTimeout(timer);
  child.stdin.end();
  child.kill();
  process.exit(0);
} catch (e) {
  die(e instanceof Error ? e.message : String(e));
}
