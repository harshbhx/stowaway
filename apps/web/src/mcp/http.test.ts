// The MCP server over Streamable HTTP (http.ts), as a remote client sees it: a real MCP client initializes, lists
// the tools and calls them over HTTP; plain requests check /health, the 405s, and the body limit.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { request, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { nodeHost } from "../engine/nodeHost";
import { TOOLS } from "../agent/registry";
import { MAX_BODY, startHttp, Warmup } from "./http";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
let http: HttpServer;
let base: string;
let warmup: Warmup;

const connect = async () => {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));
  return client;
};
const post = (body: string, headers: Record<string, string> = {}) =>
  fetch(`${base}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body });
const INIT = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "curl", version: "1" } } });

beforeAll(async () => {
  const host = nodeHost({ graphDir: `${root}apps/web/public/graph/`, wasmPath: `${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm` });
  // only the records here: the routes and the GBIF evidence load when a call first needs them
  warmup = new Warmup(host, () => {}, { years: [], seen: false });
  http = await startHttp({ host, warmup, port: 0 });
  base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

afterAll(() => {
  http?.close();
});

describe("STOWAWAY MCP server over HTTP", () => {
  it("says it is loading until the graph is in, then that it is ready", async () => {
    const before = await fetch(`${base}/health`);
    expect(before.status).toBe(503);
    expect(((await before.json()) as { status: string }).status).toBe("loading");
    await warmup.start();
    const after = await fetch(`${base}/health`);
    expect(after.status).toBe(200);
    expect(await after.json()).toMatchObject({ status: "ok", name: "stowaway", graph: "loaded" });
  }, 120_000);

  it("initializes without a session: the server keeps nothing between requests", async () => {
    const r = await post(INIT);
    expect(r.status).toBe(200);
    expect(r.headers.get("mcp-session-id")).toBeNull();
    const body = (await r.json()) as { result: { serverInfo: { name: string }; instructions: string } };
    expect(body.result.serverInfo.name).toBe("stowaway");
    expect(body.result.instructions).toContain("keeps nothing between requests");
  });

  it("lists every tool, and says the shortlist isn't kept", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(TOOLS.map((t) => t.name).sort());
    expect(tools).toHaveLength(14);
    expect(tools.find((t) => t.name === "add_to_shortlist")?.description).toContain("lasts only for this one request");
    expect(tools.find((t) => t.name === "watch_list")?.annotations?.readOnlyHint).toBe(true);
    await client.close();
  });

  it("calls a tool: finds New Zealand, then its watch list", async () => {
    const client = await connect();
    const found = await client.callTool({ name: "find_place", arguments: { name: "New Zealand" } });
    const nz = (found.structuredContent as { matches: { place_id: number; name: string }[] }).matches[0];
    expect(nz).toMatchObject({ place_id: 188, name: "New Zealand" });
    const list = await client.callTool({ name: "watch_list", arguments: { place_id: nz.place_id, as_of: 2000, group: "insects", limit: 3 } });
    expect(list.isError).toBeFalsy();
    expect((list.structuredContent as { species: unknown[] }).species).toHaveLength(3);
    expect((list.content as { text: string }[]).map((c) => c.text).join("\n")).toContain("queries/watchlist.cypher");
    await client.close();
  }, 120_000);

  it("keeps no shortlist from one request to the next", async () => {
    const client = await connect();
    const added = await client.callTool({ name: "add_to_shortlist", arguments: { species_id: 6178, place_id: 80 } });
    expect((added.structuredContent as { shortlist_size: number }).shortlist_size).toBe(1);
    const seen = await client.callTool({ name: "view_shortlist", arguments: {} });
    expect((seen.structuredContent as { items: unknown[] }).items).toEqual([]);
    await client.close();
  }, 60_000);

  it("answers GET and DELETE with 405, as a server without sessions does", async () => {
    for (const method of ["GET", "DELETE"]) {
      const r = await fetch(`${base}/mcp`, { method, headers: { accept: "text/event-stream" } });
      expect(r.status).toBe(405);
      expect(r.headers.get("allow")).toBe("POST");
    }
  });

  it("refuses a body over the limit, a body that isn't JSON, and other paths", async () => {
    expect((await post(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping", params: { pad: "x".repeat(MAX_BODY) } }))).status).toBe(413);
    expect((await post("{not json")).status).toBe(400);
    expect((await fetch(`${base}/elsewhere`)).status).toBe(404);
  });

  it("refuses a request that reaches the loopback address under another host name", async () => {
    // fetch() sets Host itself, so this one goes out through node:http
    const status = await new Promise<number>((resolve, reject) => {
      const req = request(`${base}/mcp`, { method: "POST", headers: { host: "evil.example", "content-type": "application/json", accept: "application/json, text/event-stream" } }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      });
      req.on("error", reject);
      req.end(INIT);
    });
    expect(status).toBe(403);
  });
});
