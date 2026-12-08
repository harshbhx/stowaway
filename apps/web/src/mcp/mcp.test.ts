// The MCP server, in-process: a real MCP client lists and calls the tools, reads a resource and a prompt.
import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { nodeHost, type NodeHost } from "../engine/nodeHost";
import { memoryShortlist } from "../agent/shortlist";
import { TrailRecorder } from "../agent/trail";
import { TOOLS } from "../agent/registry";
import { createServer } from "./server";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
let client: Client;
let host: NodeHost;
let trail: TrailRecorder;
const shortlist = memoryShortlist();

beforeAll(async () => {
  host = nodeHost({ graphDir: `${root}apps/web/public/graph/`, wasmPath: `${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm` });
  trail = new TrailRecorder(host.trail, "mcp-test", "mcp");
  trail.begin("calls from an MCP client", "mcp");
  const [a, b] = InMemoryTransport.createLinkedPair();
  await createServer({ host, shortlist, trail }).connect(a);
  client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(b);
}, 120_000);

describe("STOWAWAY MCP server", () => {
  it("introduces itself with instructions", () => {
    expect(client.getServerVersion()?.name).toBe("stowaway");
    expect(client.getInstructions()).toContain("Relate graph");
  });

  it("lists every agent tool, marking which only read", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(TOOLS.map((t) => t.name).sort());
    expect(tools.find((t) => t.name === "watch_list")?.annotations?.readOnlyHint).toBe(true);
    expect(tools.find((t) => t.name === "add_to_shortlist")?.annotations?.readOnlyHint).toBe(false);
  });

  it("answers a watch list from the graph, and says which queries ran", async () => {
    const r = await client.callTool({ name: "watch_list", arguments: { place_id: 80, as_of: 2000, group: "insects", limit: 3 } });
    const text = (r.content as { text: string }[]).map((c) => c.text).join("\n");
    expect(text).toContain("Aedes albopictus");
    expect(text).toContain("queries/watchlist.cypher");
    expect((r.structuredContent as { species: { name: string }[] }).species[0].name).toBe("Aedes albopictus");
  }, 60_000);

  it("acts: keeps a shortlist and hands back a CSV and a link to the site", async () => {
    await client.callTool({ name: "add_to_shortlist", arguments: { species_id: 6178, place_id: 80 } });
    expect(shortlist.list().map((i) => i.name)).toEqual(["Aedes albopictus"]);
    const csv = await client.callTool({ name: "export_csv", arguments: { place_id: 80, as_of: 2000, group: "insects", limit: 3 } });
    expect((csv.structuredContent as { csv: string }).csv).toContain("1,Aedes albopictus");
    const link = await client.callTool({ name: "open_view", arguments: { view: "watch", place_id: 80, as_of: 2000, reveal: true } });
    expect((link.structuredContent as { href: string }).href).toBe("https://stowaway.byharsh.cv/watch?place=80&year=2000&group=all&reveal=1");
  }, 60_000);

  it("reports a refused call as a tool error", async () => {
    const r = await client.callTool({ name: "run_cypher", arguments: { query: "MATCH (n) DELETE n" } });
    expect(r.isError).toBe(true);
  });

  it("keeps every call in the graph's trail, where run_cypher can read it", async () => {
    await trail.settled();
    const tools = (await host.trailRead<{ tool: string; calls: number; refused: number }>("by_tool")).rows;
    expect(tools.find((t) => t.tool === "watch_list")?.calls).toBe(1);
    expect(tools.find((t) => t.tool === "run_cypher")?.refused).toBe(1);
    const r = await client.callTool({ name: "run_cypher", arguments: { query: "MATCH (s:Session {origin: 'mcp'})-[:HAS_CALL]->(c:ToolCall)-[:TOUCHED]->(t:Taxon) RETURN DISTINCT t.name AS name" } });
    expect((r.structuredContent as { rows: { name: string }[] }).rows.map((x) => x.name)).toContain("Aedes albopictus");
  });

  it("serves its guide and prompts", async () => {
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toEqual(["stowaway://guide", "stowaway://about"]);
    const about = await client.readResource({ uri: "stowaway://about" });
    expect((about.contents[0] as { text: string }).text).toContain("8.17");
    const p = await client.getPrompt({ name: "watch_briefing", arguments: { place: "India" } });
    expect((p.messages[0].content as { text: string }).text).toContain("watch briefing for India");
  });
});
