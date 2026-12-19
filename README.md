<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/lockup-animated-dark.svg">
    <img src="brand/logo/lockup-animated-light.svg" alt="STOWAWAY" width="520">
  </picture>
</h1>

<h3 align="center">Which foreign species could turn up in your country next?</h3>

<p align="center">A Relate graph of 79,621 first records that ranks what's coming,<br>shows the routes behind each name, explains it in plain words, and grades its own past warnings.</p>

<p align="center">
  <a href="https://stowaway.byharsh.cv"><img src="https://img.shields.io/badge/Try%20it%20live-stowaway.byharsh.cv-5E6AD2?style=for-the-badge" alt="Try it live: stowaway.byharsh.cv"></a>
  <a href="https://stowaway.byharsh.cv/docs/"><img src="https://img.shields.io/badge/Docs-read%20them-0B1524?style=for-the-badge" alt="Docs"></a>
  <a href="JUDGE.md"><img src="https://img.shields.io/badge/For%20judges-one%20page-8A6D1F?style=for-the-badge" alt="For judges: the one-page guide"></a>
  <a href="https://youtu.be/UT5VY9sLZ8k"><img src="https://img.shields.io/badge/Watch%20the%20film-1%3A56-B23A48?style=for-the-badge&logo=youtube&logoColor=white" alt="Watch the film (1:56)"></a>
</p>

<p align="center">Built for the <a href="https://relate.devpost.com">Relate by Neo4j hackathon</a> (December 2026). The version that was judged is the tag <a href="https://github.com/harshbhx/stowaway/tree/relate-hackathon-submission"><code>relate-hackathon-submission</code></a>; what changed since is in <a href="CHANGELOG.md">CHANGELOG.md</a>.</p>

