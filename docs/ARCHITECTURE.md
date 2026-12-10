# Architecture

The README's sections on how the parts fit together, what leaves your browser tab, what is in the repository, the tools used and how the project was built and checked, in full. [Back to the README](../README.md).

One Relate graph, used in four places: the Python pipeline that builds and grades it, the website that rebuilds it in your tab, the agent that answers on it, and an MCP server that lends the agent's tools to other clients. The site is static files on Cloudflare plus two server routes in one Worker, `/api/claude` and `/api/pulse`, which keep their data in one KV namespace, `PULSE`.

```mermaid
flowchart LR
  subgraph build["Build and grade, once: Python and relate-db"]
    FR["FirstRecords v4.0<br/>checksummed"] --> PD["pandas: clean"]
    PD --> ST[("data/stowaway.rl<br/>single-file Relate store")]
    GB["GBIF: counts by country,<br/>common names"] --> ST
    ST -- "queries/learn/*.cypher" --> RT["ROUTE edges,<br/>learned in Relate"]
    RT --> ST
    ST -- "records up to a year only" --> CP[("data/capsules/<br/>1980 1990 2000 2010")]
    CP -- "watchlist.cypher" --> RS["results/: back-test,<br/>stress tests, sealed forecast"]
    ST -- "stowaway export" --> EX["apps/web/public/graph/"]
  end
  subgraph tab["Your browser tab"]
    WK["Relate WASM in a web worker,<br/>kept in OPFS"]
    UI["Pages and Ask STOWAWAY,<br/>14 tools, trail in the graph"]
    UI <--> WK
  end
  subgraph cf["Cloudflare Worker"]
    AC["Route /api/claude<br/>site's key, fixed prompt and tools"]
    AP["Route /api/pulse"]
    KV[("KV: weekly counts,<br/>answers kept 7 days")]
    AC --> KV
    AP --> KV
  end
  EX -- "first visit" --> WK
  UI -- "question and compact<br/>tool results" --> AC
  AC --> AN["Anthropic<br/>Messages API"]
  UI -. "your own key, direct" .-> AN
  UI -. "a place id, once a day" .-> AP
  EX --> MCP["STOWAWAY MCP server<br/>Node, stdio, same 14 tools"]
  CP -- "relate serve, read-only" --> RM["Relate's MCP server"]
  MCP --> CL["Claude Desktop, Cursor,<br/>Claude Code"]
  RM --> CL
```

| Part | Language | Where | What it does |
| --- | --- | --- | --- |
| Pipeline | Python 3.10+, `relate-db` 1.5.0 | [`pipeline/`](../pipeline) | Downloads and cleans the data, builds the stores, learns routes in Cypher, runs the back-test and the stress tests, seals the forecast, exports for the browser, and `stowaway verify` |
| Queries | Cypher | [`queries/`](../queries) | Every query, used unchanged by the pipeline, the site, the agent, the MCP server and the tests |
| Stores | Relate single-file | [`data/`](../data) | `stowaway.rl` and the sealed capsules, with SHA-256 in `BUILD.json` |
| Website | TypeScript, React, Vite, Astryx | [`apps/web/`](../apps/web) | Rebuilds the graph in a worker with `@relate/relate-wasm`, and every page asks it |
| Agent | TypeScript | [`apps/web/src/agent/`](../apps/web/src/agent) | One table of 14 tools; a built-in planner, or Claude on the site's key or the visitor's own |
| Worker | TypeScript, Cloudflare Workers, KV | [`apps/web/worker/`](../apps/web/worker), [`wrangler.jsonc`](../wrangler.jsonc) | `/api/claude`: Claude on the site's key, with its own prompt and tools from `agent-spec.json` and a 7-day answer cache. `/api/pulse`: anonymous weekly counts. Both keep their data in one KV namespace, `PULSE`. Every other path is a static file |
| MCP server | TypeScript, MCP SDK | [`apps/web/src/mcp/`](../apps/web/src/mcp) | The same tools over stdio for Claude Code, Claude Desktop and Cursor |
| Docs | Next.js, Fumadocs | [`apps/docs/`](../apps/docs) | The docs site, merged under `/docs` |

