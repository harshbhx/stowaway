# The agent test in three models, three runs each

11 December 2026. The [recorded agent test](../AGENT-EVAL.md) (9 December) ran once, in one model. This repeats it in **Claude Haiku 5.5, Sonnet 5.5 and Opus 5.5**, each question **three times**, with the [placebo control](../placebo-2026-12-10/AGENT-EVAL.md) as a fourth arm, and then once more with all 14 of the site's tools. Same 24 questions, same grading, same harness; runs on GitHub Actions, $17.03 in all.

**Every model answered all 72 question-runs with STOWAWAY's graph tools. With the same records as flat tables, or with the graph's routes shuffled, every model answered 45 of 72; with no tools, 9 or 10.** The graph's lead does not depend on the model, and it did not wobble across runs.

| Model | Graph tools (13) | Flat tables | Placebo: routes shuffled | No tools | Cost | Every answer |
| --- | --- | --- | --- | --- | --- | --- |
| Claude Haiku 5.5 | **72/72** | 45/72 | 45/72 | 10/72 | $0.28 | [report](claude-haiku-5-5/AGENT-EVAL.md) |
| Claude Sonnet 5.5 | **72/72** | 45/72 | 45/72 | 9/72 | $3.97 | [report](claude-sonnet-5-5/AGENT-EVAL.md) |
| Claude Opus 5.5 | **72/72** | 45/72 | 45/72 | 9/72 | $8.43 | [report](claude-opus-5-5/AGENT-EVAL.md) |

Each cell counts 24 questions × 3 runs. The 27 misses of the flat and placebo arms are the same 9 route-model questions (watch lists, where a species goes next, routes in, a what-if) in every model and every run; every question about the records themselves passed in both. So, as in the recorded run and the placebo run, the forecast answers come from the routes learned in the Relate graph, not from having tool-shaped data or from the model's own knowledge.

## With all 14 tools

The recorded test offered 13 tools, because route chains (`how_it_could_get_here`) came to the site after it ran; the default still does, so re-runs compare like with like. `--tools all` (added for this run) offers every tool:

| Model | Graph tools (14) | Placebo: routes shuffled | Cost | Every answer |
| --- | --- | --- | --- | --- |
| Claude Haiku 5.5 | **72/72** | 45/72 | $0.11 | [report](claude-haiku-5-5-all-tools/AGENT-EVAL.md) |
| Claude Sonnet 5.5 | **72/72** | 45/72 | $1.25 | [report](claude-sonnet-5-5-all-tools/AGENT-EVAL.md) |
| Claude Opus 5.5 | **72/72** | 45/72 | $3.00 | [report](claude-opus-5-5-all-tools/AGENT-EVAL.md) |

Adding the 14th tool changed nothing.

## Read it with its limits

- We wrote the questions and the grading, and on the forecast questions the gold answer is STOWAWAY's own ranking: they test whether an agent can use the routes, not whether the routes are right. Whether the routes are right is what the [registered back-test](../../docs/PREREG.md) measures.
- The pass/fail grading is automatic and identical for every arm and model; each report lists every answer, its grade and its cost, and `agent-eval.transcripts.json` beside it has every message.
- Runs: commit `5aa5b35` (13 tools) and `5064d9d` (all tools), graph SHA-256 `1e552f53967e`, max_tokens 4096, prices as of 2026-11-03.

Re-run any of them on your own key, from `apps/web`:

```
node --experimental-strip-types scripts/agent-eval.mts --model claude-haiku-5-5 --arms graph,flat,none,placebo --reps 3 --out ../../results/my-run
node --experimental-strip-types scripts/agent-eval.mts --model claude-opus-5-5 --arms graph,placebo --reps 3 --tools all --out ../../results/my-run-all-tools
```
