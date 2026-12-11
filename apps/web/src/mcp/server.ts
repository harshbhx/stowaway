// STOWAWAY as an MCP server: the same tools the website's agent uses (watch lists, route evidence,
// what arrived, a what-if inside one Relate transaction, a shortlist, CSV export), on the same graph,
// built with Relate's WebAssembly build. Any MCP client (Claude Desktop, Claude Code, Cursor, …) can use it.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, GetPromptRequestSchema, ListPromptsRequestSchema, ListResourcesRequestSchema, ListToolsRequestSchema, ReadResourceRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { SYSTEM } from "../agent/claude";
import { runTool } from "../agent/steps";
import { TOOLS } from "../agent/registry";
import { forModel, type ToolContext } from "../agent/tools";

export const SITE = "https://stowaway.byharsh.cv";
export const VERSION = "3.1.0";

const PROMPTS = [
  {
    name: "watch_briefing",
    title: "Watch briefing for a place",
    description: "A one-page briefing for an officer: what to watch for next in a place, why, and how far to trust it.",
    arguments: [
      { name: "place", description: "Country, island or region, e.g. India", required: true },
      { name: "group", description: "insects, plants, other or all (default all)", required: false },
    ],
    text: (a: Record<string, string>) =>
      `Prepare a watch briefing for ${a.place}${a.group && a.group !== "all" ? `, ${a.group} only` : ""}. Find the place, get today's watch list (top 10), and for the top three species get the route evidence. Then write: the list; for each of the top three, the places it would come from with the counts behind the strongest route; and how far to trust the list (most picks miss; the registered test found 2 to 2.7 times the most-widespread rule). End with a link to the list on the site.`,
  },
  {
    name: "check_past_list",
    title: "Check a past list",
    description: "Grade a list the graph made in the past against what really arrived in the next ten years.",
    arguments: [
      { name: "place", description: "e.g. Spain", required: true },
      { name: "year", description: "1980, 1990, 2000 or 2010", required: true },
    ],
    text: (a: Record<string, string>) =>
      `Take the watch list for ${a.place} as of ${a.year} (top 20, all species), check which species were first recorded there in the following ten years with what_arrived, and compare the hit count with the registered test's averages. Say plainly how many missed.`,
  },
];

const RESOURCES = [
  { uri: "stowaway://guide", name: "guide", title: "How STOWAWAY works and how to use its tools", mimeType: "text/markdown", text: () => SYSTEM },
  {
    uri: "stowaway://about",
    name: "about",
    title: "Data, method, results and limits",
    mimeType: "text/markdown",
    text: () =>
      [
        "# STOWAWAY",
        "Which invasive species reaches your country next? A Relate graph of 79,621 first records of 26,303 species in 267 places (FirstRecords v4.0, Seebens & Renard Truong 2026, doi:10.5281/zenodo.18759840, CC BY 4.0).",
        "Routes between places are learned in Cypher from the decade before a year; a species scores high for a place when it already sits in places with strong routes into it.",
        "Registered test (docs/PREREG.md, written before it ran): hits per 100 picks in each place's top 100, 30 best-recorded places. 1990: graph 8.17, size rule 3.47, neighbour rule 3.93. 2000: 5.53, 2.07, 2.83. PASS.",
        "Limits: most picks miss; 17 of the 30 scored places are in Europe; a first record is a detection, not an arrival; within one species group the gain is smaller.",
        `Site: ${SITE}. Source: https://github.com/harshbhx/stowaway. Sealed forecasts for 2024 to 2033: results/forecasts-2023.json.`,
      ].join("\n\n"),
  },
];

/** What the public remote server (http.ts) adds: it keeps nothing between requests. */
const REMOTE_NOTE =
  "This is STOWAWAY's public remote MCP server. It keeps nothing between requests: no trail of earlier lookups in the graph, and a shortlist that lasts only for the request that changed it. To keep a shortlist, use export_csv or the site.";
const SHORTLIST_NOTE = " On the remote server the shortlist lasts only for this one request; nothing is kept.";

export interface ServerOptions {
  /** the public HTTP server: say in the instructions and the shortlist tools that nothing is kept */
  remote?: boolean;
}

export function createServer(ctx: Omit<ToolContext, "offer" | "baseUrl">, log: (m: string) => void = () => {}, opts: ServerOptions = {}): Server {
  const instructions = opts.remote ? `${SYSTEM}\n\n${REMOTE_NOTE}` : SYSTEM;
  const server = new Server({ name: "stowaway", title: "STOWAWAY", version: VERSION }, { capabilities: { tools: {}, resources: {}, prompts: {} }, instructions });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS.map((t) => ({
      name: t.name,
      title: t.title,
      description: opts.remote && t.name.endsWith("shortlist") ? `${t.description}${SHORTLIST_NOTE}` : t.description,
      inputSchema: t.input_schema,
      annotations: { title: t.title, readOnlyHint: t.kind === "read", destructiveHint: false, idempotentHint: t.kind === "read", openWorldHint: false },
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const name = req.params.name;
    const input = (req.params.arguments ?? {}) as Record<string, unknown>;
    log(`tool ${name}`);
    try {
      const r = await runTool(name, input, { ...ctx, baseUrl: SITE }, () => {});
      const ran = r.queries.map((q) => `${q.name === "cypher" ? "read query" : `queries/${q.name}.cypher`}: ${q.rows} rows in ${q.ms.toFixed(0)} ms`);
      return {
        content: [
          { type: "text" as const, text: forModel(r.output, 40_000) },
          ...(ran.length ? [{ type: "text" as const, text: `Ran in Relate: ${ran.join("; ")}` }] : []),
        ],
        structuredContent: r.output as Record<string, unknown>,
      };
    } catch (e) {
      return { isError: true, content: [{ type: "text" as const, text: e instanceof Error ? e.message : String(e) }] };
    }
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: RESOURCES.map(({ uri, name, title, mimeType }) => ({ uri, name, title, mimeType })) }));
  server.setRequestHandler(ReadResourceRequestSchema, async (req) => {
    const r = RESOURCES.find((x) => x.uri === req.params.uri);
    if (!r) throw new Error(`no resource ${req.params.uri}`);
    return { contents: [{ uri: r.uri, mimeType: r.mimeType, text: r.text() }] };
  });

  server.setRequestHandler(ListPromptsRequestSchema, async () => ({ prompts: PROMPTS.map(({ name, title, description, arguments: args }) => ({ name, title, description, arguments: args })) }));
  server.setRequestHandler(GetPromptRequestSchema, async (req) => {
    const p = PROMPTS.find((x) => x.name === req.params.name);
    if (!p) throw new Error(`no prompt ${req.params.name}`);
    const args = (req.params.arguments ?? {}) as Record<string, string>;
    for (const a of p.arguments) if (a.required && !args[a.name]) throw new Error(`missing argument ${a.name}`);
    return { description: p.description, messages: [{ role: "user" as const, content: { type: "text" as const, text: p.text(args) } }] };
  });

  return server;
}
