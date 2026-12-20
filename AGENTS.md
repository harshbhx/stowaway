# AGENTS.md

For coding agents working on STOWAWAY. People should start with [README.md](README.md); agents that want to *use* STOWAWAY (not change it) want [llms.txt](https://stowaway.byharsh.cv/llms.txt) or the MCP server in [agent/](agent).

## What this is

A Relate graph of first records of foreign species, a model that learns routes between places in Cypher, a website that runs the same graph in the browser (Relate WebAssembly), an agent with tools on that graph, and an MCP server with the same tools.

## Layout

| Path | What |
| --- | --- |
| `queries/` | Every Cypher query. The site, the CLI, the pipeline, the agent and the tests all read these files; change a query here, nowhere else |
| `pipeline/` | Python: download, clean, build the stores, learn routes, back-test, stress-test, export, `stowaway verify` |
| `data/` | The stores (`stowaway.rl`, `capsules/*.rl`) and `BUILD.json` with their SHA-256 |
| `results/` | The scorecard, stress tests, exploratory checks and the sealed forecasts |
| `apps/web/` | The site (React, Vite, Astryx). `src/engine/` runs Relate in a worker; `src/agent/` is the agent; `src/mcp/` the MCP server; `worker/` the site's server routes: `/api/claude`, `/api/pulse`, `/api/live-score`, the Atom feeds under `/feeds/`, and `/mcp`, passed on to the hosted MCP server |
| `apps/docs/` | The docs (Fumadocs, Next.js), merged into the site at `/docs` |
| `brand/` | The mark, fonts and tokens; `brand/tools/build_brand.py` generates them |
| `video/` | The demo film (Remotion, its own install): footage filmed from the built site, numbers from one file, one render per scene |
| `docs/` | PRD, pre-registration, decisions, research log, red team, one file per feature in `issues/` |

## Commands

```sh
pnpm install
pnpm dev                                   # site on :5173
pnpm test                                  # unit tests (vitest): parity, agent, MCP, contrast
pnpm --filter @stowaway/web e2e            # the browser tests + axe, dark and light, desktop and phone (needs a build: pnpm build)
pnpm --filter @stowaway/web screenshots    # retake docs/media/*.png from the build
pnpm --filter @stowaway/web cards          # redraw the share cards (public/og/) after the sealed forecast or the brand changes
(cd video && npm install && npm run build)  # the demo film; video/README.md says how to change one scene
pnpm build:mcp                             # the MCP server, apps/web/dist-mcp/main.js
pnpm --filter @stowaway/web precompute     # re-make public/precomputed/ (the first screens' answers) after the graph changes
pip install -e "pipeline[dev]" && pytest pipeline/tests
ruff check .                               # lint the Python (ruff.toml); CI runs the same
stowaway verify                            # the published result, from committed files, in about a minute
stowaway validate                          # exploratory: the lists against EU and EPPO watch lists (results/VALIDATION.md)
```

## Rules that keep the result honest

- **Never edit `docs/PREREG.md`.** Its SHA-256 is published; `stowaway verify` checks it.
- **Never rebuild the data** (`stowaway build`, `all`, `gbif`, `forecasts`) unless the task is exactly that: it changes the stores' hashes and can break the sealed forecast's seal. `results/forecasts-2023.json` is never edited.
- The site's graph must answer exactly like `data/stowaway.rl`: `src/engine/parity.test.ts` checks it. Don't add a query to the site that isn't in `queries/`.
- The agent's tools live in one table, `apps/web/src/agent/registry.ts` (reads in `tools.ts`, actions in `actions.ts`). The planner, Claude on the site and the MCP server all use it; don't fork a tool for one of them.
- Tools that only read are `kind: "read"`; anything that changes state or hands the person something is `kind: "action"`. `run_cypher` stays read-only (`isReadOnly` in `src/engine/graph.ts`); the what-if is the one write, and it deletes its own sighting in the same statement.
- An answer's numbers come from tool results. Never add text to the planner or the system prompt that states a number the graph didn't produce. An answer's components (`apps/web/src/agent/a2ui.ts`, in the shape of Google's A2UI) follow the same rule in code: every value is a binding into the answer's own tool results, and a message with data of its own is refused. Don't add a component property that takes a literal number; add one to the catalog in `a2ui.ts` and draw it in `ui/agent/Visuals.tsx`.
- No secrets in the repo. The site's Anthropic key is a Worker secret (`npx wrangler secret put ANTHROPIC_API_KEY`), set by the owner: never in the repo, in GitHub secrets or in the browser bundle. In development it is the `ANTHROPIC_API_KEY` environment variable, read only by the dev server. A visitor's own key never leaves their browser except to `api.anthropic.com`.

## Style