**`/api/claude`** ([`claude.ts`](../apps/web/worker/claude.ts)) lets visitors ask Claude with nothing to set up. It adds the site's own system prompt and 14 tool definitions, never the caller's ([`agent-spec.json`](../apps/web/worker/agent-spec.json), generated from the agent's source), so the key can't be borrowed for other work. Same-origin requests only, two models (Sonnet 5.5 and Haiku 5.5), at most 60 messages and 400 KB per request, `max_tokens` fixed at 2048, and rate limits of 20 requests a minute per visitor and 240 for the whole site. The key is a Worker secret: not in the repo, in GitHub secrets or in the browser bundle ([`SECURITY.md`](../SECURITY.md), [D51](DECISIONS.md)).

**The answer cache.** On the site's key, /api/claude keeps each successful reply from Anthropic in Cloudflare KV for 7 days, under the SHA-256 of the exact request (the model, the messages and the site's prompt and tools). The same question with the same lookups, such as a suggested question, is then answered at once from the cache, without spending the key or the rate limit. Nothing is logged, and with your own key nothing goes through the site or its cache.

**The pulse.** A second Worker route, /api/pulse, keeps a few anonymous counts for the current week in Cloudflare KV: how many lists were opened, the five places whose lists were opened most, and how many questions Claude answered on the site's key, and how many of those came from the cache. Only place ids and counts are stored: no IP, user agent, question or id. Counts are batched and written to one key a week, so a few can be lost when two writes meet: they are a floor, not an exact tally. The start page shows them; the browser's side is [`pulse.ts`](../apps/web/src/lib/pulse.ts), the Worker's is in [`apps/web/worker/`](../apps/web/worker).

## What leaves your tab

Nothing to install, no account, no key: the graph loads into your tab, and the records and everything you do stay there. The only things sent are which place's list you open (anonymous, at most once a day per place, and nothing at all if your browser sends Global Privacy Control or Do Not Track) and, if you ask Claude, your question, which goes to Anthropic. The fonts are served from the site and there is no analytics script.

| When | What is sent | Where |
| --- | --- | --- |
| You open a list | That place's id, at most once a day per place from this browser. Nothing under Global Privacy Control or Do Not Track | `/api/pulse`, into anonymous weekly counts in Cloudflare KV |
| You ask Claude on the site's key (Ask, or Ask Pip) | Your question, and the compact results of the tools Claude calls in your tab | Through `/api/claude` to Anthropic; the reply is cached in KV for 7 days, as above |
| You read an early-signals feed | Nothing beyond the request itself, like any web page; no cookie, no sign-up, nothing stored. The feed is public data | `/feeds/<place id>.xml`, built from the daily early-signals value in KV (read only), cached at the edge for an hour |
| You ask Claude with your own key | The same | Straight from your browser to `api.anthropic.com`, never through the site or its cache |

## What's in this repository

| Path | What |
| --- | --- |
| [`data/`](../data) | The full graph (`stowaway.rl`), the sealed capsules, `BUILD.json` with every hash, and cached GBIF counts |
| [`queries/`](../queries) | Every Cypher query, shared by the site, the CLI, the pipeline, the tests and the agent; `learn/` learns the routes, `trail/` keeps the agent's lookups |
| [`pipeline/`](../pipeline) | Download, clean, load, learn, back-test, stress-test, seal, export and `stowaway verify` (Python) |
| [`results/`](../results) | The back-test, the stress tests, the exploratory checks and the sealed forecasts |
| [`apps/web/`](../apps/web) | The live site (React, Vite, Astryx, Relate WASM in a worker): `src/engine/` runs Relate, `src/agent/` is the agent, `src/mcp/` the MCP server, `e2e/` the browser tests. `worker/` holds the site's two server routes: `/api/claude` (Claude on the site's key, with its own prompt and tools from `agent-spec.json` and a 7-day answer cache) and `/api/pulse` (anonymous weekly counts), both keeping their data in one KV namespace, `PULSE` |
| [`apps/web/public/og/`](../apps/web/public/og) | One share card per place, drawn from the sealed forecast; the static `/s/<place>` pages that carry them are written at build time |
| [`apps/docs/`](../apps/docs) | The docs site (Fumadocs, Next.js), merged under `/docs` |
| [`agent/`](../agent) | MCP configs (STOWAWAY's server, Relate's on a capsule) and the blind forecasting brief and grader |
| [`brand/`](../brand) | The animated mark, wordmark, Pip, social card, fonts and the script that builds them |
| [`video/`](../video) | The first demo film, made in code from recordings of the real site ([how](../video/README.md)). The submitted film is made outside this repo |
| [`docs/`](.) | Requirements, pre-registration, decisions, research log, red team, one file per feature in `issues/`, upstream notes |
| [`.devcontainer/`](../.devcontainer) | The GitHub Codespaces container, set up as CI sets things up |

## Statement of tools used

