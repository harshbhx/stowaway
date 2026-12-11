# STOWAWAY for judges, on one page

STOWAWAY is a Relate graph of 79,621 first records of foreign species in 267 places. It learns routes between places in Cypher, ranks the species most likely to be recorded in a place next, and grades its own past lists against what arrived. This page has a tour of the live site, a check you can run from a fresh clone, every headline number with the file that holds it and the command that reproduces it, and where each judging criterion is answered.

## 1. A 60-second tour of the live site

1. Open [stowaway.byharsh.cv](https://stowaway.byharsh.cv). Pick a country and press **Show my list**. The list comes from the sealed forecast at once, then from Relate running in your tab. The first visit builds the graph in the tab; later visits open it from browser storage. Nothing to install, no account, no key.
2. Open [Spain's insect list as of 2000](https://stowaway.byharsh.cv/watch?place=80&year=2000&group=insects). It was made from records up to 2000 only. The Asian tiger mosquito is first; pick it to see the five routes into Spain it already sat on.
3. Press **Reveal**. 4 of the top 20 were first recorded in Spain by 2010, against 3 for each simple rule, and the mosquito is marked as arrived in 2004. Switch to **Graph** for the Relate pattern behind the list: `(:Taxon)-[:RECORDED_IN]->(:Region)-[:ROUTE]->(:Region)`.
4. On [Ask](https://stowaway.byharsh.cv/ask), ask *Why is the Asian tiger mosquito on Spain's list in 2000?* and open **What it looked up in the records**: each lookup with its Cypher, parameters, rows and time. [The agent's trail](https://stowaway.byharsh.cv/trail) reads those lookups back from the graph, where each is a `ToolCall` node.
5. The [scorecard](https://stowaway.byharsh.cv/scorecard) has the registered test, the stress tests, where it fails, and the sealed forecast's hash. The [engine room](https://stowaway.byharsh.cv/engine) runs any read-only Cypher on the graph in your tab.

### No Python? Open the store with Relate's own CLI (two minutes)

From a clone, on macOS, Linux, WSL or the [Codespace](https://codespaces.new/harshbhx/stowaway?quickstart=1). The installer fetches the newest Relate; keep `--read-only`, because a newer Relate that opens the store for writing upgrades its file format.

<!-- runnable timeout=300 -->
```sh
curl -sSfL https://relatedb.ai/install.sh | bash
relate -d data/stowaway.rl --read-only "MATCH ()-[r]->() RETURN type(r) AS rel, count(*) AS n ORDER BY n DESC"
# Spain's insect watch list as of 2000: the Asian tiger mosquito is first
relate -d data/stowaway.rl --read-only --param place=80 --param asOf=2000 --param limit=10 --param group=insects --param fine=null \
  "$(cat queries/watchlist.cypher)"
```

## 2. The one-minute check: `stowaway verify`

No download and no rebuild: it re-runs the registered test in Relate from the committed files and checks every published hash. It needs Python 3.10 or later and nothing else.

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

This is what it printed from a fresh clone on a Windows laptop (piped, so plain ASCII; in a terminal it adds colour and tick marks). Every check prints its own time, which depends on the machine; the whole check takes about a minute on a typical machine (a fresh clone measured 61 seconds), and this slower Windows laptop took 153.2 seconds in all. `stowaway verify --json` prints the same results as one JSON object.

<!-- verify:start -->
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
<!-- verify:end -->

It exits 0 when every check holds and 1 otherwise; a failed check prints what it expected, what it found and a hint. CI runs these same commands on fresh Linux, macOS and Windows runners with no secrets, and compares the output with the block above (the job *A judge's first run* in [`ci.yml`](.github/workflows/ci.yml)). Open it [in a Codespace](https://codespaces.new/harshbhx/stowaway?quickstart=1) instead and everything is already installed.

## 3. Every headline number, where it lives, and how to reproduce it

These are the numbers the README, the Devpost text and the site's start page state. [`results/facts.json`](results/facts.json) holds all of them, written by `python -m stowaway.facts` from the files below, never by hand. [`test_facts.py`](pipeline/tests/test_facts.py) fails CI if that file falls behind its sources, or if README.md or this page states any of these numbers differently. `python -m stowaway.facts --check` recomputes them all on your machine (it counts the store through `relate-db` and needs `pip install -e "pipeline[dev]"` for the test count). The Relate CLI commands need the [Relate CLI](https://relatedb.ai) 1.5.0 or later, always with `--read-only`, which installs with a shell script (on Windows, use WSL or the Codespace).

<!-- facts:start -->
**The data and the graph**

| Claim | Number | Held in | Reproduce with |
| --- | --- | --- | --- |
| First records in the graph | 79,621 | `data/stowaway.rl`; `results/scorecard.json` `data.records`; `data/BUILD.json` `full.records` | `relate -d data/stowaway.rl --read-only "MATCH ()-[r:RECORDED_IN]->() RETURN count(r)"` |
| Species | 26,303 | `data/stowaway.rl`; `results/scorecard.json` `data.species`; `data/BUILD.json` `full.taxa` | `relate -d data/stowaway.rl --read-only "MATCH (t:Taxon) RETURN count(t)"` |
| Places (countries, islands, large regions) | 267 | `data/stowaway.rl`; `results/scorecard.json` `data.places`; `data/BUILD.json` `full.regions` | `relate -d data/stowaway.rl --read-only "MATCH (p:Region) RETURN count(p)"` |
| Nodes and relationships in the store | 26,596 nodes, 349,131 relationships | `data/stowaway.rl` | `relate -d data/stowaway.rl --read-only "MATCH ()-[r]->() RETURN type(r), count(r)"` |
| Learned routes (`ROUTE` edges, all five years) | 160,200 | `data/stowaway.rl`; `data/BUILD.json` `full.routes` | `relate -d data/stowaway.rl --read-only "MATCH ()-[r:ROUTE]->() RETURN count(r)"` |
| GBIF evidence (`SEEN_IN` edges, full store only) | 109,031 | `data/stowaway.rl`; `data/BUILD.json` `full.seenIn` | `relate -d data/stowaway.rl --read-only "MATCH ()-[r:SEEN_IN]->() RETURN count(r)"` |

**The registered test (hits per 100 picks in each place's top 100)**

| Claim | Number | Held in | Reproduce with |
| --- | --- | --- | --- |
| Places scored in each test year | 30 | `results/scorecard.json` `years.<year>.places` | `stowaway verify` ("over 30 places") |
| Graph, in Relate | 8.17 (1990), 5.53 (2000) | `results/scorecard.json` `years.<year>.relate.p100` | `stowaway verify` (re-runs `watchlist.cypher` on each sealed capsule) |
| Size rule | 3.47 (1990), 2.07 (2000) | `results/scorecard.json` `years.<year>.methods.size.p100` | `stowaway evaluate` (downloads FirstRecords, re-runs the back-test, rewrites the file) |
| Neighbour rule | 3.93 (1990), 2.83 (2000) | `results/scorecard.json` `years.<year>.methods.neighbour.p100` | `stowaway evaluate` (downloads FirstRecords, re-runs the back-test, rewrites the file) |
| Chance | 0.44 (1990), 0.34 (2000) | `results/scorecard.json` `years.<year>.chance_per_100` | `stowaway evaluate` (downloads FirstRecords, re-runs the back-test, rewrites the file) |
| Graph ÷ size rule | 2.36 (1990), 2.68 (2000) | `results/scorecard.json` `verdict.checks[].vsSize` | `stowaway verify` |
| Graph ÷ neighbour rule | 2.08 (1990), 1.95 (2000) | `results/scorecard.json` `verdict.checks[].vsNeighbour` | `stowaway verify` |
| The bars, fixed in advance | 1.5 × the size rule, 1.25 × the neighbour rule, in both years | `docs/PREREG.md` (Pass rule); `pipeline/stowaway/config.py` | `stowaway verify` ("needs 1.5x") |
| Verdict | PASS | `results/scorecard.json` `verdict.result` | `stowaway verify` |
| Start page: of STOWAWAY's top 20 picks as of 2000, how many arrived ("about 6 in every 100") | 6.00 per 100, against 2.33 for the size rule | `results/scorecard.json` `years.2000.relate.p20`, `years.2000.methods.size.p20` | `stowaway evaluate` (downloads FirstRecords, re-runs the back-test, rewrites the file) |

**Stress tests (exploratory, defined after the test)**

| Claim | Number | Held in | Reproduce with |
| --- | --- | --- | --- |
| Other settings that pass the registered rule | 75 of 75 | `results/robustness.json` `sensitivity.passed`, `sensitivity.total` | `stowaway robustness` (downloads FirstRecords; seed 20261203) |
| Worst margins over those settings | 1.79 × the size rule, 1.45 × the neighbour rule | `results/robustness.json` `sensitivity.worst` | `stowaway robustness` (downloads FirstRecords; seed 20261203) |
| Graph ÷ size rule, 95% interval over places | 1.78 to 3.10 (1990), 1.83 to 4.40 (2000) | `results/robustness.json` `uncertainty.<year>.vsSize.ci` | `stowaway robustness` (downloads FirstRecords; seed 20261203) |
| Places where the graph beats the size rule | 23 (1990), 20 (2000) | `results/robustness.json` `uncertainty.<year>.signVsSize.wins` | `stowaway robustness` (downloads FirstRecords; seed 20261203) |
| Places where the graph beats the neighbour rule | 22 (1990), 19 (2000) | `results/robustness.json` `uncertainty.<year>.signVsNeighbour.wins` | `stowaway robustness` (downloads FirstRecords; seed 20261203) |
| Shuffled routes (same strengths, random sources): hits per 100, average of 200 | 3.96 (1990), 2.67 (2000); best shuffle 4.80 and 3.53 | `results/robustness.json` `placebo.<year>.placeboMean`, `placeboMax`, `runs` | `stowaway robustness` (downloads FirstRecords; seed 20261203) |
| Every place with enough arrivals: graph ÷ size rule and ÷ neighbour rule | 2.10 and 1.65 over 114 places (1990), 2.54 and 1.64 over 105 (2000) | `results/robustness.json` `breadth.<year>.all` | `stowaway robustness` (downloads FirstRecords; seed 20261203) |
| Scored places in Europe | 17 of 30 | `results/robustness.json` `byContinent.<year>.Europe.places` | `stowaway robustness` (downloads FirstRecords; seed 20261203) |
| Stepping-stone places: how far species new in a top-10 place spread, against others | 0.72 times (1990), 1.30 times (2000) | `results/HUBS.md` | `python pipeline/scripts/hubs_check.py` (committed files only) |

**Hashes, the sealed forecast and the checks**

| Claim | Number | Held in | Reproduce with |
| --- | --- | --- | --- |
| SHA-256 of the pre-registration | `51413d7602249e6d3aa418c7303dd6fcfb7b3fa35a52a8e370cd4d238509311c` | `docs/PREREG.md` itself; `results/scorecard.json` `prereg.sha256` | `stowaway verify`, or `sha256sum docs/PREREG.md` (PowerShell: `Get-FileHash docs/PREREG.md`) |
| SHA-256 of the sealed forecast | `33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5` | `results/forecasts-2023.json` itself; `results/FORECASTS.md` | `stowaway verify`, or `sha256sum results/forecasts-2023.json` |
| SHA-256 of the store the forecast was sealed against | `1e552f53967e12a0819149eeaafc342d977e761e6d4347b2d5d669097827482d` | `data/stowaway.rl` itself; `data/BUILD.json` `sha256` | `stowaway verify`, or `sha256sum data/stowaway.rl` |
| Sealed lists and picks, for 2024 to 2033 | 1,068 lists, 18,319 picks | `results/forecasts-2023.json` `lists` | `pytest pipeline/tests/test_forecasts.py` (a sample), `stowaway forecasts` (all, about 10 minutes) |
| Checks in `stowaway verify` | 16 | `pipeline/stowaway/verify.py` | `stowaway verify` (its summary box) |
| Pipeline tests | 241 | `pipeline/tests/` | `pytest pipeline/tests --collect-only -q` |
<!-- facts:end -->

**A second implementation checks the first.** [`pipeline/tests/test_oracle.py`](pipeline/tests/test_oracle.py) re-derives the watch list, the route strengths and the published hits per 100 in plain Python from the raw first records, with no Cypher logic, and must agree with `queries/watchlist.cypher` and `queries/learn/` run in Relate (scores to 1e-9). [`scripts/sabotage.py`](scripts/sabotage.py) breaks seven of the model's guards on a copy and shows which tests notice: [the table](https://stowaway.byharsh.cv/docs/sabotage).

**An agent with the graph, and without it** (exploratory): Claude Sonnet 5.5 answered 24 officer questions with STOWAWAY's 13 graph tools (24/24; the 14th, route chains, came after the test), with the same records as flat tables (15/24, at four times the cost) and with no tools (3/24). We wrote the questions and the grading, and on the forecast questions the gold answer is STOWAWAY's own ranking, so they test whether an agent can use the routes, not whether the routes are right. A placebo control on 10 December (the same tools, every route pointed from a random place) scored 0/9 on the forecast questions and 15/15 on the look-ups, and the graph arm scored 24/24 again (`results/placebo-2026-12-10/AGENT-EVAL.md`). On 11 December the test ran in Claude Haiku 5.5, Sonnet 5.5 and Opus 5.5, three runs each with the placebo arm: 72/72 with the graph in every model, 45/72 with flat tables and with shuffled routes, 9 or 10 of 72 with no tools, and the same with all 14 tools (`results/agent-eval-2026-12-11/README.md`). Graded against what really arrived instead (11 December, exploratory, `results/arrivals-2026-12-11/ARRIVALS-EVAL.md`): with every species and place coded and only the records up to 2000, Claude with the graph tools found about 5.6 real 2001–2010 arrivals per 100 picks in all three models and beat shuffled routes, but on Sonnet, the primary model, not clearly more than with flat tables (4.7; the 95% interval of the difference spans 0). `results/AGENT-EVAL.md` has every answer, its cost and the caveats; `node --experimental-strip-types scripts/agent-eval.mts` in `apps/web` re-runs it on your own key. Add `--arms graph,placebo` for the control.

**Early signals since sealing** (the snapshot in `results/` is from the submission; the live site's judges and scorecard pages show the daily update): on the first run, 256 of 12,904 sealed 2023 picks have a GBIF record in that country from 2024 on and none before, for example the Asian tiger mosquito in the United Arab Emirates, first on its list. Early and thin; not the grading, which is in the 2030s. `results/LIVE-SCORE.md`; `stowaway score-live` re-runs it.

<!-- validation headline -->
**Checked against official watch lists** (exploratory, after the registered test): from records up to 2000, STOWAWAY's top 20 named 13 of the 100 species the EU put on its Union list from 2016 on, against 19 for the neighbour rule and 5 for the size rule; on EPPO's A1, A2 and Alert lists its sealed lists hold 402 place-and-pest pairs, against 297 and 304. Mixed, and stated as it is. `results/VALIDATION.md` has every match and miss; `stowaway validate` re-runs it in under a minute.

**Checks that the docs are true** (CI, on every push): the shell commands in this page and the README are marked `<!-- runnable -->` and run as written on a clean Linux runner, with the ones that can't run there listed with their reasons (`scripts/run-doc-commands.mjs`, the job *The commands in the docs, run as written*); `pipeline/tests/test_doc_citations.py` fails if a file or line the docs cite has moved; the Python tests must keep at least 49% line coverage of `pipeline/stowaway`; and axe runs on every page in dark and light ([Accessibility](https://stowaway.byharsh.cv/docs/accessibility)).

## 4. Where each judging criterion is answered

| Criterion | In the repository | On the site |
| --- | --- | --- |
| **Relate and connected context** (30) | [How it uses Relate](README.md#how-it-uses-relate): routes learned in Cypher ([`queries/learn/`](queries/learn)), the three-hop, year-filtered [`watchlist.cypher`](queries/watchlist.cypher), variable-length chains of up to three routes in [`route_chains.cypher`](queries/route_chains.cypher) (agent tool `how_it_could_get_here`), sealed capsules ([`data/capsules/`](data/capsules)), Relate WebAssembly in the tab ([`apps/web/src/engine/`](apps/web/src/engine)), 14 agent tools that are Relate queries ([`registry.ts`](apps/web/src/agent/registry.ts)), every lookup kept as a `ToolCall` node ([`queries/trail/`](queries/trail)), and [the fix in Relate itself](README.md#a-bug-we-found-and-fixed-in-relate), merged by the Relate team as [relatedb/relate#1410](https://github.com/relatedb/relate/pull/1410). To follow, run and explore it: this page, [`stowaway verify`](#2-the-one-minute-check-stowaway-verify), [Codespaces](https://codespaces.new/harshbhx/stowaway?quickstart=1) | [The graph behind Spain's list](https://stowaway.byharsh.cv/watch?place=80&year=2000&view=graph), [the engine room](https://stowaway.byharsh.cv/engine), [the agent's trail](https://stowaway.byharsh.cv/trail) |
| **Functionality and completeness** (25) | [What it does](README.md#what-it-does), [the agent and the MCP server](README.md#give-your-own-agent-the-tools-over-mcp), pipeline, unit and browser tests in [CI](.github/workflows/ci.yml) | [Overview](https://stowaway.byharsh.cv/dashboard), [watch list with Reveal](https://stowaway.byharsh.cv/watch?place=80&year=2000&group=insects), [Ask](https://stowaway.byharsh.cv/ask), [shortlist, CSV and printed briefing](https://stowaway.byharsh.cv/shortlist) |
| **Usefulness** (20) | [The problem and who it's for](README.md#use-case-the-problem-and-who-its-for), [with the graph and without it](README.md#with-the-graph-and-without-it), [read with care](README.md#read-with-care) | [Today's lists checked against GBIF](https://stowaway.byharsh.cv/watch?place=67&year=2023&group=all), [limits](https://stowaway.byharsh.cv/docs/limits) |
| **Documentation and reproducibility** (15) | This page, [Run it yourself](README.md#setup-and-run), [`docs/PREREG.md`](docs/PREREG.md) (hashed before the test ran), [`results/`](results), [`docs/DECISIONS.md`](docs/DECISIONS.md), [`AGENTS.md`](AGENTS.md) | [Docs](https://stowaway.byharsh.cv/docs/), [For judges](https://stowaway.byharsh.cv/judges), [llms.txt](https://stowaway.byharsh.cv/llms.txt) |
| **Creativity** (10) | A forecast graded like an experiment: [pre-registered](docs/PREREG.md), [sealed capsules](README.md#sealed-capsules) an agent can't see past, [sealed forecasts](results/FORECASTS.md) for 2024 to 2033, the agent's lookups [kept in the graph](README.md#toolcall-provenance-every-lookup-kept-in-the-graph) | [Pip](https://stowaway.byharsh.cv/dashboard), the guide for people who have never read a watch list; [the scorecard](https://stowaway.byharsh.cv/scorecard) |

## 5. LLM features: provider, models and your own key

| | |
| --- | --- |
| **Provider** | Anthropic, the Messages API with tool use ([`claude.ts`](apps/web/src/agent/claude.ts)) |
| **Models** | Claude Sonnet 5.5 (`claude-sonnet-5-5`, the default) and Claude Haiku 5.5 (`claude-haiku-5-5`) on the site's key; Claude Opus 5.5 (`claude-opus-5-5`) with your own key only. Ask Pip prefers Haiku 5.5 |
| **No key at all** | Pick **Built-in planner** under **Who answers** in the Ask page's question box. It calls the same 14 tools and writes the answer from their rows, with no model. It answers whenever no Claude is available, and it is the default then. The MCP server needs no key either: your MCP client's model does the asking |
| **Your own key** | On [the Ask page](https://stowaway.byharsh.cv/ask), pick a Claude model under **Who answers**, then use the side panel (*Who answers, and your shortlist*; on a phone it sits under the chat). When the site's key is set up, switch on **Use my own Anthropic key** first; when it isn't, the **Anthropic API key** field is already there. Paste the key (it starts `sk-ant-`). Switch on **Keep it until this tab closes** if Ask Pip should use it too |
| **Where your key goes** | From your browser straight to `api.anthropic.com`, never through the site. Usage is billed to your Anthropic account |
| **The site's key** | When the owner has set it, Claude answers with nothing to set up, through the site's one Claude route, `/api/claude` ([`worker/claude.ts`](apps/web/worker/claude.ts)), which sends only the site's own prompt and tools. On 9 December 2026 it wasn't set: `https://stowaway.byharsh.cv/api/claude` answered `{"available":false,"models":[]}`, so on the live site Claude needs your own key |
