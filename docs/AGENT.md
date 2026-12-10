# The agent, its trail in the graph, and the MCP server

The README's sections on Ask STOWAWAY, its 14 tools, the `ToolCall` trail it keeps in the graph, the model and key it uses, and the MCP server, in full. [Back to the README](../README.md).

## An agent whose 14 tools are Relate queries

The hackathon's theme is agents that understand how data connects. STOWAWAY's agent answers from the routes between places, and every number it gives can be traced to a query and checked against what really happened. Its 14 tools are defined once, in [`registry.ts`](../apps/web/src/agent/registry.ts) (reads in [`tools.ts`](../apps/web/src/agent/tools.ts), actions in [`actions.ts`](../apps/web/src/agent/actions.ts)), and used by the built-in planner, by Claude on the site and by the MCP server, so the three can't drift apart ([D29](DECISIONS.md)).

![Ask STOWAWAY with the built-in planner, no key: asked why the Asian tiger mosquito is on Spain's list in 2000, it runs four lookups one after another (find_species, run_cypher, watch_list, route_evidence) and then answers that it is number 1 of the insects, recorded in 23 places, 5 of them with a route into Spain](media/gif/agent.gif)

| Tool | Kind | What it does | Relate queries |
| --- | --- | --- | --- |
| `find_place`, `find_species` | read | Find a place or species by name | full-text indexes |
| `watch_list` | read | A place's ranked list, today or as of 1980 to 2010 | `watchlist`, `seen_in`, `capsule_info` |
| `where_next` | read | Where one species is most likely to turn up next | `where_next` |
| `how_it_could_get_here` | read | How the routes connect a species to a place: the strongest chains of up to three hops, each hop's strength, the direct route marked. A description of the route graph, not a forecast | `route_chains`, `species_path`, `capsule_info` |
| `route_evidence` | read | The counts behind routes into a place: species moved, out of species eligible | `routes_into` |
| `what_arrived` | read | Grade a past list against the next ten years | `reveal` |
| `run_cypher` | read | Any read-only Cypher, 50 rows at most | written by the agent |
| `what_if` | action | Suppose a species turns up in one more place: write the sighting, re-score a list and delete it, in one transaction | `whatif` |
| `add_to_shortlist`, `remove_from_shortlist`, `view_shortlist` | action | The person's own shortlist, per place | names by id |
| `export_csv` | action | A list as CSV, with routes and credits | `watchlist`, `seen_in` |
| `open_view` | action | A link to the right view on the site | none |

**Two answerers, the same tools.** The **built-in planner** ([`planner.ts`](../apps/web/src/agent/planner.ts)) reads the question for a place, a species, a year and a group, calls the tools in a fixed order and writes the answer from their rows: no model, no key. **Claude** ([`claude.ts`](../apps/web/src/agent/claude.ts)) gets the tools as tool definitions and chooses them itself, for up to 12 rounds. Neither the planner nor the system prompt states a number the graph didn't return. Providers, models and where your key goes are in [Run it yourself](#the-agent-provider-models-and-your-own-key).

**The same tools over MCP.** [`apps/web/src/mcp/`](../apps/web/src/mcp) serves the 14 tools, two prompts (`watch_briefing`, `check_past_list`) and two resources (`stowaway://guide`, `stowaway://about`) over stdio. It builds the same graph with Relate's WebAssembly build under Node, so its answers are the site's. It runs locally because building the graph takes about 430 MB in Node, more than a Cloudflare Worker's 128 MB ([D33](DECISIONS.md)). Relate's own MCP server is used twice more in [`agent/`](../agent): read-only on the 2000 capsule, and writable on a shared forecast ledger, for a blind forecasting test.

**Agent-ready site.** [`/llms.txt`](https://stowaway.byharsh.cv/llms.txt) lists the views, their URL parameters (stable: `place`, `year`, `group`, `reveal`, `taxon`, `q`), the MCP setup and the data files; [`/llms-full.txt`](https://stowaway.byharsh.cv/llms-full.txt) has every docs page. [`AGENTS.md`](../AGENTS.md) briefs coding agents working on this repository.

**Tested three ways:** the tools, planner and trail on the real graph ([`agent.test.ts`](../apps/web/src/agent/agent.test.ts), [`trail.test.ts`](../apps/web/src/agent/trail.test.ts)), Claude's tool loop in a real browser against a stubbed API ([`ask.spec.ts`](../apps/web/e2e/ask.spec.ts)), and the MCP server through a real MCP client ([`mcp.test.ts`](../apps/web/src/mcp/mcp.test.ts)). The site's Claude route is tested against a stubbed Anthropic API ([`site-claude.test.ts`](../apps/web/src/agent/site-claude.test.ts)), and [`spec.test.ts`](../apps/web/src/agent/spec.test.ts) keeps the prompt and tools it sends identical to the agent's source.

**Screenshots: Ask STOWAWAY and Ask Pip**

![Ask STOWAWAY: why the Asian tiger mosquito is on Spain's insect list in 2000. Above the answer, the trace of the four lookups it made (find_species, run_cypher, watch_list, route_evidence), each a Relate call that opens onto its Cypher; then the answer with the route counts behind it, and the question box with who answers](media/ask.png)

Ask STOWAWAY. Above the answer, **What it looked up in the records** ("Looked it up in 4 steps, 2.9 s") opens onto every lookup in order: the tool, a plain title, what it was asked, the Cypher, its parameters, rows and milliseconds. Each answer has **Copy**, **Ask again** and **Answer looks wrong? Tell us**; you can also ask by voice.

![Ask Pip open beside the map of routes: Pip answers "What is a route?" from the word list at once, with no model, and suggests other questions the map leans on](media/ask-pip.png)

Ask Pip, on every app page. A word STOWAWAY uses is explained at once from its word list ([`words.ts`](../apps/web/src/lib/words.ts), the same list as [the glossary](https://stowaway.byharsh.cv/docs/words)), with no model. Anything else goes to Claude, which can look things up with the same tools; every lookup is shown and kept in the trail.

## ToolCall provenance: every lookup kept in the graph

Each tool call, from either answerer, is written into the Relate graph in your tab as it happens, next to the records, following Relate's [tool-call provenance recipe](https://relatedb.ai/cookbook/tool-call-provenance/) ([D49](DECISIONS.md)):

```mermaid
graph LR
  S["(:Session)"] -- "HAS_CALL {ts}" --> C["(:ToolCall)<br/>name, ask, status, rows"]
  C -- "TOUCHED" --> R["(:Region)"]
  C -- "TOUCHED" --> X["(:Taxon)"]
  S -- "ANSWERED {ts}" --> A["(:Answer)<br/>turn, ask, text"]
  A -- "BASED_ON" --> C
```

| Rule | How |
| --- | --- |
| A call is stored once, with its time | `(session, seq)` is a `NODE KEY`; `HAS_CALL.ts` must exist and be an `INTEGER` (relationship-property constraints, [`schema.cypher`](../queries/trail/schema.cypher)) |
| A call and its edges are kept together or not at all | One statement per call ([`record_call.cypher`](../queries/trail/record_call.cypher)) |
| A refused call is kept, and touches nothing | `status` is `read`, `committed` (an action ran) or `rolled_back` (refused), with the reason and no `TOUCHED` edges |
| The agent can read it but not change it | Written only by the fixed statements in [`queries/trail/`](../queries/trail); `run_cypher` stays read-only, so Claude can answer "what did you look up earlier?" but can't edit a call |
| It stays between visits, and only you clear it | It lives in browser storage with the graph; the record counts leave it out |

Under each answer, **Kept in the graph** draws that answer's trail as [`answer_graph.cypher`](../queries/trail/answer_graph.cypher) reads it back. [The agent's trail](https://stowaway.byharsh.cv/trail) lists every answer, then answers the recipe's audit question per tool ([`by_tool.cypher`](../queries/trail/by_tool.cypher)) and the places and species looked at most ([`most_touched.cypher`](../queries/trail/most_touched.cypher)). The MCP server keeps a trail in its own graph too, one session per run.

**Screenshot: an answer's trail, read back from the graph**

![An answer's trail, read back from the graph under the answer on the Ask page: the answer on the left, the four numbered lookups it was based on, and the places and species they touched. Pointing at lookup 3, Rank the watch list, lights the places and species it touched, from Spain to the Asian tiger mosquito](media/trail.png)

## The agent: provider, models and your own key

| | |
| --- | --- |
| **Provider** | Anthropic: the Messages API with tool use |
| **Models** | Claude Sonnet 5.5 (`claude-sonnet-5-5`), the default, and Claude Haiku 5.5 (`claude-haiku-5-5`), on the site's key. Claude Opus 5.5 (`claude-opus-5-5`) with your own key. Ask Pip uses Haiku 5.5 when it can |
| **No key at all** | Pick **Built-in planner** under **Who answers** in the question box. It calls the same tools and writes the answer from their rows, with no model. It is also what answers if the site's key is missing or refused, and the Ask page says so |
| **The site's key** | Nothing to set up on [the live site](https://stowaway.byharsh.cv/ask): Claude is the default answerer when the site's key is set up. A question already answered with the same lookups, such as a suggested one, comes back at once from the [7-day cache](ARCHITECTURE.md#architecture) |
| **Your own key** | On [the Ask page](https://stowaway.byharsh.cv/ask), open the side panel (**Who answers**; on a phone it sits under the chat), switch on **Use my own Anthropic key** and paste it into **Anthropic API key**. If the site's key isn't set up, the field shows without the switch. **Keep it until this tab closes** is optional; otherwise it is kept only in the page |
| **Where your key goes** | From your browser straight to `api.anthropic.com`, never through the site. Usage is billed to your Anthropic account |

`/ask?q=…` asks a question on arrival with the built-in planner, so a link can carry one: [why is the red palm weevil on the USA's list?](https://stowaway.byharsh.cv/ask?q=Why%20is%20the%20red%20palm%20weevil%20on%20the%20USA%27s%20list%3F)

## Give your own agent the tools over MCP

<!-- runnable timeout=600 omit-lines="^claude mcp add" -->
```sh
pnpm install && pnpm build:mcp                                       # writes apps/web/dist-mcp/main.js (Windows PowerShell 5.1: use ; instead of &&)
node apps/web/dist-mcp/main.js --help                                # what CI runs
claude mcp add stowaway -- node "$PWD/apps/web/dist-mcp/main.js"      # Claude Code (bash, zsh or PowerShell 7; `$PWD` works in PowerShell too)
```

For **Claude Desktop** (`claude_desktop_config.json`) or **Cursor** (`.cursor/mcp.json`), use the block in [`agent/stowaway.mcp.json`](../agent/stowaway.mcp.json) with the absolute path to `main.js`. On Windows, write the path with forward slashes or doubled backslashes, for example `"C:/path/to/stowaway/apps/web/dist-mcp/main.js"`.

```json
{
  "mcpServers": {
    "stowaway": {
      "command": "node",
      "args": ["/absolute/path/to/stowaway/apps/web/dist-mcp/main.js"]
    }
  }
}
```

Options: `--graph-dir DIR` (default `apps/web/public/graph`), `--shortlist FILE` (or `STOWAWAY_SHORTLIST`; default `~/.stowaway/shortlist.json`), `--query-timeout SECONDS` (or `STOWAWAY_QUERY_TIMEOUT`; default 30), `--help`. Logs go to stderr; stdout carries only the protocol. The graph runs in a worker thread: Relate can't interrupt a running query ([relatedb/relate#1393](https://github.com/relatedb/relate/issues/1393)), so a query that runs past the limit is stopped by restarting the graph, the call says how to narrow it, and the next call works again after a reload of about 5 seconds. The server builds the graph in about 5 seconds and needs no key: your MCP client's own model does the asking.

**A sealed past graph, for an agent that must not see the future:** `relate serve --mcp stdio --database data/capsules/2000.rl --read-only`. The config is in [`agent/mcp.json`](../agent/mcp.json) and the brief in [`agent/PROMPT.md`](../agent/PROMPT.md). Keep it apart from the STOWAWAY server, which holds today's graph. The servers, recipes and grader are tested; the blinded agent run hasn't happened yet ([`agent/README.md`](../agent/README.md)).