- **Relate 1.5.0** (Neo4j): the CLI (queries, `relate clone`, `relate serve` for MCP, HTTP and Bolt, the agent skill), `relate-db` for Python, `@relate/relate-wasm` in the browser and in the MCP server, and Relate's MCP server. The features used are listed [above](RELATE.md#every-relate-feature-in-use).
- **Data:** FirstRecords v4.0, Seebens & Renard Truong (2026), [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840), CC BY 4.0. GBIF.org (December 2026), occurrence counts by country and vernacular names, [gbif.org](https://www.gbif.org). Map: [Natural Earth](https://www.naturalearthdata.com) (public domain).
- **Services:** Cloudflare Workers (the static site and its two server routes), Cloudflare KV (one namespace, `PULSE`: the anonymous weekly counts and the 7-day cache of Claude's answers on the site's key) and Cloudflare's rate limiting; GitHub Actions (CI) and GitHub Codespaces; the Anthropic API.
- **AI in the product (optional):** the Ask page and Ask Pip can use Anthropic's Claude (Messages API with tool use; Sonnet 5.5 by default on the Ask page, Haiku 5.5, and Opus 5.5 with your own key), on the site's own key through the Worker route `/api/claude` (with a 7-day answer cache), or with the visitor's own API key, straight from the browser. The built-in planner, the word list and every other feature use no model.
- **Third-party software:** the MCP TypeScript SDK, pandas, numpy, React, React Router, Vite, Vitest, Playwright, axe-core, Astryx (Meta's open-source design system), StyleX, Motion, d3-geo, topojson-client, Fumadocs, Next.js, Tailwind CSS, fontTools; motion patterns rewritten from React Bits and beUI (see [DESIGN.md](../DESIGN.md), section 6); fonts Inter and Geist Mono (SIL OFL); design references read through getdesign.md (Linear, Vercel, Raycast).
- **The demo film:** Remotion, from recordings of the live site; scenes built from bought getdesign.md HyperFrames video templates, filled with STOWAWAY's own tools, numbers and results and labelled as illustrations; voices from Sarvam's Bulbul v4; music written in code ([D48](DECISIONS.md)).
- **AI tools:** the code, docs, brand and design were written with AI coding assistance (Claude), directed and reviewed by Harsh Bhanushali. The product calls Claude only when a visitor asks Claude on the Ask page or in Ask Pip.

## How it was built and checked

Pipeline, unit and browser tests in CI on every pull request; every page checked with axe (WCAG 2.0 to 2.2, A and AA) in dark and light, on a desktop and a phone; the pre-registration, the decisions log and ten rounds of red-teaming in [`docs/`](.).

| | |
| --- | --- |
| Tests | Pipeline tests (`stowaway verify`, the stores, route parity, the sealed forecast), unit tests (browser-graph parity, the agent's tools and planner on the real graph, the agent's trail and its constraints, the MCP server through an MCP client, the site's Claude route against a stubbed API, colour contrast, the share pages against the sealed forecast) and browser tests (every page in a real browser checked with axe in both colour modes, phone widths, the main flows, Claude's tool loop against a stubbed API, the trail read back after a reload, a visit that leaves mid-build, and shared links), all run in CI on every pull request ([`ci.yml`](../.github/workflows/ci.yml)) |
| Accessibility | Every page passes axe-core (WCAG 2.0 to 2.2, A and AA, plus best practices, zero violations allowed) in dark and light, on a desktop and a phone ([`helpers.ts`](../apps/web/e2e/helpers.ts)). Every colour pair is measured in a unit test. It works with a keyboard and a screen reader, Pip and the globe keep still under reduced motion, and the shortlist prints black on white |
| Design | Every screen is made from [Astryx](https://github.com/facebook/astryx), Meta's open-source design system: about 60 of its components, themed with STOWAWAY's tokens. Only what Astryx has no part for is drawn by hand: the dotted globe, the map of routes, the graph drawing, the track-record squares and Pip. [`DESIGN.md`](../DESIGN.md) is the full system |
| [`docs/PREREG.md`](PREREG.md) | The test, written down and hashed before it ran. Never edited since |
| [`docs/PRD.md`](PRD.md) | The problem, users, requirements and their status |
| [`docs/REDTEAM.md`](REDTEAM.md) | Ten rounds of attacking our own entry, from the science to the design to Relate itself to an end-to-end product audit: 93 findings, each fixed with a check, accepted as a limit, or still open |
| [`docs/RESEARCH.md`](RESEARCH.md) | Sources and 26 experiments, including the ideas that failed |
| [`docs/DECISIONS.md`](DECISIONS.md) | Every decision that shapes the project, one line each, with what was turned down |
| [`docs/issues/`](issues) | One file per feature or fix; each became an issue and a pull request. The [product audit](issues/040-product-audit.md) swept every screen in dark, light and on a phone |
| [Research it builds on](https://stowaway.byharsh.cv/docs/research) | Hubs, bridgeheads, emerging species: what the literature says and where STOWAWAY agrees or falls short |
