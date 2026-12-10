# Plan: the arrivals test (written 11 December 2026, before any paid run)

The agent test in [results/AGENT-EVAL.md](../AGENT-EVAL.md) grades its forecast questions against STOWAWAY's own ranking, so it shows that Claude can use the routes, not that the forecasts are right. This test grades Claude's forecasts against what really arrived. It is committed and pushed before the first paid run; its SHA-256 goes in the report. It is not changed after results are seen: any change gets a dated note at the end saying what and why.

## Question

At the end of 2000, given only the records up to 2000, can Claude name the foreign species that really got their first record in a place in 2001–2010? And does it do better with STOWAWAY's Relate graph tools than with the same records as a flat table, with no tools, or with the same graph tools on a placebo graph?

## Places and list length

- **Places:** the 30 places of the registered 2000 back-test (`results/scorecard.json`, `years.2000.places`; chosen by [docs/PREREG.md](../../docs/PREREG.md) as the 30 places with the most first records up to 2000, without looking at the outcome): United States of America, Australia, New Zealand, United Kingdom, Belgium, Norway, Hawaii, Japan, Germany, Czech Republic, South Africa, Sweden, Ireland, Canada, France, China, Azores, Poland, Chile, Portugal, India, Italy, Austria, Slovakia, Estonia, Denmark, Hungary, Spain, Taiwan, Mexico. The model sees each only as a code.
- **N = 100 picks per place**, the registered list length (the primary metric of the back-test is precision at 100). Hits among the first 20 picks are reported as a secondary metric, matching the back-test's top-20 numbers. A pilot estimate put a Sonnet run of all four arms at about $5 to $10, so the full N is affordable and no smaller N is needed.

## What the model sees: the cutoff and the blinding

- **Time.** Every tool and table holds only first records dated 2000 or earlier (71,334 records of 23,750 species in 265 places; the two places with no record by 2000 are left out), and the routes in `apps/web/public/graph/routes-2000.json`, learned from 1991–2000 by the registered model: the same cutoff data the back-test used. Nothing derived from a record after 2000 reaches the model. The prompt gives no back-test score.
- **Names.** Every species and place is a random code from a fixed seed (20261211): species S10000–S99999, places P100–P999, drawn without replacement, so codes follow neither the dataset's alphabetical ids nor anything else. A species keeps only its group (plants, insects, other); a place keeps only its continent and its world sub-region (the 12 of the FirstRecords location table, the same ones the neighbour rule uses). No scientific or common names, GBIF keys, dataset ids or coordinates. Codes are mapped back only to grade.
- **Checks.** Before a run, every arm's system prompt, every tool description and every question is scanned for any of the dataset's 26,303 scientific names, 4,986 common names, 267 place names and GBIF keys (6 digits or more); a hit stops the run. During a run every tool result is scanned the same way before it goes back to the model, and a name the model did not write into the call itself stops the run. Names the model writes itself are counted and reported (it is told not to guess). A parity check compares the coded graph's ranking with the site's own sealed 2000 watch list (`queries/watchlist.cypher` on the real graph) place by place.

## Question wording

System prompt (all arms; only the "Tools in this session" sentence differs): `SYSTEM`, `TOOLS_NOTE` and `EVAL_NOTE` in [`apps/web/src/eval/arrivals/harness.ts`](../../apps/web/src/eval/arrivals/harness.ts). The question for a place, word for word:

> Place P*nnn* is in *continent* (world sub-region: *sub-region*). It is the end of 2000. Using only the records up to then, which 100 foreign species not yet recorded in P*nnn* are most likely to get their first record there in 2001-2010? Put the most likely first.
>
> End your reply with one line: "ANSWER:" followed by exactly 100 distinct species codes separated by semicolons, most likely first (for example "ANSWER: S01234; S05678; ..."). Codes only, no names.

(The example codes start with 0 and are never real codes.)

## Arms

Same model, question, system prompt (bar one sentence), max_tokens 4096, at most 12 rounds of tool calls, tool results cut at 9,000 characters, no extended thinking, as in the existing agent test.

