# Arrivals test: tables of every run

Generated from 4 run file(s) by `node --experimental-strip-types scripts/arrivals-eval.mts --report ../../results/arrivals-2026-12-11`.

### claude-haiku-5-5

3 runs per place and arm (`claude-haiku-5-5/arrivals-eval.json`); $1.02 in all. With several runs, a place's hits are the mean over its runs before the bootstrap.

| Arm | Hits per 100 picks (top 100) | 95% CI over places | Hits per 100 in the first 20 | Places · picks graded | Unknown / already-there picks | Overlap with STOWAWAY's list | Tool calls per place | Tokens in / out | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| graph: 7 Relate/Cypher tools on the coded graph to 2000 | **5.57** (501 hits) | 3.83–7.53 | 6.00 (4.00–8.17) | 30 · 9,000 | 0 / 0 | 100% | 2.1 | 1.24M / 100.1k | $0.144 |
| flat: the same coded records as tables, one filter tool | **4.34** (391 hits) | 3.34–5.44 | 8.94 (6.39–11.78) | 30 · 9,000 | 0 / 144 | 21% | 8.4 | 7.79M / 803.4k | $0.687 |
| placebo: the same 7 tools, routes from random places | **2.40** (216 hits) | 1.60–3.47 | 2.83 (1.50–4.50) | 30 · 9,000 | 0 / 0 | 23% | 2.1 | 1.24M / 105.4k | $0.143 |
| none: no tools | **0.00** (0 hits) | 0.00–0.00 | 0.00 (0.00–0.00) | 30 · 9,000 | 8800 / 0 | 0% | 0.0 | 51.9k / 73.8k | $0.043 |

| Difference (hits per 100 picks, top 100) | Places | Difference | 95% CI (paired bootstrap over places) |
| --- | --- | --- | --- |
| graph − flat | 30 | **+1.22** | -0.20–+2.72 |
| graph − placebo | 30 | **+3.17** | +1.73–+4.70 |
| graph − none | 30 | **+5.57** | +3.83–+7.53 |
| flat − none | 30 | **+4.34** | +3.34–+5.43 |
| placebo − flat | 30 | **-1.94** | -2.80–-1.08 |
| graph − STOWAWAY's list (recomputed) | 30 | **0.00** | 0.00–0.00 |

### claude-opus-5-5

1 run per place and arm (`claude-opus-5-5/arrivals-eval.json`); $15.62 in all. With several runs, a place's hits are the mean over its runs before the bootstrap.

| Arm | Hits per 100 picks (top 100) | 95% CI over places | Hits per 100 in the first 20 | Places · picks graded | Unknown / already-there picks | Overlap with STOWAWAY's list | Tool calls per place | Tokens in / out | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| graph: 7 Relate/Cypher tools on the coded graph to 2000 | **5.67** (170 hits) | 4.10–7.40 | 6.50 (4.33–8.83) | 30 · 3,000 | 0 / 0 | 84% | 5.4 | 1.41M / 62.5k | $3.43 |
| flat: the same coded records as tables, one filter tool | **4.27** (128 hits) | 2.97–5.63 | 7.67 (4.83–10.67) | 30 · 3,000 | 0 / 0 | 20% | 11.6 | 3.22M / 202.9k | $7.52 |
| placebo: the same 7 tools, routes from random places | **3.93** (118 hits) | 2.97–5.00 | 5.00 (2.83–7.50) | 30 · 3,000 | 0 / 0 | 33% | 6.8 | 2.07M / 84.0k | $4.23 |
| none: no tools | **0.00** (0 hits) | 0.00–0.00 | 0.00 (0.00–0.00) | 30 · 3,000 | 3000 / 0 | 0% | 0.0 | 17.3k / 18.0k | $0.445 |

| Difference (hits per 100 picks, top 100) | Places | Difference | 95% CI (paired bootstrap over places) |
| --- | --- | --- | --- |
| graph − flat | 30 | **+1.40** | +0.03–+2.97 |
| graph − placebo | 30 | **+1.73** | +0.47–+3.10 |
| graph − none | 30 | **+5.67** | +4.10–+7.43 |
| flat − none | 30 | **+4.27** | +2.97–+5.67 |
| placebo − flat | 30 | **-0.33** | -1.67–+1.07 |
| graph − STOWAWAY's list (recomputed) | 30 | **+0.10** | -0.40–+0.67 |

### claude-sonnet-5-5

3 runs per place and arm (`claude-sonnet-5-5-reps-2-3/arrivals-eval.json`, `claude-sonnet-5-5/arrivals-eval.json`); $18.80 in all. With several runs, a place's hits are the mean over its runs before the bootstrap.

| Arm | Hits per 100 picks (top 100) | 95% CI over places | Hits per 100 in the first 20 | Places · picks graded | Unknown / already-there picks | Overlap with STOWAWAY's list | Tool calls per place | Tokens in / out | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| graph: 7 Relate/Cypher tools on the coded graph to 2000 | **5.59** (503 hits) | 3.87–7.57 | 6.00 (4.00–8.17) | 30 · 9,000 | 0 / 0 | 95% | 3.9 | 2.22M / 104.9k | $3.54 |
| flat: the same coded records as tables, one filter tool | **4.72** (425 hits) | 3.59–5.88 | 8.61 (5.89–11.50) | 30 · 9,000 | 0 / 52 | 23% | 9.9 | 7.38M / 607.4k | $10.77 |
| placebo: the same 7 tools, routes from random places | **2.58** (232 hits) | 1.84–3.54 | 2.94 (1.50–4.61) | 30 · 9,000 | 0 / 0 | 24% | 4.1 | 2.34M / 121.5k | $3.82 |
| none: no tools | **0.00** (0 hits) | 0.00–0.00 | 0.00 (0.00–0.00) | 30 · 9,000 | 8981 / 1 | 0% | 0.0 | 51.9k / 54.4k | $0.674 |

| Difference (hits per 100 picks, top 100) | Places | Difference | 95% CI (paired bootstrap over places) |
| --- | --- | --- | --- |
| graph − flat | 30 | **+0.87** | -0.47–+2.29 |
| graph − placebo | 30 | **+3.01** | +1.63–+4.48 |
| graph − none | 30 | **+5.59** | +3.86–+7.54 |
| flat − none | 30 | **+4.72** | +3.58–+5.92 |
| placebo − flat | 30 | **-2.14** | -3.24–-0.99 |
| graph − STOWAWAY's list (recomputed) | 30 | **+0.02** | -0.07–+0.12 |
