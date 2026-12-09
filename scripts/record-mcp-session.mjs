// Record a real MCP session with the STOWAWAY server and write it to apps/docs/content/docs/mcp-session.mdx.
//   pnpm build:mcp && node scripts/record-mcp-session.mjs          (rewrites the page)
//   node scripts/record-mcp-session.mjs --check                    (fails if the page is out of date)
// It starts apps/web/dist-mcp/main.js over stdio, speaks newline-delimited JSON-RPC to it (the MCP stdio
// framing), lists the tools and calls four of them. The requests are kept exactly as sent; the responses are
// trimmed (long lists cut, the text copy of structuredContent dropped) and timings are removed, so the page
// is the same on every run on every machine.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const server = join(root, "apps/web/dist-mcp/main.js");
const page = join(root, "apps/docs/content/docs/mcp-session.mdx");
const check = process.argv.includes("--check");

const tmp = mkdtempSync(join(tmpdir(), "stowaway-mcp-"));
const child = spawn(process.execPath, [server, "--shortlist", join(tmp, "shortlist.json")], { stdio: ["pipe", "pipe", "pipe"] });
child.stderr.on("data", () => {});
let buf = "";
const waiting = new Map();
child.stdout.on("data", (d) => {
  buf += d;
  for (let i; (i = buf.indexOf("\n")) >= 0; ) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    const m = JSON.parse(line);
    waiting.get(m.id)?.(m);
  }
});

let nextId = 1;
const exchange = [];
function send(method, params, { id = true } = {}) {
  const msg = { jsonrpc: "2.0", ...(id ? { id: nextId++ } : {}), method, ...(params ? { params } : {}) };
  child.stdin.write(`${JSON.stringify(msg)}\n`);
  if (!id) {
    exchange.push({ request: msg });
    return Promise.resolve(null);
  }
  return new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error(`no answer to ${method}`)), 120_000);
    waiting.set(msg.id, (res) => {
      clearTimeout(t);
      exchange.push({ request: msg, response: res });
      ok(res);
    });
  });
}
const call = (name, args) => send("tools/call", { name, arguments: args });
const out = (res) => res.result.structuredContent;

try {
  await send("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "session-recorder", version: "1.0.0" } });
  await send("notifications/initialized", undefined, { id: false });
  await send("tools/list");

  const list = await call("watch_list", { place_id: 80, as_of: 2000, group: "insects", limit: 3 });
  const top = out(list).species[0];
  const evidence = await call("route_evidence", { place_id: 80, as_of: 2000, group: "insects" });
  await call("how_it_could_get_here", { species_id: top.id ?? top.species_id, place_id: 80, as_of: 2000, limit: 2 });
  await call("what_arrived", { place_id: 80, as_of: 2000, species_ids: out(list).species.map((s) => s.id ?? s.species_id) });
  void evidence;
} finally {
  child.kill();
  rmSync(tmp, { recursive: true, force: true });
}

// ---- trimming: the same rules for every response ----
const MAX_ITEMS = 3;
const MAX_TEXT = 160;
function trim(v, key = "") {
  if (Array.isArray(v)) {
    const keep = v.slice(0, MAX_ITEMS).map((x) => trim(x));
    return v.length > MAX_ITEMS ? [...keep, `... ${v.length - MAX_ITEMS} more`] : keep;
  }
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x, k)]));
  if (typeof v === "string" && v.length > MAX_TEXT) return `${v.slice(0, MAX_TEXT).trimEnd()} ...`;
  return v;
}
const noTimings = (s) => s.replace(/ in \d+ ms/g, "");
function shrink(step) {
  const { request, response } = step;
  if (!response) return { request };
  const r = response.result;
  if (request.method === "tools/list") {
    return {
      request,
      response: { ...response, result: { tools: r.tools.map((t) => ({ name: t.name, title: t.title, readOnly: t.annotations?.readOnlyHint, required: t.inputSchema.required ?? [] })) } },
    };
  }
  if (request.method === "initialize") {
    return { request, response: { ...response, result: { protocolVersion: r.protocolVersion, serverInfo: r.serverInfo, capabilities: r.capabilities, instructions: trim(r.instructions) } } };
  }
  if (request.method === "tools/call") {
    const ran = r.content.find((c, i) => i > 0 && c.text.startsWith("Ran in Relate"));
    return {
      request,
      response: { ...response, result: { structuredContent: trim(r.structuredContent), ...(ran ? { content: [{ type: "text", text: noTimings(ran.text) }] } : {}), isError: r.isError ?? false } },
    };
  }
  return { request, response };
}
/** JSON, two-space indented, except that anything that fits in 90 characters stays on one line. */
function pretty(v, pad = "") {
  const flat = JSON.stringify(v);
  if (flat === undefined || flat.length + pad.length <= 90 || typeof v !== "object" || v === null) return flat;
  const inner = `${pad}  `;
  if (Array.isArray(v)) return `[\n${v.map((x) => inner + pretty(x, inner)).join(",\n")}\n${pad}]`;
  return `{\n${Object.entries(v).map(([k, x]) => `${inner}${JSON.stringify(k)}: ${pretty(x, inner)}`).join(",\n")}\n${pad}}`;
}
const steps = exchange.map(shrink);