- Writing: plain words, sentence case, no hype; say what fails as clearly as what works. Most picks miss, and the site says so.
- Design: [DESIGN.md](DESIGN.md) (version 5, "Night watch, lit", built on Astryx). The lit layer (one soft light per page, cards that catch the light, large figures, the page's arrival) is `apps/web/src/styles/lit.css`; the first visit (the boot frame in `index.html`, `lib/boot.ts`, the progress in `ui/app/Progress.tsx`) is DESIGN.md section 7a: placeholders keep the exact size of what replaces them, and nothing that loads may move the page. Build every screen from Astryx components (`pnpm exec astryx component <Name>`, `pnpm exec astryx docs principles`); hand-written CSS is only for what Astryx has no part for (the globe, the map, the graph drawing, the squares, Pip). Headlines are `Heading type="display-1|2|3"` (sizes live in the theme), app pages use `AppPage` and `DetailPanel` (`ui/app/AppPage.tsx`), species rows use `SpeciesList`, site sections use `SiteHead`, hashes use `Hash`. Pip, the guide and companion, lives in `apps/web/src/ui/pip/` (DESIGN.md section 6a): it never carries a number, a warning or an answer that isn't also in the page's own text. Words a newcomer may not know go in `apps/web/src/lib/words.ts`, once. Colour roles never mix: lavender is the forecast and the action, green means it arrived or passed, yellow is a caution, label colours are categories.
- Accessibility: every page passes axe at WCAG 2.2 AA in the e2e suite; keep it that way.
- Files under ~400 lines; one canonical helper per job (`lib/lists.ts` is the one place a watch list is fetched and ranked; `the()` in `lib/names.ts` puts "the" before a place name in a sentence; `longDate` in `lib/data.ts` writes a date out).
- `apps/web/public/precomputed/` holds the first screens' answers for each place (its lists, the two simple rules' lists, Reveal for the sealed years, the overview, the map and where each list comes from, and today's GBIF counts below 10, which the graph doesn't hold), computed by `pnpm --filter @stowaway/web precompute` with the same queries and the same code on the graph in Node. Never edit them by hand; re-make them when the graph changes (a file for another export is ignored). The site labels them and checks each one live once the tab's graph is open (`lib/verify.ts`); `lib/precomputed.test.ts` checks a sample against the live engine.
- The browser graph lives in OPFS. `engine/worker.ts` reuses it only when its Meta node matches the export's SHA-256; anything else is reset and rebuilt, so a half-built store from a visit that left early can't break later visits (an e2e test covers it).
- The site's Worker (`apps/web/worker/`, routed by `worker/index.ts` and tested in `src/lib/workerRoutes.test.ts`; config in `wrangler.jsonc`) runs only for `/api/*`, `/feeds/*` and `/mcp`. Three routes are the site's own API: `/api/claude` (`worker/claude.ts`), so visitors can ask Claude on the site's key, `/api/pulse` (`worker/pulse.ts`), a few anonymous weekly counts, and `/api/live-score` (`worker/live.ts`), a read-only GET of the daily early-signals check: the KV key `live-score`, written once a day by a job in a separate private repo (kept apart so this repo stayed as submitted during judging; the judged version is commit `2cbe178`), short-cached, falling back to `public/live-snapshot.json` (written from `results/live-score.json` by `apps/web/scripts/live-snapshot.mjs` at build) and never a 5xx; the judges and scorecard pages show the snapshot first (`lib/live.ts`, `ui/LiveCard.tsx`). Two more only read or pass on: `/feeds/<place id>.xml` and `/feeds/all.xml` (`worker/feeds.ts`), Atom feeds built from the same KV value and kept at the edge for an hour, with no writes; and `/mcp`, which shows a person in a browser how to add the MCP server and passes everything else unchanged to the Worker `stowaway-mcp` (`deploy/mcp/`) over a service binding. Everything else is static files, and the records, the graph and every tool stay in the tab. Don't add routes, and don't widen these. `/api/claude` sends only the site's own system prompt and tools, same-origin, to two models, with size caps and rate limits, logs nothing, and caches a 200 reply for 7 days in KV under the SHA-256 of the exact upstream body. `/api/pulse` takes exactly `{kind:"list", place}` for a place in the graph, same-origin and rate-limited, and stores counts and place ids, never an IP, a user agent, a question or an id; the page sends a count only once a day per place, and never under Global Privacy Control or Do Not Track (`src/lib/pulse.ts`, called by the overview and the watch list only). KV (binding `PULSE`) allows about 1,000 writes a day and one write a second per key, with no atomic increment: counts are batched per isolate and written as one weekly read-modify-write, so they are a floor; keep it that way. In development, `vite.config.ts` serves the three API routes from the same code, with KV in memory. Its prompt and tools are `apps/web/worker/agent-spec.json`, generated from the agent's source by `src/agent/spec.test.ts`: when a tool or the `SYSTEM` prompt changes, regenerate it with `pnpm --filter @stowaway/web exec vitest run src/agent/spec.test.ts -u`.
- A shared list's link preview is a static page per place (`/s/<id>`, written by `apps/web/scripts/share-pages.mjs` from `public/og/index.json`; `lib/share-page.ts`), not a Worker that rewrites pages.
- Commits: one logical change each, conventional subjects, authored as the maintainer. No AI co-author trailers.