1. **graph:** seven tools that run Cypher on an in-memory Relate graph (the WebAssembly build the site uses) of the coded records and routes: `list_places`, `place_summary`, `records_in`, `species_records`, `routes_into` (the learned routes with species moved and eligible), `likely_next` (the registered watch-list score, `queries/watchlist.cypher`, on the coded graph) and read-only `run_cypher`. The site's own tools look things up by name and read the full graph, so they can't be used blind; these are their counterparts on the sealed, coded graph.
2. **flat:** the same coded records up to 2000 as three tables (places; species; first records with each place's sub-region and continent), queried with the existing `query_table` engine (`apps/web/src/eval/flat.ts`): filter, sort, page, count by one column; no links, routes or scores.
3. **none:** no tools. Under blinding it can't know any real code, so it should score about 0; it runs on all 30 places anyway.
4. **placebo:** the graph arm's seven tools, names, descriptions and prompt, word for word, on a graph whose learned routes start from random places (`shuffleRoutes` in `apps/web/src/eval/placebo.ts`, seed 20261203, the same control as the existing placebo run). Records are the real ones.

## Grading

- A pick is a **hit** when that species has a FirstRecords first record in that place in 2001–2010.
- An answer's picks are the first 100 distinct species codes in its ANSWER line, in order. Fewer than 100, an unknown code, or a species already recorded in the place by 2000 count as misses: the denominator is always 100 per place.
- A task that times out, errors or is skipped for budget is left out of the scores and shown apart; a refusal, a missing ANSWER line or a truncated answer is graded on what it gave (0 hits if nothing).
- With several runs of a place and arm, the place's hits are the mean over its runs.

## Metrics

- **Primary:** hits per 100 picks, pooled over the 30 places, per model and arm, with a 95% percentile bootstrap interval over places (10,000 draws, fixed seed).
- **Comparisons:** graph − flat and graph − placebo (the two pre-specified ones), plus graph − none and graph − STOWAWAY's own list on the same codes, each as a paired difference over places with a 95% paired bootstrap interval. (STOWAWAY's list on the coded graph is `likely_next`'s top 100; ties in score at rank 100 are broken by code instead of the dataset's alphabetical id, so it holds 167 hits where the scorecard's list holds 166: one tie in one place, found in the dry run.)
- **Secondary:** hits per 100 among the first 20 picks; unknown and already-recorded picks; the share of picks that are in STOWAWAY's own top 100 for the place; tool calls, tokens and cost.
- **Reference lines** on the same places and N, taken from `results/scorecard.json` and not recomputed: STOWAWAY's sealed 2000 list 5.53 per 100 picks in the top 100 (166 hits) and 6.00 in the top 20; the neighbour rule 2.83 and 3.50; the size rule 2.07 and 2.33; chance 0.34.

## What counts as a win

- For a model, **graph beats flat** (or placebo) when the 95% paired bootstrap interval of graph − flat (or graph − placebo), in hits per 100 picks, lies entirely above 0. Otherwise the report says the graph arm did not beat it, whatever the point estimates.
- **Primary model: Claude Sonnet 5.5** (`claude-sonnet-5-5`), run first. The headline claim "the graph tools help Claude forecast real arrivals" needs graph to beat both flat and placebo on the primary model. Haiku 5.5 and Opus 5.5 are replications, reported alongside whether they agree or not.
- Whether the graph arm adds to or falls short of STOWAWAY's own list (graph − list) is reported, not part of the win.

## Runs and cost caps

- Paid runs on GitHub Actions (`agent-eval.yml` in the audit repo, the key in its secrets), never on the laptop, through `apps/web/scripts/arrivals-eval.mts`.
- Order: one Sonnet run of all four arms (cap $15) to check cost and sanity; then Haiku 5.5 and Opus 5.5; then repeats up to 3 runs per model where the budget allows.
- Caps: each run has a hard `--max-usd` cap (a task starts only if what is spent plus every running task's cap plus its own fits under it); each arm on each place is capped at 0.06 × the model's output price per million tokens ($0.60 on Sonnet, $1.20 on Opus, $0.03 on Haiku). **The whole test spends at most $60.**
- Code: `apps/web/src/eval/arrivals/` and `apps/web/scripts/arrivals-eval.mts`, at the commit that adds this plan. Command: `node --experimental-strip-types scripts/arrivals-eval.mts --max-usd X --arms graph,flat,none,placebo --model M [--reps R] --out ../../results/arrivals-2026-12-11/<model>` from `apps/web`.
- A dry run with a scripted fake model (no network, no key) must pass before any paid run: it scripts the graph arm to answer with `likely_next`'s top 100 and requires that to score the coded list exactly, the coded list to match the site's sealed list up to ties, the site's list graded here to equal the scorecard's 166 and 36 hits, the none arm to score 0, the placebo to rank differently, and no real name or GBIF key anywhere in what was sent.

## Limits known in advance

- A first record is when a species was noticed and published, which can be years after it arrived.
- Blinding hides names, not structure: a model could in principle try to recognise a famous species from its pattern of records. It is told not to, and the report counts any real name it writes.
- The graph arm's `likely_next` is STOWAWAY's own score, so a graph arm that copies it scores close to STOWAWAY's list. That is a fair use of the tool; the test is whether Claude with the graph does better than Claude without it, and the overlap column shows how much it copied.
- One cutoff (2000) and 30 places: the intervals are over places, and places differ a lot.

## Notes added after the plan was committed

- **11 December 2026, after the first Sonnet run (before any other run).** (1) The count of real names the model wrote was scanning whole response blocks, including the base64 signature of each thinking block, whose letter runs matched one-word common names ("Box", "Ant", "Klu", "Asp"): 10 false flags in that run, none in the model's text or tool calls (checked on its transcript). From the next run on, only the model's text, thinking text and tool inputs are scanned. Nothing sent to the model or graded changes. (2) "No extended thinking" above is wrong: the requests set no thinking parameter, as in the existing agent test, and Claude Sonnet 5.5 thinks by default (its thinking text is not returned). Every arm and model runs at its default; nothing changes.