const names = steps.find((s) => s.request.method === "tools/list").response.result.tools.map((t) => t.name);
const titles = { initialize: "Say hello", "notifications/initialized": "Say the hello is done", "tools/list": `List the tools (${names.length}: ${names.join(", ")})` };
const callTitles = {
  watch_list: "Rank the watch list: Spain, as of 2000, insects",
  route_evidence: "Weigh the routes into Spain: how many species moved, out of how many could have",
  how_it_could_get_here: "Trace the chains of routes that lead the top species into Spain",
  what_arrived: "Check what really arrived in Spain in the ten years after 2000",
};
const body = steps
  .map((s, i) => {
    const m = s.request.method;
    const title = m === "tools/call" ? callTitles[s.request.params.name] : titles[m];
    const parts = [`### ${i + 1}. ${title}`, "", "```json title=\"client to server\"", JSON.stringify(s.request), "```"];
    if (s.response) parts.push("", "```json title=\"server to client (trimmed)\"", pretty(s.response), "```");
    return parts.join("\n");
  })
  .join("\n\n");

const text = `---
title: A recorded MCP session
description: "A real conversation between an MCP client and the STOWAWAY server, recorded by a script: the requests as sent and the answers trimmed, with no timings."
---

{/* Generated by scripts/record-mcp-session.mjs. Do not edit by hand: run \`pnpm build:mcp && node scripts/record-mcp-session.mjs\`. */}

This is what an agent sees when it uses [the MCP server](/docs/agents). \`scripts/record-mcp-session.mjs\` starts \`apps/web/dist-mcp/main.js\`, speaks JSON-RPC to it over stdio the way any MCP client does, lists the tools and calls four of them. Requests are shown exactly as sent. Answers are trimmed: lists are cut to the first ${MAX_ITEMS} items (with a count of what was left out), long text is shortened, the text copy of each answer is dropped, and timings are removed, so rerunning the script on any machine writes the same page. The question is the one from [How the model works](/docs/model): Spain, as of 2000, insects.

Every answer lists the queries that ran in Relate, such as \`queries/watchlist.cypher\`, so the agent can say where a number came from. The top species, *Aedes albopictus*, is the same one the [plain-code oracle](/docs/sabotage) recomputes by hand.

${body}

## Regenerate it

\`\`\`bash
pnpm build:mcp
node scripts/record-mcp-session.mjs          # rewrites this page
node scripts/record-mcp-session.mjs --check  # exits 1 if the page differs from a fresh recording
\`\`\`
`;

if (check) {
  const have = readFileSync(page, "utf8");
  if (have !== text) {
    console.error("apps/docs/content/docs/mcp-session.mdx is out of date: run node scripts/record-mcp-session.mjs");
    process.exit(1);
  }
  console.log("mcp-session.mdx is up to date");
} else {
  writeFileSync(page, text);
  console.log(`wrote ${page} (${steps.length} exchanges)`);
}
process.exit(0);
