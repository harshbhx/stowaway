import { docsLlms } from '@/lib/source';

export const revalidate = false;

const SITE = 'https://stowaway.byharsh.cv';
const REPO = 'https://github.com/harshbhx/stowaway';

// What an agent needs to use STOWAWAY, ahead of the docs index: the app's views and their URL parameters,
// the agent and MCP server, and the data files. Kept short; /llms-full.txt has every docs page in full.
const HEAD = `# STOWAWAY

> Which invasive species reaches your country next? A Relate graph (Neo4j's embedded graph database) of 79,621 first records of 26,303 foreign species in 267 places. It learns routes between places in Cypher, ranks the species likely to be recorded in a place next, explains each one by its routes, and grades its own past lists against what really arrived (a pre-registered test: 2.4 to 2.7 times the "most widespread species" rule). The graph and every query run in the browser; an agent and an MCP server expose the same tools.

Data: FirstRecords v4.0 (Seebens & Renard Truong 2026, doi:10.5281/zenodo.18759840, CC BY 4.0) and GBIF occurrence counts. Most picks on any list still miss: treat lists as what to watch, not predictions.

## Views (URL parameters are stable)

- [Overview](${SITE}/dashboard): the visitor's place at a glance: top species, strongest route in, species within 800 km, how the method did there last time. The place is picked once and kept in the browser.
- [Ask the agent](${SITE}/ask): questions in plain words; \`?q=\` asks one on arrival. Built-in planner (no key) or Claude, which runs on the site's own Anthropic key (or the visitor's own, if they add it). The site's server routes, \`/api/claude\` and \`/api/pulse\` (anonymous weekly counts), exist only for the site's own pages (same-origin, the site's fixed prompt and tools); they are not an API for other agents: use the MCP server below.
- [Agent's trail](${SITE}/trail): every lookup and answer the agent made in this browser, kept in the graph as (:Session)-[:HAS_CALL]->(:ToolCall)-[:TOUCHED]->(:Region|:Taxon) and (:Answer)-[:BASED_ON]->(:ToolCall), readable with run_cypher.
- [Watch list](${SITE}/watch?place=118&year=2023&group=all): \`place\` (Region id, see /graph/places.json), \`year\` (1980, 1990, 2000, 2010, or 2023 for today), \`group\` (all, insects, plants, other), \`reveal=1\` (past years: mark what arrived), \`view=graph\`.
- Shared list: ${SITE}/s/<place id> opens today's list of all species for that place; its link preview names the top three (a static page with that place's card).
- [One species](${SITE}/species?taxon=6178&year=2023): \`taxon\` (Taxon id), \`year\`.
- [Map of routes](${SITE}/map?place=80&year=2000): \`place\`, \`year\`, \`group\`, \`from\` (a source place id: shows its route). \`/routes\` is the same page.
- [Shortlist](${SITE}/shortlist): the species the visitor saved, by place, as CSV or a printed one-page briefing.
- [For judges](${SITE}/judges): the criteria one by one, the one-command check, the architecture and every Relate feature in use.
- [Scorecard](${SITE}/scorecard): the registered test, stress tests and sealed forecasts.
- [Engine](${SITE}/engine): the live schema, every query, and a read-only Cypher console.

## For agents

- MCP server, hosted: \`${SITE}/mcp\` (Streamable HTTP, read-only, no sign-in, nothing kept between requests). Claude Code: \`claude mcp add --transport http stowaway ${SITE}/mcp\`. 14 tools (find_place, find_species, watch_list, where_next, how_it_could_get_here, route_evidence, what_arrived, run_cypher, what_if, add_to_shortlist, remove_from_shortlist, view_shortlist, export_csv, open_view), 2 prompts, 2 resources. Setup for every client: ${SITE}/docs/agents
- The same server on your machine, over stdio, with the graph inside: \`npx -y stowaway-mcp\` (Node.js 22.18 or later), or from source: \`git clone ${REPO} && cd stowaway && pnpm install && pnpm build:mcp\`, then \`node apps/web/dist-mcp/main.js\`
- Relate's own MCP server on a sealed past graph (it knows nothing after its year): \`relate serve --mcp stdio --database data/capsules/2000.rl --read-only\`
- Every Cypher query: ${REPO}/tree/main/queries
- [places.json](${SITE}/graph/places.json): every place's id, name, region and ISO code.
- [quick.json](${SITE}/graph/quick.json): today's top 10 for every place, from the sealed forecast.
- [forecasts-2023.json](${REPO}/blob/main/results/forecasts-2023.json): the sealed forecasts for 2024 to 2033 (SHA-256 33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5).
- [llms-full.txt](${SITE}/llms-full.txt): every docs page in one file.

`;

export async function GET() {
  const docs = await (await docsLlms.serve('/llms.txt'))!.text();
  return new Response(`${HEAD}## Docs\n\n${docs.replace(/^# .*\n+/, '')}`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