**Contents:** [Use case](#use-case) · [How it uses Relate](#how-it-uses-relate) · [Setup and run](#setup-and-run) · [Where the data lives](#where-the-data-lives) · [With and without the graph](#with-the-graph-and-without-it) · [What it does](#what-it-does) · [Relate in depth](#relate-in-depth) · [Architecture](#architecture) · [Results](#results) · [For judges](#for-judges) · [Repository](#whats-in-this-repository) · [Tools used](#statement-of-tools-used) · [How it was built](#how-it-was-built-and-checked) · [Cite and licence](#cite-licence-and-credits)

## <img src="docs/media/heading-mark.svg" height="26" alt="">Use case
<a name="use-case-the-problem-and-who-its-for"></a>
<a name="the-problem-and-who-its-for"></a>

**In 2004 the Asian tiger mosquito, which can carry dengue, was found in Spain for the first time. Give STOWAWAY only the records up to 2000, and it puts that mosquito first on Spain's insect watch list.**

Invasive species cost the world more than $423 billion in 2019 ([IPBES 2023](https://www.ipbes.net/ias)), and the cheapest place to stop one is before it settles. So every season, plant-protection officers, port inspectors and farm advisers choose a few foreign species to watch for out of tens of thousands. A useful watch list is **short, ranked and explained**: an officer has to know not just *what* to look for, but *why this one*.

STOWAWAY answers one question:

> **Given everything recorded up to a year, which foreign species are most likely to be recorded in this place in the next ten years, and why?**

| Who | What they get |
| --- | --- |
| Biosecurity and plant-protection officers | A ranked shortlist for their country, with the routes behind every name, as CSV or a one-page printed briefing |
| Farm advisers and extension staff | What is one step away, in plain words, with common names |
| Students and researchers | An open graph, every query, and an honest back-test they can rerun |
| AI agents | Grounded answers from a sealed graph over MCP, unable to peek at the future |

Species don't spread at random. They move along trade and travel routes, and places that keep sending species to each other tend to keep doing it. So the question is a three-step, time-ordered path through a graph: *species → places it is already in → routes into your place*. A flat "where is this species" table can't answer it. You need the hop through the places, and you need time on every edge, so that a list made "as of 2000" knows nothing after 2000.

**The relationships that matter:** `(:Taxon)-[:RECORDED_IN {year}]->(:Region)`, when each species was first recorded in each place; `(:Region)-[:ROUTE {q}]->(:Region)`, how often species already in one place were later recorded in the other, learned from those records in Cypher; and `(:Taxon)-[:SEEN_IN]->(:Region)`, what GBIF already holds, so a species already seen there is set aside.

### What invasion scientists said

Seven researchers in six countries (South Africa, Germany, Belgium, Austria, Spain and India) checked the list for their own country and wrote back. The three below gave permission to be quoted or named; we promised the others we would not quote them without asking, so we don't.

Prof. Cang Hui (Mathematics, Stellenbosch University; SARChI Chair in Mathematical and Theoretical Physical Biosciences) looked at South Africa's list and wrote, quoted with his permission:

> "STOWAWAY looks a very interesting tool."

He found that only one of the species on South Africa's list, the giant clam *Tridacna gigas*, is already on South Africa's national alien list, and added: "It’s nearly impossible to validate the prediction as you will need many years to have confirmed new arrivals." That is why the forecasts are sealed now and graded later. He also gave two reasons a pick can miss without being wrong, now in [What this does not claim](#what-this-does-not-claim).

Dr Hanno Seebens (Ecological Informatics Group, Justus-Liebig University Giessen; co-author of FirstRecords, the dataset STOWAWAY is built on) wrote, quoted with his permission:

> "This is indeed an impressive visualisation tool."

He found that the map highlighted countries that were not real source regions; that is fixed. And he added his view, in his words: predicting routes between continents "likely requires more information than first records only", and the approach can only be judged against held-out data. We ran that check, and it supports him: in the back-test, picks whose strongest route starts on the same continent as the place were recorded there 10.0 times in 100, picks whose strongest route comes from another continent 3.8 times in 100, about what the simple neighbour rule gets. [Limits](https://stowaway.byharsh.cv/docs/limits) has the numbers.

Dr Tim Adriaens (Research Institute for Nature and Forest, INBO, Belgium), named with his permission, went through Belgium's list name by name and found several species on it already recorded in Belgium, among them the red oak *Quercus rubra*, long established there. That led to two fixes now on the live site: the GBIF check looks every species up under its accepted name ([the correction](#the-graph-model)), and today's lists also set aside species on the country's GRIIS checklist, at his suggestion.

## <img src="docs/media/heading-mark.svg" height="26" alt="">How it uses Relate

Relate is the engine here, not a store on the side. Relate learns the routes in Cypher, ranks the species in Cypher, runs the same graph in your browser tab, answers every agent tool, and keeps the agent's own lookups as nodes in the graph. Each claim below links to the file that shows it.

- **Mode:** single file. [`data/stowaway.rl`](data) is one Relate bundle (7.6 MB, 26,596 nodes, 349,131 relationships), with four sealed single-file capsules beside it in [`data/capsules/`](data/capsules). In your browser tab the same graph runs in Relate's WebAssembly build ([why, in full](#mode-single-file-and-why)).
- **Why this mode:** judges, agents and the CLI open the exact file the results came from; it lives in git; and a capsule hands an agent one read-only file that holds nothing after its year.
- **What the graph models:** foreign species (`:Taxon`, 26,303), places (`:Region`, 267), when each species was first recorded in each place (`RECORDED_IN {year}`, 79,621), the routes Relate learns between places (`ROUTE {q}`, 160,200, [learned in Cypher](#routes-are-learned-in-cypher-inside-relate)), what GBIF already holds (`SEEN_IN`), and the agent's own lookups (`Session`, `ToolCall`, `Answer`, [kept in the graph](#toolcall-provenance-every-lookup-kept-in-the-graph)). [The model, with every count](#the-graph-model).
- **Where the data lives:** [`data/`](data), [below](#where-the-data-lives).

### Mode: single file, and why

**Mode: single file.** [`data/stowaway.rl`](data) is one Relate bundle: 7.6 MB, 26,596 nodes, 349,131 relationships. Four sealed capsules sit beside it in [`data/capsules/`](data/capsules), 3 to 4 MB each.

**Why this mode:** judges, agents and the CLI open the exact file the results came from; it lives in git; and a capsule can be handed to an agent as one read-only file that holds nothing after its year. Each store is written, then compacted with `relate clone` (about 80 MB to 7.6 MB, [`store.py`](pipeline/stowaway/store.py)). Relate's WebAssembly build can't open a `.rl` bundle, so the website rebuilds the same graph from an export of this file, and a test checks that the two answer identically ([D3, D4](docs/DECISIONS.md)).

The graph model with every count, the routes learned in Cypher, the key queries, Relate in your browser tab, the agent's 14 tools, sealed capsules, every Relate feature in use and the bugs we fixed upstream are in [Relate in depth](#relate-in-depth).

## <img src="docs/media/heading-mark.svg" height="26" alt="">Setup and run
<a name="run-it-yourself"></a>

<a name="try-it-on-the-live-site"></a>

**A first result with no setup:**

| | |
| --- | --- |
| **Open the site** | [stowaway.byharsh.cv](https://stowaway.byharsh.cv). No install, no account, no key. The graph builds in your tab |
| **Check the result** | `pip install -e pipeline && stowaway verify`. It re-runs the registered test in Relate from the committed files: 16 checks, no download ([details](#verify-in-about-a-minute)) |
| **Use it from your agent** | Add **`https://stowaway.byharsh.cv/mcp`** as a connector: always on, read-only, no sign-in. In Claude Code: `claude mcp add --transport http stowaway https://stowaway.byharsh.cv/mcp`; in Claude: Customize › Connectors › Add custom connector ([every client](#remote-mcp-server)). Or run it yourself: `npx -y stowaway-mcp` in Claude Desktop, Cursor or Claude Code, or from source with `pnpm install && pnpm build:mcp` ([details](#give-your-own-agent-the-tools-over-mcp)) |

**To run it on your own machine**, you need:

| You need | For |
| --- | --- |
| Python 3.10+ | `stowaway verify` and the pipeline |
| Node 22.6+ (22.18+ recommended) and pnpm (`corepack enable` installs the version in [`package.json`](package.json)) | The site, the docs, the tests and the MCP server |
| The Relate CLI 1.5.0 or later, always with `--read-only` | Querying the store from a shell, Relate's MCP server, and compacting stores in a rebuild |

Or skip all of it: [![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/harshbhx/stowaway?quickstart=1)

### The 60-second judge tour

1. Open [stowaway.byharsh.cv](https://stowaway.byharsh.cv), pick a country and open its list. It shows the sealed forecast at once, then Relate's live answer from the graph in your tab. (The first visit builds the graph: about 10 to 40 seconds, depending on the computer.)
2. Open [Spain's insect list as of 2000](https://stowaway.byharsh.cv/watch?place=80&year=2000&group=insects). The Asian tiger mosquito is first.
3. Press **Reveal**. 4 of the top 20 were first recorded in Spain by 2010, against 3 for each simple rule, and the mosquito is marked **Arrived 2004**. Switch to **Graph** to see the Relate pattern behind the list.
4. On [Ask](https://stowaway.byharsh.cv/ask), ask *Why is the Asian tiger mosquito on Spain's list in 2000?* and open the trace: every lookup, with its Cypher. [The agent's trail](https://stowaway.byharsh.cv/trail) reads those lookups back from the graph.
5. [For judges](https://stowaway.byharsh.cv/judges) takes the criteria one by one, with the architecture and every Relate feature in use.

Then run `stowaway verify` ([how](#verify-in-about-a-minute)) to check the headline yourself. [`JUDGE.md`](JUDGE.md) is the same tour on one page, with the expected output and every headline number mapped to its file and command.

### Verify in about a minute

No download, no rebuild: `stowaway verify` re-runs the registered test in Relate from the committed files and checks every published hash. It needs only the Python bindings, so it runs natively on macOS, Linux and Windows.

macOS and Linux:

<!-- runnable timeout=900 -->
```sh
git clone https://github.com/harshbhx/stowaway && cd stowaway
python3 -m venv .venv && . .venv/bin/activate
pip install -e pipeline
stowaway verify
```

Windows (PowerShell):

<!-- runnable skip-ci="PowerShell; the Windows job of A judge's first run runs these same commands" -->
```powershell
git clone https://github.com/harshbhx/stowaway; cd stowaway
python -m venv .venv; .venv\Scripts\Activate.ps1
pip install -e pipeline
stowaway verify
```

<details>
<summary><b>What it prints, and what each check compares</b></summary>

The virtual environment matters on recent macOS (Homebrew Python) and Debian or Ubuntu, which refuse a system-wide `pip install`. It prints a short header, then the 16 checks grouped by what they prove, each with the numbers it compared and its time, then a summary. Colour and tick marks appear only in a terminal that shows them; piped output stays plain ASCII, as here (`stowaway verify --json` prints the same results as JSON). It looks like this:

```text
STOWAWAY verify --- re-running the published result from the committed files
No download and no rebuild. Nothing is written.

  Relate            1.5.0 (relate-db)
  Stores            data/stowaway.rl and 4 sealed capsules (1980, 1990, 2000, 2010)
  Registered test   1990 and 2000: 30 places each, the top 100 of each watch list
  Pass bars         1.5x the size rule and 1.25x the neighbour rule, in both years

Published hashes  the files are the ones whose SHA-256 were published
  ok    docs/PREREG.md                0.0 s  sha256 51413d7602249e6d... matches results/scorecard.json
  ok    data/capsules/1980.rl         0.0 s  sha256 2cefc58d50cf88df... matches data/BUILD.json
  ok    data/capsules/1990.rl         0.0 s  sha256 0b6afcba8b3c5c3e... matches data/BUILD.json
  ok    data/capsules/2000.rl         0.0 s  sha256 ebaace17ac54bddc... matches data/BUILD.json
  ok    data/capsules/2010.rl         0.0 s  sha256 9c355602f110eae3... matches data/BUILD.json
  ok    data/stowaway.rl              0.0 s  sha256 1e552f53967e12a0... matches data/BUILD.json
  ok    results/forecasts-2023.json   0.0 s  sha256 33a574379721a069... the sealed 2023 forecast

Sealed capsules  each holds nothing recorded after its year
  ok    1980 capsule                  1.6 s  latest record 1980, nothing after 1980
  ok    1990 capsule                  2.0 s  latest record 1990, nothing after 1990
  ok    2000 capsule                  2.5 s  latest record 2000, nothing after 2000
  ok    2010 capsule                  2.5 s  latest record 2010, nothing after 2010

The registered test, re-run in Relate  watchlist.cypher on each capsule, graded on the full store
  ok    1990 graph hits              73.0 s  8.17 hits per 100 recomputed, 8.17 published, over 30 places
  ok    1990 against the rules               2.36x the size rule (needs 1.5x), 2.08x the neighbour rule (needs 1.25x)
  ok    2000 graph hits              67.4 s  5.53 hits per 100 recomputed, 5.53 published, over 30 places
  ok    2000 against the rules               2.68x the size rule (needs 1.5x), 1.95x the neighbour rule (needs 1.25x)

Verdict  the registered pass rule applied to those numbers
  ok    Verdict                       0.0 s  PASS, as published in results/scorecard.json

+----------------------------------------------------------------------------+
| 16 of 16 checks hold.                                                      |
| Total time  153.2 s                                                        |
| Verdict     PASS, reproduced.                                              |
| Read more   JUDGE.md: each headline number and how to reproduce it         |
+----------------------------------------------------------------------------+
```

The checks: the SHA-256 of the pre-registration, of the five stores and of the sealed forecast; each capsule's latest record; and, for 1990 and 2000, `watchlist.cypher` on the sealed capsule for each of the 30 registered places, graded with `reveal.cypher` on the full store, then the verdict under the rule in PREREG.md ([`verify.py`](pipeline/stowaway/verify.py)). It exits 0 when every check holds and 1 otherwise; a failed check prints what it expected, what it found and a hint.

</details>

### Open it in a Codespace

[Open STOWAWAY in a Codespace](https://codespaces.new/harshbhx/stowaway?quickstart=1). The container installs what CI installs: the pipeline with Relate 1.5.0 (`relate-db`), the newest Relate CLI, pnpm and the site's packages. When its terminal says *STOWAWAY is ready*, everything on this page works in it, and `pnpm dev` opens the site on a forwarded port. CI builds the same container and runs `stowaway verify` and the unit tests inside it ([`.devcontainer/`](.devcontainer), [`devcontainer.yml`](.github/workflows/devcontainer.yml)).

### Query the committed graph with the Relate CLI

Every command reads the committed file with the same `.cypher` files the site uses; more in [CLI recipes](https://stowaway.byharsh.cv/docs/cli).

<details>
<summary><b>Install the CLI, then a watch list, a species search and a sealed capsule</b></summary>

The installer is a shell script, so on Windows use WSL or the Codespace for this part. The commands read query files with `$(cat …)`, which needs bash or zsh.

<!-- runnable timeout=300 -->
```sh
curl -sSfL https://relatedb.ai/install.sh | bash
relate --version   # Relate 1.5.0 or later: the installer fetches the newest release

# Spain's insect watch list as of 2000 (top: Aedes albopictus, the Asian tiger mosquito; first recorded in Spain in 2004)
relate -d data/stowaway.rl --read-only --param place=80 --param asOf=2000 --param limit=10 --param group=insects --param fine=null \
  "$(cat queries/watchlist.cypher)"

# find a species by common name, then ask where it goes next
relate -d data/stowaway.rl --read-only --param text='tiger AND mosquito' --param limit=3 "$(cat queries/search_species.cypher)"
relate -d data/stowaway.rl --read-only --param taxon=6178 --param asOf=2000 --param limit=10 "$(cat queries/where_next.cypher)"

# a sealed capsule knows nothing after its year
relate -d data/capsules/2000.rl --read-only "MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS latest"
```

Every query opens the committed files with `--read-only`: a newer Relate that opens a store for writing upgrades its file format, which the pinned `relate-db` 1.5.0 can no longer read. Relate requires every parameter a query names, so pass `null` rather than leaving one out. Place ids: Spain 80, France 86, United Kingdom 91, India 118, Japan 132, New Zealand 188, United States 256. More in [CLI recipes](https://stowaway.byharsh.cv/docs/cli), including the HTTP and Bolt servers. No clone needed: [query it without cloning](https://stowaway.byharsh.cv/docs/quickstart#query-it-without-cloning) downloads the one 7.6 MB file and asks it the same questions.

</details>

### Run the site and docs

<!-- runnable timeout=900 omit-lines="^pnpm dev" -->
```sh
pnpm install
pnpm dev          # site on http://localhost:5173
pnpm dev:docs     # docs on http://localhost:3001/docs
pnpm build        # site + docs in apps/web/dist
```

`pnpm dev` also serves `/api/claude` from the same code as the live site, using `ANTHROPIC_API_KEY` from your environment if it is set (`export ANTHROPIC_API_KEY=…` on macOS and Linux, `$env:ANTHROPIC_API_KEY = "…"` in PowerShell). `STOWAWAY_SITE_KEY=0` turns it off. Without a key, Ask still works with the built-in planner, or with your own key in the page.

### The agent: provider, models and your own key

| | |
| --- | --- |
| **Provider** | Anthropic: the Messages API with tool use |
| **Models** | Claude Sonnet 5.5 (`claude-sonnet-5-5`), the default, and Claude Haiku 5.5 (`claude-haiku-5-5`), on the site's key. Claude Opus 5.5 (`claude-opus-5-5`) with your own key. Ask Pip uses Haiku 5.5 when it can |
| **No key at all** | Pick **Built-in planner** under **Who answers** in the question box. It calls the same tools and writes the answer from their rows, with no model. It is also what answers if the site's key is missing or refused, and the Ask page says so |
| **The site's key** | Nothing to set up on [the live site](https://stowaway.byharsh.cv/ask): Claude is the default answerer when the site's key is set up. A question already answered with the same lookups, such as a suggested one, comes back at once from the [7-day cache](#architecture) |
| **Your own key** | On [the Ask page](https://stowaway.byharsh.cv/ask), open the side panel (**Who answers**; on a phone it sits under the chat), switch on **Use my own Anthropic key** and paste it into **Anthropic API key**. If the site's key isn't set up, the field shows without the switch. **Keep it until this tab closes** is optional; otherwise it is kept only in the page |
| **Where your key goes** | From your browser straight to `api.anthropic.com`, never through the site. Usage is billed to your Anthropic account |

`/ask?q=…` asks a question on arrival with the built-in planner, so a link can carry one: [why is the red palm weevil on the USA's list?](https://stowaway.byharsh.cv/ask?q=Why%20is%20the%20red%20palm%20weevil%20on%20the%20USA%27s%20list%3F)

### Give your own agent the tools over MCP

#### Remote MCP server

STOWAWAY's MCP server is hosted at **`https://stowaway.byharsh.cv/mcp`**. It uses Streamable HTTP, is read-only, needs no sign-in and is always on. Nothing to install:

<!-- runnable skip-ci="adds a server to your Claude Code settings and calls the live server" -->
```sh
claude mcp add --transport http stowaway https://stowaway.byharsh.cv/mcp      # Claude Code
```

| Client | How to add it |
|---|---|
| Claude Code | the command above |
| claude.ai and Claude Desktop | Customize > Connectors, **+ Add**, **Add custom connector**, URL `https://stowaway.byharsh.cv/mcp`, sign-in method **No sign-in** |
| Cursor | in `.cursor/mcp.json` (one project) or `~/.cursor/mcp.json` (all): `{"mcpServers":{"stowaway":{"url":"https://stowaway.byharsh.cv/mcp"}}}` |
| VS Code | in the workspace's `.mcp.json`: `{"mcpServers":{"stowaway":{"type":"http","url":"https://stowaway.byharsh.cv/mcp"}}}`; the older `.vscode/mcp.json` takes the same entry under `"servers"` |
| Nothing hosted | run it on your own machine: `npx -y stowaway-mcp` ([below](#run-it-on-your-own-machine)) |

It keeps nothing between requests: no trail, and the shortlist lasts one request. The server runs with `--http` ([`http.ts`](apps/web/src/mcp/http.ts)) in a Cloudflare Container behind a Worker of its own, `stowaway-mcp` ([`deploy/mcp/`](deploy/mcp)). The site's Worker forwards `/mcp` to it. The container loads the whole graph before it answers. The Worker pings it every 5 minutes, so it keeps running and starts again within 5 minutes if it ever stops. Each address may make 120 requests a minute.

#### Run it on your own machine

The quickest way is the npm package [`stowaway-mcp`](packages/stowaway-mcp), published from this repository: the same server with the graph inside, so there is nothing to clone or build. It needs Node 22.18 or later.

<!-- runnable skip-ci="runs the package from the npm registry; the mcp-package job in ci.yml packs it from the commit under test and runs it over stdio instead" -->
```sh
npx -y stowaway-mcp --help                          # the first run installs it (about 40 MB with its dependencies)
claude mcp add stowaway -- npx -y stowaway-mcp      # Claude Code (on native Windows: claude mcp add stowaway -- cmd /c npx -y stowaway-mcp)
```

For **Claude Desktop**, **Cursor** and most other clients, the server is `"command": "npx", "args": ["-y", "stowaway-mcp"]` under `mcpServers`; the package's [README](packages/stowaway-mcp/README.md) has the blocks, the tools and the options. **As a Claude Code plugin** ([`plugin/`](plugin), with a skill that says when and how to use the tools): `/plugin install stowaway --marketplace harshbhx/stowaway`, or on Claude Code before 2.1.275 `/plugin marketplace add harshbhx/stowaway`, then `/plugin install stowaway@stowaway`.

**From source**, with the graph in this checkout:

<!-- runnable timeout=600 omit-lines="^claude mcp add" -->
```sh
pnpm install && pnpm build:mcp                                       # writes apps/web/dist-mcp/main.js (Windows PowerShell 5.1: use ; instead of &&)
node apps/web/dist-mcp/main.js --help                                # what CI runs
claude mcp add stowaway -- node "$PWD/apps/web/dist-mcp/main.js"      # Claude Code (bash, zsh or PowerShell 7; `$PWD` works in PowerShell too)
```

<details>
<summary><b>Claude Desktop and Cursor, the server's options, and a sealed past graph for a blind agent</b></summary>

For **Claude Desktop** (`claude_desktop_config.json`) or **Cursor** (`.cursor/mcp.json`), use the block in [`agent/stowaway.mcp.json`](agent/stowaway.mcp.json) with the absolute path to `main.js`. On Windows, write the path with forward slashes or doubled backslashes, for example `"C:/path/to/stowaway/apps/web/dist-mcp/main.js"`.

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

**A sealed past graph, for an agent that must not see the future:** `relate serve --mcp stdio --database data/capsules/2000.rl --read-only`. The config is in [`agent/mcp.json`](agent/mcp.json) and the brief in [`agent/PROMPT.md`](agent/PROMPT.md). Keep it apart from the STOWAWAY server, which holds today's graph. The servers, recipes and grader are tested; the blinded agent run hasn't happened yet ([`agent/README.md`](agent/README.md)).

</details>

### Rebuild everything from the source data

About 15 minutes with Python 3.10+ and the Relate CLI: `stowaway all`. A rebuild writes new store files, so their hashes change; the numbers should not.

<details>
<summary><b>The commands, and what a rebuild changes</b></summary>

Python 3.10+, with the Relate CLI on your PATH (it compacts the stores). About 15 minutes, most of it downloading and building.

<!-- runnable skip-ci="rebuilds the data from raw downloads (about 15 minutes, network); the manual rebuild job runs stowaway all" -->
```sh
pip install -e "pipeline[dev]"
stowaway all            # download (checksums checked), build stores, run the back-test, export for the browser
stowaway robustness     # the stress tests, about 3 minutes
stowaway forecasts      # re-derive every sealed list, about 10 minutes
```

A rebuild writes new store files, so their SHA-256 change; the numbers should not. CI's manual rebuild job runs `stowaway all` and checks the verdict is still PASS ([`ci.yml`](.github/workflows/ci.yml)). `git checkout -- data results` puts the committed files back.

</details>

### Run the tests

`pytest pipeline/tests`, `pnpm test` and `pnpm --filter @stowaway/web e2e`, the same as CI on every pull request.

<details>
<summary><b>Pipeline, unit and browser tests, as CI runs them</b></summary>

<!-- runnable timeout=1500 omit-lines="playwright install|@stowaway/web e2e" -->
```sh
pip install -e "pipeline[dev]" && pytest pipeline/tests        # the pipeline, the stores and stowaway verify
pnpm test                                                       # unit tests: parity, the agent, the MCP server, contrast
pnpm --filter @stowaway/web build
pnpm --filter @stowaway/web exec playwright install chromium    # on Linux add --with-deps
pnpm --filter @stowaway/web e2e                                 # every page in a real browser, checked with axe
```

The browser tests run against `vite preview`, which only uses a real Anthropic key with `STOWAWAY_SITE_KEY=1`, so they never spend one.

</details>

## <img src="docs/media/heading-mark.svg" height="26" alt="">Where the data lives

The store is committed as built, so you can open it without building anything: `data/stowaway.rl`, four sealed capsules in `data/capsules/`, and `data/BUILD.json` with every count and hash.

<details>
<summary><b>Every data file, and two commands that count what is in the store</b></summary>

The persistent store is committed as built, so you can open it without building anything:

| Path | What it holds |
| --- | --- |
| [`data/stowaway.rl`](data) | The Relate store, a single file (7.6 MB): every first record to 2023, the learned routes for 1980, 1990, 2000, 2010 and today, and the GBIF evidence |
| [`data/capsules/1980.rl`, `1990.rl`, `2000.rl`, `2010.rl`](data/capsules) | Four sealed single-file stores, each holding records up to its year and nothing after it; open them with `--read-only` |
| [`data/BUILD.json`](data/BUILD.json) | The node and relationship counts and the SHA-256 of every store, which `stowaway verify` checks |
| [`data/gbif/`](data/gbif) | Cached GBIF occurrence counts by country, and common names, so a rebuild needs no network |
| [`apps/web/public/graph/`](apps/web/public/graph) | The export the website loads; your browser rebuilds the same graph from it in Relate's WebAssembly build and keeps it in the tab's private storage (OPFS) for the next visit. Relate 1.6.0's WebAssembly build can't open a `.rl` file directly; the Relate team has landed `RelateDb.openBundle` for the next release ([relatedb/relate#1382](https://github.com/relatedb/relate/issues/1382), where we added this project as a use case), which would let the browser open `data/stowaway.rl` itself |

<!-- runnable -->
```sh
relate -d data/stowaway.rl --read-only "MATCH (n) RETURN labels(n)[0] AS label, count(*) AS nodes ORDER BY nodes DESC"
relate -d data/stowaway.rl --read-only "MATCH ()-[r]->() RETURN type(r) AS rel, count(*) AS n ORDER BY n DESC"
```

</details>

## <img src="docs/media/heading-mark.svg" height="26" alt="">With the graph, and without it

Give STOWAWAY the records up to 1990, or up to 2000, and nothing after. Each method names 100 species for each of the 30 places with the most records, and we count how many were first recorded there in the next ten years. The rules were written down and hashed before the test ran: [`docs/PREREG.md`](docs/PREREG.md).

| Hits per 100 picks, in each place's top 100 | As of 1990 | As of 2000 |
| --- | ---: | ---: |
| **Routes learned in Relate** (the graph) | **8.17** | **5.53** |
| Shuffled routes: the same strengths, pointed from random places (a graph with the wrong edges)\* | 3.96 | 2.67 |
| Neighbour rule: species already in the most places of the same world region (a flat rule, no routes) | 3.93 | 2.83 |
| Size rule: the most widespread species (a flat rule, no routes) | 3.47 | 2.07 |
| Chance | 0.44 | 0.34 |

**Result: PASS** in both years. The graph found 2.36 and 2.68 times as many real arrivals as the size rule (the bar was 1.5), and 2.08 and 1.95 times as many as the neighbour rule (the bar was 1.25). Most picks still miss, because a first record in a given place within ten years is rare: picking at random finds 0.44 and 0.34 per 100. The site shows the misses. [Full results](results/RESULTS.md) · [stress tests](results/ROBUSTNESS.md).

<sub>\* The shuffled routes are a stress test defined after the registered one: the average of 200 shuffles.</sub>

![Hits per 100 picks as of 1990 and as of 2000. Routes learned in Relate: 8.17 and 5.53. Neighbour rule: 3.93 and 2.83. Size rule: 3.47 and 2.07. Shuffled routes: 3.96 and 2.67. Pre-registered test, passed.](docs/media/graph-vs-no-graph.png)

- **An agent with the graph, and without it.** Claude (Sonnet 5.5) answered 24 officer questions three ways: with STOWAWAY's 13 graph tools (all it had on 9 December; the 14th, route chains, came after) it got **24/24**; with the same records as flat tables, 15/24 at four times the cost; with no tools, 3/24. On lookups the tables tie the graph; only the graph can answer the forecast questions. Read it with its limits: we wrote the questions and the grading, on the forecast questions the gold answer is STOWAWAY's own ranking (so they test whether an agent can use the routes, not whether the routes are right). **A placebo control** on 10 December gave the same tools a graph whose routes were shuffled: it scored 0/9 on the forecast questions and still 15/15 on the look-ups, while the real graph scored 24/24 again, so the forecast answers come from the learned routes ([placebo results](results/placebo-2026-12-10/AGENT-EVAL.md)). **In three models, three runs each** (11 December): Claude Haiku 5.5, Sonnet 5.5 and Opus 5.5 each scored 72/72 with the graph, 45/72 with flat tables and 45/72 with shuffled routes (the same nine forecast questions missed every time), and offering all 14 tools changed nothing ([three models](results/agent-eval-2026-12-11/README.md)). **Graded against what really arrived** (11 December, exploratory): with every species and place coded and only the records up to 2000, Claude found about 5.6 real 2001–2010 arrivals per 100 picks with the graph tools in all three models, against 2.4 to 3.9 with shuffled routes and none with no tools, but on Sonnet, the primary model, not clearly more than with flat tables (4.7; the 95% interval of the difference spans 0) ([arrivals test](results/arrivals-2026-12-11/ARRIVALS-EVAL.md)). [Results and caveats](results/AGENT-EVAL.md#caveats), with every answer and its cost.
- **The same Cypher everywhere.** Every query is one file in [`queries/`](queries). The pipeline runs it in Python, the site runs it in your browser tab (Relate WebAssembly), the MCP server runs it under Node, and you can paste it into the Relate CLI. [`parity.test.ts`](apps/web/src/engine/parity.test.ts) checks that the browser's graph returns exactly the rows `data/stowaway.rl` returns, and [`test_learn_parity.py`](pipeline/tests/test_learn_parity.py) that every sealed capsule learns the same routes as the full store.
- **Checked by invasion scientists.** Seven researchers in six countries checked the list for their own country and wrote back. Two are quoted and one is named, each with permission ([what they said](#what-invasion-scientists-said)); their checks led to three fixes on the live site.
- **Fixed upstream.** Building the sealed forecasts, we found and traced a hang in Relate itself and reported it with the cause and a diff ([relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227)); the Relate team merged the fix, with a regression test, as [relatedb/relate#1410](https://github.com/relatedb/relate/pull/1410) on 8 December ([the story](#a-bug-we-found-and-fixed-in-relate)). In all we reported seven issues, and the Relate team fixed every one on `main` (six are closed; #1449's fix, [#1511](https://github.com/relatedb/relate/pull/1511), is merged while the issue stays open): the four after #1227 each came with a reproduction run on GitHub Actions and the line in Relate's source it comes from, and two of the fixes credit Harsh Bhanushali as co-author ([all seven](#everything-we-reported-to-relate)).

## <img src="docs/media/heading-mark.svg" height="26" alt="">What it does

![The start page's story, scrolling from the first screen to the pinned Spain 2000 board: the clock counts the records the graph can see up to 2000, the Asian tiger mosquito comes out first, then the clock runs on to 2004 and it is marked Arrived 2004, with 2 of the 5 recorded by 2010](docs/media/gif/story.gif)

![Spain's insect list as of 2000: pressing Reveal 2001 to 2010 shows 4 of the 20 were first recorded in Spain within ten years, against 3 for each simple rule, and marks each species Arrived or Not recorded](docs/media/gif/reveal.gif)

![Spain's insect list as of 2000, revealed: 4 of the top 20 were first recorded within ten years, against 3 for each simple rule; the Asian tiger mosquito is marked Arrived 2004 and its panel says why it was on the list](docs/media/watch-reveal.png)

<sub>Spain's insect list as of 2000, revealed. The mosquito sits on five routes into Spain; it was first recorded there in 2004.</sub>

- **A ranked watch list for any of 267 places,** today or as of 1980, 1990, 2000 or 2010, for all species or for plants, insects or the rest. Every name carries its routes: which places it is already in, how strong each route into yours is, and since when.
- **It grades itself.** On a past list, **Reveal** marks what really arrived in the next ten years, next to both simple rules. Today's lists set aside species [GBIF](https://www.gbif.org) already holds records of in that country, and say how many. Today's top 20 for every place are [sealed with a hash](#sealed-forecasts), to be graded in the 2030s.
- **An agent that shows its work.** Ask in plain words. Ask STOWAWAY answers with 14 tools that are Relate queries, shows every lookup with its Cypher, and keeps each lookup in the graph. It answers with no key (a built-in planner) or with Claude, and the same tools run as an MCP server for your own agent.
- **For people with no science background.** The first time you open a page of the app, **Pip**, a beetle who crossed the world hidden in cargo, says what it shows and one thing to try, then waits, folded. Words that may be new carry an (i), everyday names come before scientific ones, and the track record is counted in plain numbers ("about 6 in every 100 species named"). Select any word and press **Ask Pip** to have it explained. It works on a phone, and every page passes axe at WCAG 2.2 AA in dark and light.

Nothing to install, no account, no key: the graph loads into your tab, and the records and everything you do stay there. The only things sent are which place's list you open (anonymous, at most once a day per place, and nothing at all if your browser sends Global Privacy Control or Do Not Track) and, if you ask Claude, your question, which goes to Anthropic. [More](#what-leaves-your-tab).

<details>
<summary><b>Every page on the site</b></summary>

| Page | What it does |
| --- | --- |
| [Start page](https://stowaway.byharsh.cv) | The question, and your country's answer on the first screen: its top species from the sealed forecast at once, then Relate's live answer. How it works, the track record, what visitors opened this week, and plain answers, for anyone |
| [Overview](https://stowaway.byharsh.cv/dashboard) | The app's home for your place (picked once, remembered): the answer in a sentence, how the method did there last time (in squares), the top 10 to watch with where each would come from and a **Why?** for each, a map of routes, a question for the agent, what to do if you see one |
| [Map of routes](https://stowaway.byharsh.cv/map) | Every route into your place on real country shapes, shaded in five named classes by how much each place contributes to your watch list (the list's score, split by the place each species is already in), with the ten largest drawn. A single route learned from few records can look strong by chance (for Germany, Belarus insects: 2 of 2), so such routes are marked "few records". Zoom, pan, pick a country or a row for its route in sentences ("2 of 48 plants found in New Caledonia…"). The stepping-stone places species pass through |
| [Watch list](https://stowaway.byharsh.cv/watch?place=80&year=2000&group=insects) | Any place, year and species group. Pick a species for why it is on the list: its routes in numbers, its journey so far, a what-if, and species that spread like it. Press **Reveal** to see what really arrived, next to both simple rules; switch to **Graph** for the Relate graph behind the list; download as CSV or copy a link (a link to today's list previews that place's own top three wherever it is shared) |
| [Today, checked against GBIF](https://stowaway.byharsh.cv/watch?place=67&year=2023&group=all) | Today's lists set aside species GBIF already holds records of in that country, and say how many |
| [Follow a species](https://stowaway.byharsh.cv/species) | Search by everyday or scientific name (the species people mean comes first) and see where one species is likely to turn up next (the weaker view; the page says so) |
| [Ask](https://stowaway.byharsh.cv/ask) | The agent: ask in plain words, see every lookup it made, let it act |
| [Agent's trail](https://stowaway.byharsh.cv/trail) | Every lookup the agent made in your browser and every answer, kept in the graph and read back with Cypher: each answer drawn with the lookups behind it and the places and species they touched, how often each tool ran, acted or was refused, and what was looked at most. Kept between visits; only you can clear it |
| [Shortlist](https://stowaway.byharsh.cv/shortlist) | The species you saved, by place: a CSV, or a one-page printed briefing with the date, the source and who to tell. Kept in your browser |
| [For judges](https://stowaway.byharsh.cv/judges) | The criteria one by one, the one-command check, the architecture, the test and every Relate feature in use |
| [Scorecard](https://stowaway.byharsh.cv/scorecard) | The registered test, every capsule, the stress tests, where it fails, and the sealed forecasts |
| [Engine room](https://stowaway.byharsh.cv/engine) | The live schema, the graph behind one list, every query (runnable), and a read-only Cypher console on the graph in your tab |
| [Docs](https://stowaway.byharsh.cv/docs/) | A user guide for newcomers, and the model, architecture, data, results and limits in full |

On a phone, the app's panels become sheets, the links move into a menu, and wide tables and drawings scroll in their own box.

</details>

<details>
<summary><b>More screenshots</b></summary>

<table>
  <tr>
    <td width="50%"><img src="docs/media/landing.png" alt="The start page: the question, a place picker, and the country's list on the first screen"></td>
    <td width="50%"><img src="docs/media/dashboard.png" alt="The overview for India: Pip's note, the answer in a sentence, last time's record as squares, three counts, the top ten with where each would come from, and a map of the routes in"></td>
  </tr>
  <tr>
    <td>The start page: the question, and your country's list on the first screen</td>
    <td>The overview: your place at a glance</td>
  </tr>
  <tr>
    <td><img src="docs/media/map.png" alt="The map of routes into India on real country shapes, shaded in five classes from very weak to very strong, with the route from New Caledonia opened in the side panel and explained in sentences, one per species group"></td>
    <td><img src="docs/media/species.png" alt="Follow a species: the Asian tiger mosquito as of 2000, the places it was recorded in and the routes it could take on a world map, with the routes into Puerto Rico, its most likely next place, listed beside it"></td>
  </tr>
  <tr>
    <td>The map of routes: pick a country to see its route</td>
    <td>Follow a species: where the Asian tiger mosquito could go next, as of 2000</td>
  </tr>
  <tr>
    <td><img src="docs/media/today-gbif.png" alt="Germany's list today: 13 species GBIF already holds records of are set aside, and the American grapevine leafhopper tops what is left, each row marked GBIF: none in Germany"></td>
    <td><img src="docs/media/story.png" alt="How a species reaches the list, step by step on the judges' page: 267 places keep records of foreign species, drawn as dots on a world map"></td>
  </tr>
  <tr>
    <td>Today's list, checked against GBIF</td>
    <td>How a species reaches the list, step by step</td>
  </tr>
  <tr>
    <td><img src="docs/media/scorecard.png" alt="The scorecard: hits per 100 picks for lists made with records up to 1990 and 2000, the route graph against both rules in squares, each rule's check, and the SHA-256 of PREREG.md"></td>
    <td><img src="docs/media/engine.png" alt="The engine room: the watch-list query in Cypher with a Run it button, after the graph behind Spain's list"></td>
  </tr>
  <tr>
    <td>The scorecard: the registered test, with the pre-registration's hash</td>
    <td>The engine room: schema, queries, console</td>
  </tr>
  <tr>
    <td><img src="docs/media/judges.png" alt="The judges' page: check the result in about a minute with one command, then cards for the LLM features, where to look first, agents and honesty"></td>
    <td><img src="docs/media/phone.png" width="240" alt="The overview for India on a phone: the app's menu button, Pip's note and the answer in a sentence"></td>
  </tr>
  <tr>
    <td>For judges: the one-command check, and where to look first</td>
    <td>On a phone</td>
  </tr>
</table>

</details>

## <img src="docs/media/heading-mark.svg" height="26" alt="">Relate in depth

The details behind [How it uses Relate](#how-it-uses-relate), each linked to the file that shows it.

### The graph model

```mermaid
graph LR
  T["(:Taxon)<br/>26,303 species"] -- "RECORDED_IN {year}<br/>79,621" --> A["(:Region)<br/>a place it is already in"]
  A -- "ROUTE {asOf, group, q, moved, eligible}<br/>160,200" --> B["(:Region)<br/>your place"]
  T -. "SEEN_IN {records}<br/>109,031, GBIF, full store only" .-> B
  B -- "IN" --> S["(:Subregion)<br/>12"]
  S -- "IN" --> C["(:Continent)<br/>7"]
```

<details>
<summary><b>Every node and relationship with its count, what the capsules leave out, and a correction to the GBIF check (9 December 2026)</b></summary>

| | |
| --- | --- |
| `(:Taxon)` 26,303 | species, with group, taxonomy, a common name where GBIF has one (4,986 of them), and a 24-number spread vector |
| `(:Region)` 267 | countries, islands and large regions, with a point location |
| `(:Subregion)` 12, `(:Continent)` 7 | the world regions the neighbour rule and the native flag use |
| `(:Capsule)` 5, `(:Meta)` 1, `(:Evidence)` 1 | which years exist, where the data came from, and when GBIF was asked |
| `-[:RECORDED_IN {year, confidence}]->` 79,621 | a species first recorded in a place |
| `-[:ROUTE {asOf, group, q, moved, eligible}]->` 160,200 | the 40 strongest routes into each place, per group (3) and capsule (5), learned in Relate: 40 × 3 × 267 × 5 |
| `-[:SEEN_IN {records}]->` 109,031 | GBIF already holds occurrence records of this species in this country (full store only) |
| `-[:IN]->` 279 | a place in its world region, and a region in its continent |

**Correction (9 December 2026).** The GBIF key stored for a species (`Taxon.gbif`, from FirstRecords) is sometimes a synonym's key, and GBIF holds almost no occurrence records under a synonym key. Example: *Quercus rubra* is stored as "Quercus borealis" (key 9231809): 0 records in Belgium under that key, 39,017 under the accepted key 2880539. So some species GBIF already holds plenty of records of were not set aside. As of 9 December 2026 the live lists are corrected: `stowaway gbif-accepted` resolves each of the 4,697 checked species' key to its accepted key (638 were synonyms) and re-asks GBIF for the country counts of those keys. 15,575 (species, country) pairs, 607 species, now count as already recorded at the same threshold of 10 records. The result is the committed [`results/gbif-accepted.json`](results/gbif-accepted.json); Today's lists, the agent's tools, the CSV and the export apply it on top of `SEEN_IN`. `data/stowaway.rl` and its hashes are unchanged. The sealed 2023 forecast is hashed and was not changed: it still lists these species as they were, so a later "hit" on one of them should be read with that in mind.

**A second check (suggested by Tim Adriaens).** Today's lists also set aside a species that is on the country's GRIIS checklist of introduced species (published on GBIF by ISSG), because a checklist can hold species GBIF has no record of. `stowaway griis` maps 232 of the 307 checklists to our places and writes [`results/griis.json`](results/griis.json): 48,888 (species, place) pairs among the species that can be on a Today list, 19,775 of them not already set aside by GBIF. The sealed forecast is unchanged. See [Data](https://stowaway.byharsh.cv/docs/data).

Sealed capsules hold `RECORDED_IN` up to their year and their own `ROUTE`s only: no `SEEN_IN`, no `Evidence`, no common names, because a present-day record or a famous name could hint at what happened next ([D11](docs/DECISIONS.md)). The full property list is in [the docs](https://stowaway.byharsh.cv/docs/relate).

</details>

### Routes are learned in Cypher, inside Relate

```
(species) -[RECORDED_IN, by year T]-> (place it's already in) -[ROUTE learned from the decade before T]-> (your place)
```

1. **Learn the routes.** For every pair of places and every species group, Relate counts how many species that were already in place A were first recorded in place B over the previous ten years, out of how many could have been. Small samples are pulled towards the average (a pseudo-count of 20), and each place keeps its 40 strongest incoming routes, per group. That strength is `q`.
2. **Score each species.** A species scores high when it already sits in places with strong routes into yours. Each route is a separate chance to make the jump:

   $$\text{score} = 1 - \prod_{\text{places } a \text{ it is in}} \left(1 - q_{a \to \text{you}}\right)^{w}$$

   where `w` is 1 if the species reached place `a` in the last 20 years and 0.3 if it has been there longer.
3. **Explain it.** Every name on the list carries its routes: which places it is already in, how strong each route is, and since when.

<details>
<summary><b>The four learning files, and a worked example: Spain's insects as of 2000</b></summary>

The learning is four Cypher files, run by [`learn_relate.py`](pipeline/stowaway/learn_relate.py) once per capsule (20.9 to 34.5 seconds each, [`BUILD.json`](data/BUILD.json)):

| File | What it does |
| --- | --- |
| [`01_all_species.cypher`](queries/learn/01_all_species.cypher) | Counts, over every species, what each place already held and how many species moved between each pair of places |
| [`02_base_rate.cypher`](queries/learn/02_base_rate.cypher) | The global base rate (all moves over all chances to move) that small samples are smoothed towards |
| [`03_one_group.cypher`](queries/learn/03_one_group.cypher) | Once per group (plants, insects, other): the same counts, smoothed towards the all-species route, and writes the 40 strongest `ROUTE` edges into every place |
| [`04_cleanup.cypher`](queries/learn/04_cleanup.cypher) | Removes the working counts |

Each sealed capsule learns from its own records. [`test_learn_parity.py`](pipeline/tests/test_learn_parity.py) checks that a capsule's routes equal the full store's for the same year, and that a numpy twin of the model learns the same routes. The twin exists only as a cross-check and for the stress tests; it agrees on 100% of every top 100.

**A worked example: Spain, insects, as of 2000.** This is what the graph knew at the end of 2000, and what happened next:

| Rank | Species | Score | Routes into Spain it already sat on | Recorded in Spain by 2023? |
| --- | --- | --- | --- | --- |
| 1 | *Aedes albopictus*, Asian tiger mosquito | 0.416 | 5: Fiji, Cuba, Argentina, Dominican Republic, Barbados | **Yes, 2004** |
| 2 | *Apis mellifera*, honey bee | 0.292 | 3: Panama, Argentina, Puerto Rico | No |
| 3 | *Cinara cupressi*, cypress aphid | 0.278 | 2: Malawi, Yemen | No |
| 4 | *Thrips palmi* | 0.212 | 2 | No |
| 5 | *Monomorium destructor*, destructive trailing ant | 0.156 | 1 | No |

The mosquito's five routes have strengths 0.119 (Barbados, there since 1993), 0.106 (Dominican Republic, 1993), 0.099 (Argentina, 1988), 0.095 (Cuba, 1995) and 0.091 (Fiji, 1988). All five arrivals are recent, so every weight is 1: 1 − (0.881 × 0.894 × 0.901 × 0.905 × 0.909) = 0.416. The top pick was first recorded in Spain four years later; the next four were not. That is what a good watch list looks like in this field: much better than the alternatives, and most picks still miss. Read the routes with care, too: the Barbados → Spain insect route rests on 1 species out of 2 that could have moved, and the site shows `moved` and `eligible` for every route.

![The Relate graph behind Spain's insect list as of 2000: the top species on the left, the places they were already recorded in, and the routes from those places into Spain, drawn as the pattern the watch-list query matches](docs/media/graph.png)

<sub>The Relate graph behind Spain's list, drawn as the query's own pattern: `(:Taxon)-[:RECORDED_IN]->(:Region)-[:ROUTE]->(:Region {Spain})`. [Open it live](https://stowaway.byharsh.cv/watch?place=80&year=2000&view=graph).</sub>

</details>

### The key queries

Every query is a file in [`queries/`](queries), used unchanged by the pipeline, the site, the agent, the MCP server and the tests. The site imports them at build time ([`graph.ts`](apps/web/src/engine/graph.ts)); nothing on the site queries the graph any other way.

<details>
<summary><b>Every query, what it answers and the Relate features it uses, and the watch-list query in full</b></summary>

| Query | What it answers | Relate features |
| --- | --- | --- |
| [`watchlist.cypher`](queries/watchlist.cypher) | The ranked watch list for a place, year and group, with the routes behind each species and the native flag | Three hops, every one filtered by year; `NOT EXISTS { … }`; parameters |
| [`reveal.cypher`](queries/reveal.cypher) | Which of a list's species were first recorded there in the next ten years | Parameters, list input |
| [`size_rule.cypher`](queries/size_rule.cypher), [`neighbour_rule.cypher`](queries/neighbour_rule.cypher) | The two simple rules the graph is tested against | Aggregation, the `IN` hierarchy |
| [`where_next.cypher`](queries/where_next.cypher) | The watch list turned around: for one species, the places it is most likely to reach | The same routes, pivoted |
| [`routes_into.cypher`](queries/routes_into.cypher) | The strongest routes into a place, with `moved` and `eligible` counts | Relationship properties |
| [`list_sources.cypher`](queries/list_sources.cypher) | The map page: your list's score split by source place (each place's contribution, and how many listed species it holds) | The same routes, summed per source |
| [`hubs.cypher`](queries/hubs.cypher) | The stepping-stone places on the map page | Aggregation over the route graph |
| [`route_chains.cypher`](queries/route_chains.cypher) | How the routes connect a species to a place: chains of up to three `ROUTE` hops from where it is recorded, ranked by the product of the hops' strengths. Agent tool `how_it_could_get_here` | Variable-length path `[:ROUTE*1..2]` with the capsule and group filtered inside the pattern, list comprehensions, `reduce`, `OPTIONAL MATCH`, `UNWIND` |
| [`search_species.cypher`](queries/search_species.cypher), [`search_place.cypher`](queries/search_place.cypher) | Find a species or place by any part of its scientific or common name ("tiger AND mosquito") | Full-text indexes |
| [`spreads_like.cypher`](queries/spreads_like.cypher) | Species whose spread across 12 world regions looks most alike, and where they went | Vector index and `SEARCH` |
| [`near_border.cypher`](queries/near_border.cypher) | Species already within 800 km of a place | Point index and `point.distance` |
| [`whatif.cypher`](queries/whatif.cypher) | The list if a species turned up somewhere new: writes the sighting, re-scores and deletes it | A write, a re-score and a delete in one statement, so one transaction |
| [`seen_in.cypher`](queries/seen_in.cypher) | GBIF records of these species in the place's country (today's lists only) | Relationship properties |

The rest ([`species_card`](queries/species_card.cypher), [`species_path`](queries/species_path.cypher), [`arrivals_of`](queries/arrivals_of.cypher), [`fine_groups`](queries/fine_groups.cypher), [`capsule_info`](queries/capsule_info.cypher)) fill in the species pages and the app's labels. All are listed with their parameters in [the docs](https://stowaway.byharsh.cv/docs/queries).

**The watch-list query, in full**

```cypher
MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: $asOf}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
WHERE r.year <= $asOf AND rt.group = t.group AND ($group IS NULL OR t.group = $group)
  AND ($fine IS NULL OR t.taxaGroup = $fine)
  AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
WITH b, t,
     sum(log(1 - rt.q) * CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END) AS lq,
     collect({place: a.name, placeId: a.id, q: rt.q, since: r.year}) AS via
MATCH (t)-[s:RECORDED_IN]->(p:Region)
WHERE s.year <= $asOf
WITH b, t, lq, via, count(p) AS spread, min(s.year) AS firstSeen,
     sum(CASE WHEN p.subregion = b.subregion THEN 1 ELSE 0 END) AS inSubregion
WITH t, via, spread, firstSeen,
     (spread >= 5 AND firstSeen <= $asOf - 50 AND inSubregion = 0) AS possiblyNative,
     1 - exp(lq) + 0.000001 * spread AS score
RETURN t.id AS id, t.name AS name, t.common AS common, t.gbif AS gbifKey, t.group AS group, t.taxaGroup AS fine,
       score, spread, firstSeen, possiblyNative, via
ORDER BY possiblyNative ASC, score DESC, id ASC
LIMIT $limit
```

The sum of logs is the product in the score formula; `via` is the list of routes the site shows beside each name. The tiny last term breaks ties by how widespread the species is.

</details>

### Relate in your browser tab

The live site has no database server. [`worker.ts`](apps/web/src/engine/worker.ts) starts `@relate/relate-wasm` 1.5.0 in a dedicated web worker and every page asks it.

<details>
<summary><b>How the tab builds, keeps and checks the graph, and how fast</b></summary>

- **First visit:** the worker reads the export ([`apps/web/public/graph/`](apps/web/public/graph)) and replays it into Relate with batched `UNWIND … CREATE` statements, then builds the full-text, vector and point indexes. Relate and the first records download in parallel, and the progress counts their real bytes.
- **Every visit after:** the graph opens from browser storage (OPFS) in a few seconds. It is reused only if its `Meta` node carries this export's SHA-256; anything else, including a store left half-built by a visit that closed mid-build, is reset and rebuilt (a browser test leaves at that moment).
- **Only what is needed:** a capsule's routes load the first time its year is opened; GBIF evidence loads one country at a time.
- **An answer at once:** the start page and the overview show the sealed forecast for your place immediately, then replace it with Relate's live answer and say whether the two agree ([D34](docs/DECISIONS.md)).
- **Proof that it matches:** [`parity.test.ts`](apps/web/src/engine/parity.test.ts) rebuilds the browser graph under Node and checks the rows of each recorded query case against what `data/stowaway.rl` returns for the same `.cypher` file ([`make_fixtures.py`](pipeline/tests/make_fixtures.py) records them). It also checks that a what-if leaves no sighting behind, that the console refuses writes, that the Graph tab draws exactly the nodes and relationships `relate-db`'s `Cursor.graph()` collects from the store for the same query, and that `SHOW INDEXES`, `SHOW CONSTRAINTS` and `db.schema.visualization()` report the store's schema.
- **Measured** in headless Chrome on a laptop-class machine: graph ready on a first visit in about 9 seconds, a watch-list query in 0.4 to 1.4 seconds.

The [engine room](https://stowaway.byharsh.cv/engine) shows the live schema, every query (runnable) and a read-only Cypher console on this graph; `isReadOnly` in [`graph.ts`](apps/web/src/engine/graph.ts) keeps it read-only. Any answer made of nodes, relationships or paths gets a **Graph** tab beside the table, drawn as Neo4j Browser draws one: a force layout you can drag, zoom and click, coloured by label with a legend, an inspector for every property, and keyboard and screen-reader access ([`ui/graph/`](apps/web/src/ui/graph)). Ready-made graph queries ([`queries/graph/`](queries/graph)) draw the schema as Relate reports it, the routes into Spain, how the Asian tiger mosquito could reach Spain, and where the agent's last answer came from.

</details>

### An agent whose 14 tools are Relate queries

The hackathon's theme is agents that understand how data connects. STOWAWAY's agent answers from the routes between places, and every number it gives can be traced to a query and checked against what really happened. Its 14 tools are defined once, in [`registry.ts`](apps/web/src/agent/registry.ts) (reads in [`tools.ts`](apps/web/src/agent/tools.ts), actions in [`actions.ts`](apps/web/src/agent/actions.ts)), and used by the built-in planner, by Claude on the site and by the MCP server, so the three can't drift apart ([D29](docs/DECISIONS.md)).

![Ask STOWAWAY with the built-in planner, no key: asked why the Asian tiger mosquito is on Spain's list in 2000, it runs four lookups one after another (find_species, run_cypher, watch_list, route_evidence) and then answers that it is number 1 of the insects, recorded in 23 places, 5 of them with a route into Spain](docs/media/gif/agent.gif)

<details>
<summary><b>The 14 tools, the two answerers, the MCP server, the agent-ready site and how it is tested</b></summary>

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

**Two answerers, the same tools.** The **built-in planner** ([`planner.ts`](apps/web/src/agent/planner.ts)) reads the question for a place, a species, a year and a group, calls the tools in a fixed order and writes the answer from their rows: no model, no key. **Claude** ([`claude.ts`](apps/web/src/agent/claude.ts)) gets the tools as tool definitions and chooses them itself, for up to 12 rounds. Neither the planner nor the system prompt states a number the graph didn't return. Providers, models and where your key goes are in [Run it yourself](#the-agent-provider-models-and-your-own-key).

**The same tools over MCP.** [`apps/web/src/mcp/`](apps/web/src/mcp) serves the 14 tools, two prompts (`watch_briefing`, `check_past_list`) and two resources (`stowaway://guide`, `stowaway://about`) over stdio. It builds the same graph with Relate's WebAssembly build under Node, so its answers are the site's. It runs locally because building the graph takes about 430 MB in Node, more than a Cloudflare Worker's 128 MB ([D33](docs/DECISIONS.md)). Relate's own MCP server is used twice more in [`agent/`](agent): read-only on the 2000 capsule, and writable on a shared forecast ledger, for a blind forecasting test.

**Agent-ready site.** [`/llms.txt`](https://stowaway.byharsh.cv/llms.txt) lists the views, their URL parameters (stable: `place`, `year`, `group`, `reveal`, `taxon`, `q`), the MCP setup and the data files; [`/llms-full.txt`](https://stowaway.byharsh.cv/llms-full.txt) has every docs page. [`AGENTS.md`](AGENTS.md) briefs coding agents working on this repository.

**Tested three ways:** the tools, planner and trail on the real graph ([`agent.test.ts`](apps/web/src/agent/agent.test.ts), [`trail.test.ts`](apps/web/src/agent/trail.test.ts)), Claude's tool loop in a real browser against a stubbed API ([`ask.spec.ts`](apps/web/e2e/ask.spec.ts)), and the MCP server through a real MCP client ([`mcp.test.ts`](apps/web/src/mcp/mcp.test.ts)). The site's Claude route is tested against a stubbed Anthropic API ([`site-claude.test.ts`](apps/web/src/agent/site-claude.test.ts)), and [`spec.test.ts`](apps/web/src/agent/spec.test.ts) keeps the prompt and tools it sends identical to the agent's source.

**Screenshots: Ask STOWAWAY and Ask Pip**

![Ask STOWAWAY: why the Asian tiger mosquito is on Spain's insect list in 2000. Above the answer, the trace of the four lookups it made (find_species, run_cypher, watch_list, route_evidence), each a Relate call that opens onto its Cypher; then the answer with the route counts behind it, and the question box with who answers](docs/media/ask.png)

Ask STOWAWAY. Above the answer, **What it looked up in the records** ("Looked it up in 4 steps, 2.9 s") opens onto every lookup in order: the tool, a plain title, what it was asked, the Cypher, its parameters, rows and milliseconds. Each answer has **Copy**, **Ask again** and **Answer looks wrong? Tell us**; you can also ask by voice.

![Ask Pip open beside the map of routes: Pip answers "What is a route?" from the word list at once, with no model, and suggests other questions the map leans on](docs/media/ask-pip.png)

Ask Pip, on every app page. A word STOWAWAY uses is explained at once from its word list ([`words.ts`](apps/web/src/lib/words.ts), the same list as [the glossary](https://stowaway.byharsh.cv/docs/words)), with no model. Anything else goes to Claude, which can look things up with the same tools; every lookup is shown and kept in the trail.

</details>

### ToolCall provenance: every lookup kept in the graph

Each tool call, from either answerer, is written into the Relate graph in your tab as it happens, next to the records, following Relate's [tool-call provenance recipe](https://relatedb.ai/cookbook/tool-call-provenance/) ([D49](docs/DECISIONS.md)):

```mermaid
graph LR
  S["(:Session)"] -- "HAS_CALL {ts}" --> C["(:ToolCall)<br/>name, ask, status, rows"]
  C -- "TOUCHED" --> R["(:Region)"]
  C -- "TOUCHED" --> X["(:Taxon)"]
  S -- "ANSWERED {ts}" --> A["(:Answer)<br/>turn, ask, text"]
  A -- "BASED_ON" --> C
```

<details>
<summary><b>The rules the trail keeps, and where it is read back</b></summary>

| Rule | How |
| --- | --- |
| A call is stored once, with its time | `(session, seq)` is a `NODE KEY`; `HAS_CALL.ts` must exist and be an `INTEGER` (relationship-property constraints, [`schema.cypher`](queries/trail/schema.cypher)) |
| A call and its edges are kept together or not at all | One statement per call ([`record_call.cypher`](queries/trail/record_call.cypher)) |
| A refused call is kept, and touches nothing | `status` is `read`, `committed` (an action ran) or `rolled_back` (refused), with the reason and no `TOUCHED` edges |
| The agent can read it but not change it | Written only by the fixed statements in [`queries/trail/`](queries/trail); `run_cypher` stays read-only, so Claude can answer "what did you look up earlier?" but can't edit a call |
| It stays between visits, and only you clear it | It lives in browser storage with the graph; the record counts leave it out |

Under each answer, **Kept in the graph** draws that answer's trail as [`answer_graph.cypher`](queries/trail/answer_graph.cypher) reads it back. [The agent's trail](https://stowaway.byharsh.cv/trail) lists every answer, then answers the recipe's audit question per tool ([`by_tool.cypher`](queries/trail/by_tool.cypher)) and the places and species looked at most ([`most_touched.cypher`](queries/trail/most_touched.cypher)). The MCP server keeps a trail in its own graph too, one session per run.

**Screenshot: an answer's trail, read back from the graph**

![An answer's trail, read back from the graph under the answer on the Ask page: the answer on the left, the four numbered lookups it was based on, and the places and species they touched. Pointing at lookup 3, Rank the watch list, lights the places and species it touched, from Spain to the Asian tiger mosquito](docs/media/trail.png)

</details>

### Sealed capsules

A capsule is the graph cut at the end of one year: records up to that year, the routes learned from the decade before, and nothing after. It is how STOWAWAY stops the model, an agent or a judge from peeking at the answer.

<details>
<summary><b>The four capsules, how the back-test uses them, and how to hand one to an agent</b></summary>

| File | Records up to | Routes learned from | Graded against | Role |
| --- | --- | --- | --- | --- |
| [`1980.rl`](data/capsules) | 1980 | 1971 to 1980 | 1981 to 1990 | tuning |
| [`1990.rl`](data/capsules) | 1990 | 1981 to 1990 | 1991 to 2000 | **test** |
| [`2000.rl`](data/capsules) | 2000 | 1991 to 2000 | 2001 to 2010 | **test** |
| [`2010.rl`](data/capsules) | 2010 | 2001 to 2010 | 2011 to 2020 | partial |

The back-test opens each capsule read-only, makes its lists, and only then opens the full store to see what arrived ([`evaluate.py`](pipeline/stowaway/evaluate.py)). For an agent that must not see the future, Relate's own MCP server serves a capsule read-only:

<!-- runnable stays-up timeout=30 -->
```sh
relate -d data/capsules/2000.rl --read-only "MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS latest"   # 2000
relate serve --mcp stdio --database data/capsules/2000.rl --read-only
```

</details>

### Every Relate feature in use

| Feature | Where |
| --- | --- |
| Single-file bundles, `relate clone` to compact them, read-only opens | [`pipeline/stowaway/store.py`](pipeline/stowaway/store.py), [`verify.py`](pipeline/stowaway/verify.py) |
| Route learning in Cypher: counts, smoothing and top-40 pruning | [`queries/learn/`](queries/learn): each sealed capsule learns from its own records |
| Multi-hop, year-filtered Cypher with `NOT EXISTS` subqueries and parameters | [`watchlist.cypher`](queries/watchlist.cypher), [`where_next.cypher`](queries/where_next.cypher): shared by site, CLI, tests and agents |
| Aggregation over the route graph | [`hubs.cypher`](queries/hubs.cypher): the stepping-stone places on the map page |
| Variable-length paths over the route graph | [`route_chains.cypher`](queries/route_chains.cypher): chains of up to three routes from where a species is recorded to a place, with each hop's strength (a description of how the routes connect, not a forecast) |
| Graph results: queries that answer with nodes, relationships and paths, and `elementId()` to fetch what an answer left out | [`queries/graph/`](queries/graph), drawn by the engine room's Graph tab ([`ui/graph/`](apps/web/src/ui/graph)). The browser collects the graph from Relate's answer the way `relate-db`'s `Cursor.graph()` does; [`parity.test.ts`](apps/web/src/engine/parity.test.ts) checks it draws exactly what `Cursor.graph()` collects from `data/stowaway.rl`, and [`model.test.ts`](apps/web/src/ui/graph/model.test.ts) that it finds what Relate's own formatter (`renderResult`) finds |
| Schema introspection: `CALL db.schema.visualization()`, `SHOW INDEXES`, `SHOW CONSTRAINTS` | [`graph/schema.cypher`](queries/graph/schema.cypher), [`indexes.cypher`](queries/indexes.cypher), [`constraints.cypher`](queries/constraints.cypher): the engine room draws Relate's own account of the graph in your tab. [`test_graph_queries.py`](pipeline/tests/test_graph_queries.py) checks every store and capsule keeps the indexes the queries use; the parity test checks your tab's graph keeps the store's, less what the export leaves out on purpose (the 7 continents, and family and order in species search) |
| Uniqueness constraints and range indexes | store build: `Region.id`, `Taxon.id`, `RECORDED_IN.year`, `ROUTE.asOf` ([`store.py`](pipeline/stowaway/store.py)) |
| Sealed capsules: the graph cut at a year | [`data/capsules/`](data/capsules) |
| Full-text indexes over scientific and common names | [`search_species.cypher`](queries/search_species.cypher), [`search_place.cypher`](queries/search_place.cypher) |
| Vector index and `SEARCH` | [`spreads_like.cypher`](queries/spreads_like.cypher) |
| Point index and `point.distance` | [`near_border.cypher`](queries/near_border.cypher) |
| A write, re-score and delete inside one statement (one transaction) | [`whatif.cypher`](queries/whatif.cypher) |
| WebAssembly in a dedicated worker, kept in browser storage (OPFS) | [`apps/web/src/engine/`](apps/web/src/engine) |
| An agent whose 14 tools are Relate queries, including a write-and-undo what-if | [`apps/web/src/agent/`](apps/web/src/agent) |
| Tool-call provenance (the cookbook's recipe): `ToolCall` nodes with `TOUCHED` edges, answers `BASED_ON` their calls, a `NODE KEY` and typed relationship-property constraints | [`queries/trail/`](queries/trail), [`/trail`](https://stowaway.byharsh.cv/trail) |
| MCP: STOWAWAY's own server, and Relate's: read-only on a capsule, writable on a shared forecast ledger | [`apps/web/src/mcp/`](apps/web/src/mcp), [`agent/`](agent) |
| Agent skill (`relate skill install`), HTTP and Bolt servers | [docs: CLI recipes](https://stowaway.byharsh.cv/docs/cli) |

### A bug we found and fixed in Relate

Building the sealed forecasts in parallel, every worker process hung forever at 0% CPU, with no error. We traced it to Relate's load pool: after a process has loaded a store on several threads, a child made with `fork()` inherits the channels to those threads but not the threads, so the child's own `connect` waits for workers that don't exist. It affects Python's `multiprocessing` and `ProcessPoolExecutor` on Linux.

We reported it with the cause and a diff as [relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227), and the Relate team merged the fix as [relatedb/relate#1410](https://github.com/relatedb/relate/pull/1410) on 8 December 2026.

<details>
<summary><b>Found, fixed, reported, merged upstream, and the workaround</b></summary>

| | |
| --- | --- |
| **Found** | Reduced to a 15-line script; `gdb` on the stuck child pointed into `relate_core::load_pool` |
| **Fixed** | The pool remembers which process spawned its workers and starts fresh ones after a fork, with a regression test that fails without the fix |
| **Reported** | [relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227), with the cause, a workaround and the diff |
| **Merged upstream** | [relatedb/relate#1410](https://github.com/relatedb/relate/pull/1410), merged by the Relate team on 8 December 2026: the pool records which process spawned its workers and starts fresh ones after a fork, with the regression test `load_pool_runs_in_a_forked_child`. Our issue #1227 is closed as completed. Our branch [`fix/load-pool-after-fork`](https://github.com/harshbhx/relate/tree/fix/load-pool-after-fork) and the [fork's README](https://github.com/harshbhx/relate#relate-with-a-fix-for-hangs-after-fork) tell the whole story |
| **Workaround** | Set `RELATE_LOAD_THREADS=1` in the child before it connects, or use the `spawn` start method. STOWAWAY builds with `spawn`. Notes and the diff in [`docs/upstream/`](docs/upstream) |

</details>

### Everything we reported to Relate

Each report has a script that reproduces it on GitHub Actions, the line in Relate's source it comes from, and a search for duplicates first.

| Issue | What we found | Where it stands |
| --- | --- | --- |
| [#1227](https://github.com/relatedb/relate/issues/1227) | A process forked after a store has loaded hangs forever in its first `connect` | Fixed: the Relate team merged [#1410](https://github.com/relatedb/relate/pull/1410) on 8 December |
| [#1449](https://github.com/relatedb/relate/issues/1449) | `EXPLAIN` and `PROFILE` show a POINT index seek as a `NodeByLabelScan`, with notices that don't apply | Fixed on Relate's `main` by [#1511](https://github.com/relatedb/relate/pull/1511) on 9 December, not yet in a release; we re-ran the reproduction on `main` to confirm it, which turned up #1580 |
| [#1567](https://github.com/relatedb/relate/issues/1567) | Relate 1.6 converts a 1.5.0 store on a writable open that commits nothing, so 1.5.0 can no longer read it | Fixed on `main`: the Relate team merged [#1592](https://github.com/relatedb/relate/pull/1592) on 9 December, so a store from an older version now converts at its first published write, not when it is opened. The fix credits Harsh Bhanushali as co-author. STOWAWAY still opens its stores read-only, and `stowaway verify` explains a converted store |
| [#1580](https://github.com/relatedb/relate/issues/1580) | Since 1.6.0, `PROFILE` of a `count()` over an index seek reports the seek's rows as 1, with an estimation-miss notice that doesn't apply | Fixed on `main`: the Relate team merged [#1601](https://github.com/relatedb/relate/pull/1601) on 9 December, with a follow-up in [#1609](https://github.com/relatedb/relate/pull/1609). The fix credits Harsh Bhanushali as co-author |
| [#1581](https://github.com/relatedb/relate/issues/1581) | The CLI's `--param` turns an integer below the 64-bit minimum into a FLOAT, while one above the maximum is refused | Fixed on `main`: the Relate team merged [#1590](https://github.com/relatedb/relate/pull/1590) on 10 December, so an integer parameter outside the 64-bit range is now an error on every surface that reads JSON parameters |

Earlier in the hackathon, on 15 November (four days into the contest), while learning Relate, we also reported [#437](https://github.com/relatedb/relate/issues/437), a guide that used a search score without declaring it (fixed in [#510](https://github.com/relatedb/relate/pull/510)), and [#438](https://github.com/relatedb/relate/issues/438), `SHORTEST k` with `->+` never returning (fixed in [#401](https://github.com/relatedb/relate/pull/401) and [#439](https://github.com/relatedb/relate/pull/439)). That makes seven reports, and the Relate team has fixed all seven; two of the fixes ([#1592](https://github.com/relatedb/relate/pull/1592) and [#1601](https://github.com/relatedb/relate/pull/1601)) credit Harsh Bhanushali as co-author.

### Relate versions

STOWAWAY is built and pinned on Relate 1.5.0 (`relate-db` 1.5.0 in the pipeline, `@relate/relate-wasm` 1.5.0 in the browser). To check the committed result does not depend on that one release, the CI job [The same answers on other Relate versions](.github/workflows/ci.yml) installs the pipeline, swaps in `relate-db` 1.4.0 or 1.6.0, and runs `stowaway verify` plus the 50 tests that read the committed stores and capsules. Run by hand on both versions (Windows, Python 3.13), all 16 checks held, with the same 8.17 and 5.53 hits per 100 as published, and all 50 tests passed. This covers the Python package and the stores in `data/`; the browser build stays on `@relate/relate-wasm` 1.5.0 and was not tested on other versions.

### What Relate doesn't do here

pandas cleans the raw CSV before loading, and GBIF's counts arrive as a CSV. Everything after that, learning the routes and ranking the species, is Cypher running in Relate. A numpy twin exists only as a cross-check and for the stress tests; it learns the same routes and agrees on 100% of every top 100.

**Shortest paths over one capsule's routes.** The route graph holds five capsules and three species groups, so a shortest path has to keep to one capsule's routes of one group. In Relate 1.5.0, `shortestPath()` refuses a property map on its relationship ("properties are not supported in the shortestPath() function"). With the filter in `WHERE all(r IN rs WHERE …)` it answers at once when the shortest path over all routes already passes the filter, and not when it doesn't: Crete is one route from Spain over all routes but four insect routes of 2000 away, and that search had not answered in three minutes, on a graph holding only the routes. `ANY SHORTEST` with the filter inside a quantified relationship answers once it is bounded (`{1,2}` from one place in 0.4 s), which is what a bounded chain already does. Relate 1.6.0's changelog lists shortest paths that honour relationship predicates inside the search. So [`route_chains.cypher`](queries/route_chains.cypher) and [`graph/chains.cypher`](queries/graph/chains.cypher) walk bounded chains, with the capsule and group in the variable-length pattern's property map; the chains into Spain answer in about 0.3 s in the browser.

## <img src="docs/media/heading-mark.svg" height="26" alt="">Architecture

One Relate graph, used in four places: the Python pipeline that builds and grades it, the website that rebuilds it in your tab, the agent that answers on it, and an MCP server that lends the agent's tools to other clients. The site is static files on Cloudflare plus two server routes in one Worker, `/api/claude` and `/api/pulse`, which keep their data in one KV namespace, `PULSE`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/architecture-dark.png">
  <img src="docs/media/architecture-light.png" alt="STOWAWAY drawn as a Relate graph: FirstRecords builds data/stowaway.rl, which learns 160,200 ROUTE edges, is sealed into capsules, graded by the registered back-test and sealed as the forecast; the store loads into Relate WASM in your browser tab, where the pages and the 14-tool agent query it; the agent calls the site Worker on Cloudflare, which calls the Anthropic API; the remote MCP server runs in a Cloudflare Container at stowaway.byharsh.cv/mcp, called by any MCP client; a daily GitHub Action asks GBIF and writes to KV" width="100%">
</picture>

<details>
<summary><b>The same, as a Mermaid diagram</b></summary>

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

</details>

<details>
<summary><b>Every part, and the two server routes: what each sends, keeps and refuses</b></summary>

| Part | Language | Where | What it does |
| --- | --- | --- | --- |
| Pipeline | Python 3.10+, `relate-db` 1.5.0 | [`pipeline/`](pipeline) | Downloads and cleans the data, builds the stores, learns routes in Cypher, runs the back-test and the stress tests, seals the forecast, exports for the browser, and `stowaway verify` |
| Queries | Cypher | [`queries/`](queries) | Every query, used unchanged by the pipeline, the site, the agent, the MCP server and the tests |
| Stores | Relate single-file | [`data/`](data) | `stowaway.rl` and the sealed capsules, with SHA-256 in `BUILD.json` |
| Website | TypeScript, React, Vite, Astryx | [`apps/web/`](apps/web) | Rebuilds the graph in a worker with `@relate/relate-wasm`, and every page asks it |
| Agent | TypeScript | [`apps/web/src/agent/`](apps/web/src/agent) | One table of 14 tools; a built-in planner, or Claude on the site's key or the visitor's own |
| Worker | TypeScript, Cloudflare Workers, KV | [`apps/web/worker/`](apps/web/worker), [`wrangler.jsonc`](wrangler.jsonc) | `/api/claude`: Claude on the site's key, with its own prompt and tools from `agent-spec.json` and a 7-day answer cache. `/api/pulse`: anonymous weekly counts. Both keep their data in one KV namespace, `PULSE`. Every other path is a static file |
| MCP server | TypeScript, MCP SDK | [`apps/web/src/mcp/`](apps/web/src/mcp) | The same tools over stdio for Claude Code, Claude Desktop and Cursor |
| Docs | Next.js, Fumadocs | [`apps/docs/`](apps/docs) | The docs site, merged under `/docs` |

**`/api/claude`** ([`claude.ts`](apps/web/worker/claude.ts)) lets visitors ask Claude with nothing to set up. It adds the site's own system prompt and 14 tool definitions, never the caller's ([`agent-spec.json`](apps/web/worker/agent-spec.json), generated from the agent's source), so the key can't be borrowed for other work. Same-origin requests only, two models (Sonnet 5.5 and Haiku 5.5), at most 60 messages and 400 KB per request, `max_tokens` fixed at 2048, and rate limits of 20 requests a minute per visitor and 240 for the whole site. The key is a Worker secret: not in the repo, in GitHub secrets or in the browser bundle ([`SECURITY.md`](SECURITY.md), [D51](docs/DECISIONS.md)).

**The answer cache.** On the site's key, /api/claude keeps each successful reply from Anthropic in Cloudflare KV for 7 days, under the SHA-256 of the exact request (the model, the messages and the site's prompt and tools). The same question with the same lookups, such as a suggested question, is then answered at once from the cache, without spending the key or the rate limit. Nothing is logged, and with your own key nothing goes through the site or its cache.

**The pulse.** A second Worker route, /api/pulse, keeps a few anonymous counts for the current week in Cloudflare KV: how many lists were opened, the five places whose lists were opened most, and how many questions Claude answered on the site's key, and how many of those came from the cache. Only place ids and counts are stored: no IP, user agent, question or id. Counts are batched and written to one key a week, so a few can be lost when two writes meet: they are a floor, not an exact tally. The start page shows them; the browser's side is [`pulse.ts`](apps/web/src/lib/pulse.ts), the Worker's is in [`apps/web/worker/`](apps/web/worker).

</details>

### What leaves your tab

Nothing to install, no account, no key: the graph loads into your tab, and the records and everything you do stay there. The only things sent are which place's list you open (anonymous, at most once a day per place, and nothing at all if your browser sends Global Privacy Control or Do Not Track) and, if you ask Claude, your question, which goes to Anthropic. The fonts are served from the site and there is no analytics script.

| When | What is sent | Where |
| --- | --- | --- |
| You open a list | That place's id, at most once a day per place from this browser. Nothing under Global Privacy Control or Do Not Track | `/api/pulse`, into anonymous weekly counts in Cloudflare KV |
| You ask Claude on the site's key (Ask, or Ask Pip) | Your question, and the compact results of the tools Claude calls in your tab | Through `/api/claude` to Anthropic; the reply is cached in KV for 7 days, as above |
| You read an early-signals feed | Nothing beyond the request itself, like any web page; no cookie, no sign-up, nothing stored. The feed is public data | `/feeds/<place id>.xml`, built from the daily early-signals value in KV (read only), cached at the edge for an hour |
| You ask Claude with your own key | The same | Straight from your browser to `api.anthropic.com`, never through the site or its cache |

### Use it in your own tools

Two things a biosecurity team can take away today, with no account and nothing collected about you.

**A feed of early signals, per country.** Every place has an Atom feed of the early signals above (a sealed-forecast species with a GBIF record dated 2024 or later in that country), newest first: `https://stowaway.byharsh.cv/feeds/<place id>.xml`, and `https://stowaway.byharsh.cv/feeds/all.xml` for every place. For example, the United Arab Emirates is [`/feeds/10.xml`](https://stowaway.byharsh.cv/feeds/10.xml). Each entry gives the species (scientific and common name), the country, the date of the GBIF record with a link to GBIF's occurrence search, the species' rank on the sealed list, and a link back to its page on the site; each says that an early signal is not a confirmation. The Worker builds the feed from the value the daily job already keeps in KV and the edge keeps it for an hour. It writes nothing, sets no cookie and needs no key. On the watch list and the overview, **Follow this list** copies the address for your feed reader, and each place's page advertises its feed in the page head.

**A checklist in Darwin Core terms.** On a watch list or the overview, **Checklist (Darwin Core)** downloads the list as a CSV a national alien-species checklist (GRIIS and similar) can be opened next to: `taxonID`, `scientificName`, `vernacularName`, `taxonConceptID` (the species' GBIF page, where there is a key), `locality`, `countryCode`, then `occurrenceStatus`, `stowawayRank`, `stowawayScore`, `listYear`, `listGroup`, `possiblyNative`, `basis` and `references`. These are forecasts, not records, so `occurrenceStatus` is `absent` on every row, `basis` reads "forecast: not yet recorded here", and `establishmentMeans` is deliberately not written. The graph's species carry no kingdom, class, order or family, so those columns are left out rather than filled in.

```csv
taxonID,scientificName,vernacularName,taxonConceptID,locality,countryCode,occurrenceStatus,stowawayRank,stowawayScore,listYear,listGroup,possiblyNative,basis,references
stowaway:6178,Aedes albopictus,Asian tiger mosquito,https://www.gbif.org/species/1651430,United Arab Emirates,AE,absent,1,0.1235,2023,Insects,false,forecast: not yet recorded here,https://stowaway.byharsh.cv/watch?place=10&year=2023&group=insects
```

## <img src="docs/media/heading-mark.svg" height="26" alt="">Results

### The registered test

Hits per 100 picks in each place's top 100, averaged over the 30 places with the most records up to that year. A hit is a species on the list that was first recorded in that place in the following ten years. The "in Relate" column is [`watchlist.cypher`](queries/watchlist.cypher) running on each sealed capsule file.

| As of | Role | Arrivals | Graph, in Relate | Size rule | Neighbour rule | Chance |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1980 | tuning | 1,785 | 6.50 | 2.73 | 3.83 | 0.36 |
| 1990 | **test** | 2,413 | **8.17** | 3.47 | 3.93 | 0.44 |
| 2000 | **test** | 2,118 | **5.53** | 2.07 | 2.83 | 0.34 |
| 2010 | partial | 666 | 2.58 | 0.73 | 1.00 | 0.12 |

| Test year | Graph ÷ size rule (needed 1.5) | Graph ÷ neighbour rule (needed 1.25) |
| --- | --- | --- |
| 1990 | 2.36 ✓ | 2.08 ✓ |
| 2000 | 2.68 ✓ | 1.95 ✓ |

The pass rule was fixed in advance: at least 1.5 times the size rule and 1.25 times the neighbour rule, in both years. The rule, the places, the years and the baselines are in [`docs/PREREG.md`](docs/PREREG.md), committed before the test ran, SHA-256 `51413d7602249e6d3aa418c7303dd6fcfb7b3fa35a52a8e370cd4d238509311c`. Both years pass with room to spare. [Full results](results/RESULTS.md).

### Stress tests

These were defined after the test, so they are exploratory ([`results/ROBUSTNESS.md`](results/ROBUSTNESS.md)). They can't make the result stronger than the registered claim; they show whether it is fragile.

In short: all 75 of 75 other settings pass, with worst margins of 1.79 and 1.45 against bars of 1.5 and 1.25; routes pointed from random places score 3.96 and 2.67, the level of the simple rules; and in the two African places the graph loses to a simple rule.

<details>
<summary><b>Eight questions we asked of the result, and more: AUC, what each part adds, the reverse question</b></summary>

| Question | Answer |
| --- | --- |
| Does the pass depend on the settings carried over from a prototype? | No: 75 of 75 other settings pass. Worst margins 1.79 and 1.45 against bars of 1.5 and 1.25 |
| How uncertain are the ratios? | Graph ÷ size rule: 1.78 to 3.10 (1990), 1.83 to 4.40 (2000), 95% intervals over places. The direction is consistent; the size of the gain is not pinned down |
| Place by place? | The graph beats the size rule in 23 of 30 places in 1990 and 20 of 30 in 2000, and the neighbour rule in 22 and 19 |
| Would any routes do? | No: routes pointed from random places score 3.96 and 2.67, the level of the simple rules |
| Only the 30 best-recorded places? | No: over every place with enough arrivals the ratios are 2.10 and 1.65 (1990), 2.54 and 1.64 (2000) |
| Do routes need evidence from their own species group? | Barely matters: requiring it moves hits per 100 by under 0.3 either way, so the registered model stands ([`results/EVIDENCE.md`](results/EVIDENCE.md)) |
| Are "stepping-stone" places a forecast? | No: species new in a top-10 place spread 0.72 times as far as others in 1990 and 1.30 times in 2000, so the site shows them as description only ([`results/HUBS.md`](results/HUBS.md)) |
| Where does it fail? | 17 of the 30 scored places are in Europe. In the two African places the graph loses to a simple rule in both years |

**More: ranking the whole list (AUC), what each part adds, and the reverse question**

**Across the whole candidate list** the neighbour rule is about as good as the graph. The graph's advantage is at the top of the list, which is what a watch list is for, and that is the metric fixed in advance.

| AUC | Graph | Size rule | Neighbour rule |
| --- | --- | --- | --- |
| 1980 | 0.789 | 0.750 | 0.798 |
| 1990 | 0.800 | 0.757 | 0.797 |
| 2000 | 0.766 | 0.733 | 0.770 |
| 2010 | 0.814 | 0.762 | 0.796 |

**What each part adds** (hits per 100 picks). Each part helps a little and none is essential; most of the signal is in *which* routes exist.

| Variant | 1990 | 2000 |
| --- | --- | --- |
| Full model (registered) | 8.17 | 5.53 |
| No recency: old and new sources count the same | 7.40 | 4.73 |
| One set of routes for all species groups | 7.00 | 5.17 |
| No pruning: every route kept | 8.17 | 5.43 |
| No smoothing of small samples | 7.73 | 4.63 |
| Same strength on every kept route | 7.67 | 5.33 |

**The reverse question** (which places next, for one species) was never part of the registered test, and it is weaker: the share of possible hits in a species' top 20 places was 52% for the graph against 46% and 45% for simple rules in 1990, and 46% against 46% and 39% in 2000. The Species page says so.

![Stress tests on the scorecard: 75 of 75 settings pass, shuffled routes fall to baseline level](docs/media/stress-tests.png)

</details>

### What earns the result, and what it would have caught

Exploratory and post-hoc. Taking out the routes, or pointing them from the wrong places, costs more than half the hits; the smaller parts each cost a little.

<details>
<summary><b>Each ingredient removed in turn, and what the lists would have caught</b></summary>

Exploratory and post-hoc, defined after the registered test; it changes nothing in it. [`stowaway ablate`](results/ABLATION.md) re-runs the same test (30 places, top 100, hits per 100 picks) with one ingredient of the route model removed at a time (7 seconds):

| Removed | 1990 | 2000 |
| --- | ---: | ---: |
| Nothing (the registered model) | 8.17 | 5.53 |
| All routes (this is the size rule) | 3.47 | 2.07 |
| Which place a route comes from (shuffled) | 3.96 | 2.67 |
| Combining routes (strongest single route only) | 6.83 | 5.00 |
| Species group (one set of routes) | 7.00 | 5.17 |
| Recency weighting | 7.40 | 4.73 |
| Smoothing by record counts | 7.73 | 4.63 |

Taking out the routes, or pointing them from the wrong places, costs more than half the hits; the smaller parts each cost a little. [`stowaway impact`](results/IMPACT.md) counts what the same lists would have caught: 411 place-and-species pairs (245 in 1990, 166 in 2000), 288 distinct species, such as the sycamore lace bug, first on Portugal's 1990 list and first recorded there in 1994 ([`results/impact.json`](results/impact.json) has every one).

</details>

### Beyond the obvious

Exploratory and post-hoc. Most of the graph's picks, and most of its hits, are not on the neighbour rule's list, and they do as well as the obvious ones.

<details>
<summary><b>Picks the neighbour rule also has, and picks it doesn't, with examples</b></summary>

Exploratory and post-hoc, defined after the registered test; it changes nothing in it. A reviewer who looked at Germany's top five noted that the species are already in the surrounding countries, so a Germany record is not surprising. [`stowaway beyond`](results/BEYOND.md) asks what the graph adds beyond that. In the registered back-test (30 places, 1990 and 2000) it splits each place's top 100 into picks the neighbour rule (species already in the most places of the same world region) also has in its top 100, and picks it does not. Hits are graded as registered; each cell is hits per 100 picks (hits/picks), pooled over both years:

| Top 100 | Hits per 100 (hits/picks) | 95% interval over places |
| --- | ---: | ---: |
| Graph picks the neighbour rule also has ("obvious") | 6.8 (88/1,293) | 5.0 to 8.6 |
| Graph picks the neighbour rule does not have ("graph only") | 6.9 (323/4,707) | 5.3 to 8.4 |
| Neighbour picks the graph does not have ("neighbour only") | 2.4 (115/4,707) | 1.8 to 3.1 |

Most of the graph's picks, and most of its hits (323 of 411), are not on the neighbour rule's list, and they do as well as the obvious ones. In the top 20 the same holds (9.7 for graph only, 98/1,014, against 10.2 for obvious, 19/186 and 3.3 for neighbour only). The obvious part is small, so its rate is the less certain one; the sample is 30 places in each of two years, 17 of them in Europe. Examples of graph-only hits: the sycamore lace bug (*Corythucha ciliata*) first on Portugal's 1990 list, recorded there in 1994; *Dorypteryx domestica* on Hungary's 1990 list, recorded in 1993; the western corn rootworm (*Diabrotica virgifera virgifera*) in the Czech Republic, listed in 2000 and recorded in 2002.

</details>

### Which groups the lists favour

Exploratory. The back-test lists lean towards insects, birds and fishes and away from plants, which are over half of what arrived.

<details>
<summary><b>The make-up of the lists against what arrived, in the world and in Europe</b></summary>

Same exploratory status. FirstRecords gives every species a taxonomic group but not whether it is a pest, so this is about groups, not pests. In the back-test the graph's top 100 is 24% insects, 22% vascular plants, 18% birds and 17% fishes, while what actually arrived in the same places was 19% insects and 53% vascular plants (Europe alone: 35% insects and 15% plants against 22% and 48%). So the back-test lists lean towards insects, birds and fishes and away from plants, and the plant picks are the graph's strongest relative to the neighbour rule in Europe (9.7 against 2.2 hits per 100). Germany's sealed top 20 is 18 insects, one fungus and one mollusc; the data cannot say which of those are plant pests. The record of what actually arrived in Germany in 2014 to 2023 is 25 records, mostly marine invertebrates and algae (one vascular plant, no insects), and in Europe 11% insects and 25% plants, so recent arrivals are not dominated by plant pests in this data, and a decade that thin cannot confirm or refute the lists. Full tables, with counts, are in [`results/BEYOND.md`](results/BEYOND.md).

</details>

### Sealed forecasts

[`results/forecasts-2023.json`](results/forecasts-2023.json) holds today's top 20 for every place and group, 1,068 lists (18,319 picks), for 2024 to 2033. It was committed with its SHA-256, `33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5`, and carries no timestamps, so the same store always produces the same bytes. It can't be graded before the mid-2030s; the point is that nobody, including us, can change it before then. [How to check and grade it](results/FORECASTS.md).

### Early signals since sealing, checked daily

Early and thin, and not the grading: on the first run (9 December 2026), 256 of 12,904 sealed picks had a GBIF record in that country dated 2024 or later and none before.

<details>
<summary><b>How the daily check works, and the first run's signals</b></summary>

A daily job (kept outside this repository, so the repository stayed as submitted while the hackathon was judged) asks GBIF whether the species on the sealed forecast (made from records up to 2023) have started turning up where we said: a record in that country dated 2024 or later, and none before. The snapshot committed in `results/` is from the submission, on its first run (9 December 2026), when **256 of 12,904 sealed picks** had such a signal, among them the Asian tiger mosquito in the United Arab Emirates (first on its insect list; first GBIF record March 2026), the eastern mosquitofish in Belgium and the Alexandrine parakeet in Hungary (both first on their lists). Every signal is early and thin (fewer than ten records so far), and a GBIF record is a signal, not a confirmed first record: the sealed lists are graded properly in the 2030s, and nothing here changes them. [`results/LIVE-SCORE.md`](results/LIVE-SCORE.md) lists every signal in that snapshot with a GBIF link and the trend. The daily update is on the live site's [judges](https://stowaway.byharsh.cv/judges) and [scorecard](https://stowaway.byharsh.cv/scorecard) pages (the route `/api/live-score`); `stowaway score-live` re-runs the check, and the "Live score" workflow can refresh the snapshot by hand through a normal pull request.

</details>

### Checked against official watch lists

<!-- validation headline -->
An exploratory check, defined after the registered test, against the lists agencies actually use. The result is mixed, and stated as it is:

| Official list | STOWAWAY (graph) | Neighbour rule | Size rule |
| --- | --- | --- | --- |
| **EPPO A1, A2 and Alert lists, today**: place-and-pest pairs on today's sealed lists for EPPO's member countries | **402** | 297 | 304 |
| **EU Union list, named ahead of the listing**: of the 100 species the EU listed from 2016 on, how many the top 20 made from records up to 2000 named for at least one member state | 13 | **19** | 5 |

On EPPO's plant-pest lists the graph does better than both rules; on the EU list the simple "already in your neighbours" rule does better. They also name different species: 7 of the EU-listed species were named only by the graph (among them the little fire ant, *Wasmannia auropunctata*, and the water lettuce, *Pistia stratiotes*), and 12 only by the neighbour rule, so an agency would do best to read both. All three are far above chance. The method, every match and miss, and the caveats (official lists cover some groups and regions only; a first record is a detection, not an arrival) are in [`results/VALIDATION.md`](results/VALIDATION.md); `stowaway validate` re-runs it from the committed files in under a minute.

### An agent with the graph's tools, and without them

Exploratory, run once: Claude Sonnet 5.5 passed 24 of 24 officer questions with STOWAWAY's 13 graph tools (the 14th came after the test), 15 with the same records as flat tables, and 3 with no tools.

<details>
<summary><b>The three arms by question type, cost and time, and how to read it</b></summary>

Exploratory, run once on 9 December 2026. Claude Sonnet 5.5 answered 24 questions an officer might ask, with gold answers computed from the graph and graded automatically, three ways, with the same prompt ([`results/AGENT-EVAL.md`](results/AGENT-EVAL.md); `node --experimental-strip-types scripts/agent-eval.mts` in `apps/web` re-runs it on your own key, about $1.50):

| Claude with | Passed | Forecast questions (9) | Connected records (7) | Single records (8) | Cost | Median time |
| --- | --- | --- | --- | --- | --- | --- |
| **STOWAWAY's 13 graph tools** | **24/24** | 9/9 | 7/7 | 8/8 | $0.24 | 5.4 s |
| The same records as flat tables, one filter tool | 15/24 | 0/9 | 7/7 | 8/8 | $0.95 | 9.9 s |
| No tools | 3/24 | 0/9 | 0/7 | 3/8 | $0.18 | 5.9 s |

**Placebo control, 10 December** ([`results/placebo-2026-12-10/AGENT-EVAL.md`](results/placebo-2026-12-10/AGENT-EVAL.md)): the same 13 tools on a copy of the graph in which every learned route keeps its strength but starts from a random place (seed 20261203), run beside the graph arm with the same model and questions, $0.49 of a $2 cap.

| Claude with | Passed | Forecast questions (9) | Connected records (7) | Single records (8) |
| --- | --- | --- | --- | --- |
| **STOWAWAY's 13 graph tools** (second run) | **24/24** | 9/9 | 7/7 | 8/8 |
| The same tools, routes shuffled | 15/24 | **0/9** | 7/7 | 8/8 |

Read it fairly: on lookups, flat tables get there too, at four times the cost and twice the time. The forecast questions (watch lists, where a species goes next, a what-if) need the learned routes, which only the graph has; their gold answers are STOWAWAY's own ranking, so they show an agent can use the routes, not that the routes are right. Whether they are right is the registered test above. The questions and grading are ours, and it ran once.

</details>

### Read with care

- **Most picks miss.** At best about 8 of every 100 top picks were recorded within ten years. The list narrows the search; it doesn't name the next arrival.
- **Within one species group the gain is smaller**, often 1.1 to 1.5 times the neighbour rule, and for plants in 2010 the neighbour rule wins.
- **Some settings came from a prototype that saw every year**, including the test years: the smoothing (20), the old-source weight (0.3) and the 20-year recency window. PREREG.md says so; the stress tests re-run the test at 75 other settings.
- **A first record is a detection, not an arrival.** A species can be present for years before anyone records it, and places that survey more record more.
- **It is mostly a European result**, and records after 2010 are thin (2,493 first records in the 2010s, 65 after), so 2010 and today are partial.

The data's own gaps, counted, are in [`results/GAPS.md`](results/GAPS.md). All of this is on the site, not just here. See [Limits](https://stowaway.byharsh.cv/docs/limits) and the [research it builds on](https://stowaway.byharsh.cv/docs/research).

### What this does not claim

Short and checkable; each line says where the evidence is shown.

- **A pick is not a forecast that the species will arrive, establish or do harm.** In the back-test a hit means one thing: the species was first recorded in that place within ten years of the list. The test says nothing about whether it established or what it did ([the registered test](#the-registered-test), [`results/IMPACT.md`](results/IMPACT.md)).
- **Most picks miss.** At best about 8 of every 100 top picks were hits, against 0.44 and 0.34 by chance in the two test years ([the registered test](#the-registered-test)).
- **The routes are not observed transport.** A route is learned from species that were in one place and were later first recorded in another. FirstRecords does not record how a species travelled, and its pathway column is blank in most rows ([the model](https://stowaway.byharsh.cv/docs/model), [`results/GAPS.md`](results/GAPS.md)).
- **Recording effort differs by country.** Places that survey more record more, so the model partly learns where people look, and many places have very few first records ([`results/GAPS.md`](results/GAPS.md), section 1).
- **It was tested on 30 places, mostly European.** 17 of the 30 are in Europe, and in the two African places the graph loses to a simple rule in both test years ([stress tests](#stress-tests)).
- **The sealed forecasts cannot be graded yet.** They cover 2024 to 2033, so grading waits for a later FirstRecords release, not before the mid-2030s ([sealed forecasts](#sealed-forecasts), [`results/FORECASTS.md`](results/FORECASTS.md)).
- **An early GBIF signal is not a confirmation.** It is a record dated 2024 or later in that country, and the sealed lists are not graded by it ([early signals](#early-signals-since-sealing-checked-daily), [`results/LIVE-SCORE.md`](results/LIVE-SCORE.md)).
- **The exploratory results are not part of the registered claim.** The stress tests, the ablation, the "beyond the obvious" split, the official-list check and the agent test were defined after the registered test and cannot make it stronger. In the agent test the forecast questions are graded against STOWAWAY's own ranking, so they show an agent can use the routes, not that the routes are right ([`results/ROBUSTNESS.md`](results/ROBUSTNESS.md), [`results/ABLATION.md`](results/ABLATION.md), [`results/VALIDATION.md`](results/VALIDATION.md), [`results/AGENT-EVAL.md`](results/AGENT-EVAL.md)).
- **Recent years are thin.** First records fall away after 2010, partly because they are published years late, so the 2010 and today lists lean on older routes ([`results/GAPS.md`](results/GAPS.md), section 2).
- **A miss is not always a wrong pick.** FirstRecords mostly records established aliens: a species intercepted at the border and eradicated never enters it, even when the routes rank it highly, and a species can be introduced years before anyone detects or reports it (the introduction debt), at a pace that differs between groups. Both points are Prof. Cang Hui's ([what he said](#what-invasion-scientists-said)).
- **It is a research tool, not advice.** Surveillance decisions belong to the agencies responsible for them ([limits](https://stowaway.byharsh.cv/docs/limits)).

The same list is on the site as [What STOWAWAY does not claim](https://stowaway.byharsh.cv/docs/not-claimed).

### What the data cannot tell, and a traced spot check

[`stowaway gaps`](results/GAPS.md) counts what FirstRecords and the learned routes cannot support: places with very few first records, how first records thin out after 2010, species without a taxonomic group, learned routes that rest on fewer than three observed moves, and how concentrated the sources are. [`stowaway spotcheck`](results/SPOT-CHECK.md) draws a fixed-seed random sample of 30 of the registered test's hits and traces each to its FirstRecords row, with the source it cites, so a reader can check each against the paper; the page says what was checked by machine and what a person still has to. Both are exploratory and change nothing in the registered test. [On the site](https://stowaway.byharsh.cv/docs/data-gaps).

## <img src="docs/media/heading-mark.svg" height="26" alt="">For judges

| Criterion | Where to look |
| --- | --- |
| **Relate and connected context** (30) | [How it uses Relate](#how-it-uses-relate): [routes learned in Cypher](#routes-are-learned-in-cypher-inside-relate), the [three-hop, year-filtered watch list](queries/watchlist.cypher), [variable-length route chains](queries/route_chains.cypher), [sealed capsules](#sealed-capsules), [Relate WebAssembly in your tab](#relate-in-your-browser-tab), [14 agent tools that are Relate queries](#an-agent-whose-14-tools-are-relate-queries), [ToolCall provenance](#toolcall-provenance-every-lookup-kept-in-the-graph), [the fix in Relate](#a-bug-we-found-and-fixed-in-relate). Live: [the graph behind Spain's list](https://stowaway.byharsh.cv/watch?place=80&year=2000&view=graph) and the [engine room's Cypher console](https://stowaway.byharsh.cv/engine) |
| **Functionality and completeness** (25) | [The judge tour](#the-60-second-judge-tour), [every page](#what-it-does), [the agent and MCP server](#give-your-own-agent-the-tools-over-mcp), and pipeline, unit and browser tests in CI ([how it was checked](#how-it-was-built-and-checked)). [`JUDGE.md`](JUDGE.md) maps every headline number to its file and command |
| **Usefulness** (20) | [The problem and its users](#use-case), [with the graph and without it](#with-the-graph-and-without-it), today's lists [checked against GBIF](https://stowaway.byharsh.cv/watch?place=67&year=2023&group=all), the [printed shortlist and CSV](https://stowaway.byharsh.cv/shortlist), and [the limits](https://stowaway.byharsh.cv/docs/limits) said plainly |
| **Documentation and reproducibility** (15) | [Verify in about a minute](#verify-in-about-a-minute), [Codespaces](#open-it-in-a-codespace), [Run it yourself](#setup-and-run), [the docs](https://stowaway.byharsh.cv/docs/), [the pre-registration](docs/PREREG.md), [the decisions log](docs/DECISIONS.md) |
| **Creativity** (10) | A forecast graded like a science experiment: [pre-registered and hashed](docs/PREREG.md), [sealed capsules](#sealed-capsules) an agent can't see past, [sealed forecasts](#sealed-forecasts) for 2024 to 2033, the agent's lookups [kept in the graph](#toolcall-provenance-every-lookup-kept-in-the-graph), and Pip for people who have never read a watch list |

| The rules ask for | Here |
| --- | --- |
| Setup instructions a judge can follow | [Run it yourself](#setup-and-run), or [a Codespace](#open-it-in-a-codespace) with everything installed |
| A demo | [The live site](https://stowaway.byharsh.cv) and [the film (1:56)](https://youtu.be/UT5VY9sLZ8k) |
| Relate capabilities, third-party tools and AI tools used | [Statement of tools used](#statement-of-tools-used) and [every Relate feature in use](#every-relate-feature-in-use) |
| For LLM features: the provider, the model, and where a judge enters their own key | [The agent: provider, models and your own key](#the-agent-provider-models-and-your-own-key) |

## <img src="docs/media/heading-mark.svg" height="26" alt="">What's in this repository

<details>
<summary><b>Every top-level folder</b></summary>

| Path | What |
| --- | --- |
| [`data/`](data) | The full graph (`stowaway.rl`), the sealed capsules, `BUILD.json` with every hash, and cached GBIF counts |
| [`queries/`](queries) | Every Cypher query, shared by the site, the CLI, the pipeline, the tests and the agent; `learn/` learns the routes, `trail/` keeps the agent's lookups |
| [`pipeline/`](pipeline) | Download, clean, load, learn, back-test, stress-test, seal, export and `stowaway verify` (Python) |
| [`results/`](results) | The back-test, the stress tests, the exploratory checks and the sealed forecasts |
| [`apps/web/`](apps/web) | The live site (React, Vite, Astryx, Relate WASM in a worker): `src/engine/` runs Relate, `src/agent/` is the agent, `src/mcp/` the MCP server, `e2e/` the browser tests. `worker/` holds the site's two server routes: `/api/claude` (Claude on the site's key, with its own prompt and tools from `agent-spec.json` and a 7-day answer cache) and `/api/pulse` (anonymous weekly counts), both keeping their data in one KV namespace, `PULSE` |
| [`apps/web/public/og/`](apps/web/public/og) | One share card per place, drawn from the sealed forecast; the static `/s/<place>` pages that carry them are written at build time |
| [`apps/docs/`](apps/docs) | The docs site (Fumadocs, Next.js), merged under `/docs` |
| [`agent/`](agent) | MCP configs (STOWAWAY's server, Relate's on a capsule) and the blind forecasting brief and grader |
| [`brand/`](brand) | The animated mark, wordmark, Pip, social card, fonts and the script that builds them |
| [`video/`](video) | The first demo film, made in code from recordings of the real site ([how](video/README.md)). The submitted film is made outside this repo |
| [`docs/`](docs) | Requirements, pre-registration, decisions, research log, red team, one file per feature in `issues/`, upstream notes |
| [`.devcontainer/`](.devcontainer) | The GitHub Codespaces container, set up as CI sets things up |

</details>

## <img src="docs/media/heading-mark.svg" height="26" alt="">Statement of tools used

- **Relate 1.5.0** (Neo4j): the CLI (queries, `relate clone`, `relate serve` for MCP, HTTP and Bolt, the agent skill), `relate-db` for Python, `@relate/relate-wasm` in the browser and in the MCP server, and Relate's MCP server. The features used are listed [above](#every-relate-feature-in-use).
- **Data:** FirstRecords v4.0, Seebens & Renard Truong (2026), [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840), CC BY 4.0. GBIF.org (December 2026), occurrence counts by country and vernacular names, [gbif.org](https://www.gbif.org). Map: [Natural Earth](https://www.naturalearthdata.com) (public domain).
- **Services:** Cloudflare Workers (the static site and its two server routes), Cloudflare KV (one namespace, `PULSE`: the anonymous weekly counts and the 7-day cache of Claude's answers on the site's key) and Cloudflare's rate limiting; GitHub Actions (CI) and GitHub Codespaces; the Anthropic API.
- **AI in the product (optional):** the Ask page and Ask Pip can use Anthropic's Claude (Messages API with tool use; Sonnet 5.5 by default on the Ask page, Haiku 5.5, and Opus 5.5 with your own key), on the site's own key through the Worker route `/api/claude` (with a 7-day answer cache), or with the visitor's own API key, straight from the browser. The built-in planner, the word list and every other feature use no model.
- **Third-party software:** the MCP TypeScript SDK, pandas, numpy, React, React Router, Vite, Vitest, Playwright, axe-core, Astryx (Meta's open-source design system), StyleX, Motion, d3-geo, topojson-client, Fumadocs, Next.js, Tailwind CSS, fontTools; motion patterns rewritten from React Bits and beUI (see [DESIGN.md](DESIGN.md), section 6); fonts Inter and Geist Mono (SIL OFL); design references read through getdesign.md (Linear, Vercel, Raycast).
- **The demo film:** Remotion, from recordings of the live site; scenes built from bought getdesign.md HyperFrames video templates, filled with STOWAWAY's own tools, numbers and results and labelled as illustrations; voices from Sarvam's Bulbul v4; music written in code ([D48](docs/DECISIONS.md)).
- **AI tools:** the code, docs, brand and design were written with AI coding assistance (Claude), directed and reviewed by Harsh Bhanushali. The product calls Claude only when a visitor asks Claude on the Ask page or in Ask Pip.

## <img src="docs/media/heading-mark.svg" height="26" alt="">How it was built and checked

Pipeline, unit and browser tests in CI on every pull request; every page checked with axe (WCAG 2.0 to 2.2, A and AA) in dark and light, on a desktop and a phone; the pre-registration, the decisions log and ten rounds of red-teaming in [`docs/`](docs).

<details>
<summary><b>Tests, accessibility, design, and the project's own records</b></summary>

| | |
| --- | --- |
| Tests | Pipeline tests (`stowaway verify`, the stores, route parity, the sealed forecast), unit tests (browser-graph parity, the agent's tools and planner on the real graph, the agent's trail and its constraints, the MCP server through an MCP client, the site's Claude route against a stubbed API, colour contrast, the share pages against the sealed forecast) and browser tests (every page in a real browser checked with axe in both colour modes, phone widths, the main flows, Claude's tool loop against a stubbed API, the trail read back after a reload, a visit that leaves mid-build, and shared links), all run in CI on every pull request ([`ci.yml`](.github/workflows/ci.yml)) |
| Accessibility | Every page passes axe-core (WCAG 2.0 to 2.2, A and AA, plus best practices, zero violations allowed) in dark and light, on a desktop and a phone ([`helpers.ts`](apps/web/e2e/helpers.ts)). Every colour pair is measured in a unit test. It works with a keyboard and a screen reader, Pip and the globe keep still under reduced motion, and the shortlist prints black on white |
| Design | Every screen is made from [Astryx](https://github.com/facebook/astryx), Meta's open-source design system: about 60 of its components, themed with STOWAWAY's tokens. Only what Astryx has no part for is drawn by hand: the dotted globe, the map of routes, the graph drawing, the track-record squares and Pip. [`DESIGN.md`](DESIGN.md) is the full system |
| [`docs/PREREG.md`](docs/PREREG.md) | The test, written down and hashed before it ran. Never edited since |
| [`docs/PRD.md`](docs/PRD.md) | The problem, users, requirements and their status |
| [`docs/REDTEAM.md`](docs/REDTEAM.md) | Ten rounds of attacking our own entry, from the science to the design to Relate itself to an end-to-end product audit: 93 findings, each fixed with a check, accepted as a limit, or still open |
| [`docs/RESEARCH.md`](docs/RESEARCH.md) | Sources and 26 experiments, including the ideas that failed |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Every decision that shapes the project, one line each, with what was turned down |
| [`docs/issues/`](docs/issues) | One file per feature or fix; each became an issue and a pull request. The [product audit](docs/issues/040-product-audit.md) swept every screen in dark, light and on a phone |
| [Research it builds on](https://stowaway.byharsh.cv/docs/research) | Hubs, bridgeheads, emerging species: what the literature says and where STOWAWAY agrees or falls short |

</details>

## <img src="docs/media/heading-mark.svg" height="26" alt="">Cite, licence and credits

If you use STOWAWAY or its sealed forecasts, cite it with [`CITATION.cff`](CITATION.cff) (GitHub's "Cite this repository" button), and cite FirstRecords for the data.

Code: MIT. The stores in `data/` are adapted from FirstRecords and shared under CC BY 4.0; please credit the dataset's authors. The STOWAWAY name and logo are not covered by the MIT licence. Security problems: see [`SECURITY.md`](SECURITY.md).

Built for the Relate by Neo4j Hackathon (December 2026) by [Harsh Bhanushali](https://github.com/harshbhx). Thanks to the FirstRecords team for an open, carefully dated record of where species turned up, to GBIF and everyone who records there, and to the Relate team for an engine that fits in one file.

<p align="center">
  <a href="https://github.com/harshbhx/stowaway/actions/workflows/ci.yml"><img src="https://github.com/harshbhx/stowaway/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/Relate-1.5.0-0B1524" alt="Relate 1.5.0">
  <a href="docs/PREREG.md"><img src="https://img.shields.io/badge/test-pre--registered-2E7D5B" alt="Pre-registered test"></a>
  <a href="apps/web/e2e/helpers.ts"><img src="https://img.shields.io/badge/axe-WCAG%202.2%20AA-2E7D5B" alt="Every page checked with axe at WCAG 2.2 AA"></a>
  <a href="https://doi.org/10.5281/zenodo.18759840"><img src="https://img.shields.io/badge/data-CC%20BY%204.0-1F5FAE" alt="Data: CC BY 4.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-555" alt="Code: MIT"></a>
  <a href="https://codespaces.new/harshbhx/stowaway?quickstart=1"><img src="https://img.shields.io/badge/open%20in-Codespaces-24292f?logo=github" alt="Open in GitHub Codespaces"></a>
  <a href="#verify-in-about-a-minute"><img src="https://img.shields.io/badge/Verify-in%20about%20a%20minute-2E7D5B" alt="Verify in about a minute"></a>
</p>

<p align="center"><img src="brand/gif/mark.gif" width="120" alt="The mark: the stowaway ducks from the scanner, which shows it anyway"></p>
