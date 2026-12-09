# Ablation: which part of the model earns the result?

**Exploratory and post-hoc.** This was defined after the registered test ran. It is not part of the pre-registration and changes nothing in it: the registered test, its settings, [`docs/PREREG.md`](../docs/PREREG.md) and every hashed file in `results/` are untouched.

## Method

The registered back-test, unchanged: the graph as known at the end of 1990 and of 2000, the 30 places with the most records up to that year, each place's top 100, graded on the first records in the next ten years, hits per 100 picks averaged over places. In each row below one ingredient of the route model is removed and everything else is left as registered. The code reuses the registered model (`model.learn_routes`, `model.graph_score`) and the grading of [`robustness.py`](../pipeline/stowaway/robustness.py); only the removal is new. It uses the numpy twin, which gives the same top 100 as Relate. The first row reproduces the registered Relate numbers exactly, and the no-routes row reproduces the size rule exactly; the run stops if either does not.

Run `stowaway ablate` to reproduce. It took 7 seconds on a laptop, plus about 3 seconds to load the data (the numpy twin is fast; no download is needed once the data is in `data/raw/`).

## Result (hits per 100 picks)

| What was removed | 1990 | 2000 | Change vs full, 1990 | Change vs full, 2000 |
| --- | ---: | ---: | ---: | ---: |
| Nothing (the registered model) | 8.17 | 5.53 | n/a | n/a |
| All routes: every route set to zero, so only the size fallback is left (the size rule) | 3.47 | 2.07 | -4.70 (-58%) | -3.47 (-63%) |
| Which place a route comes from: each route's strength kept but pointed from a random place (the stored robustness result, average of 200 shuffles) | 3.96 | 2.67 | -4.21 (-52%) | -2.86 (-52%) |
| Combining routes: each species and place scored by its single strongest route, not by all routes together | 6.83 | 5.00 | -1.33 (-16%) | -0.53 (-10%) |
| The species group: one set of routes for plants, insects and the rest | 7.00 | 5.17 | -1.17 (-14%) | -0.37 (-7%) |
| Weighting by how long a species has been in the source place (old and new sources count the same) | 7.40 | 4.73 | -0.77 (-9%) | -0.80 (-14%) |
| Smoothing by record counts: small samples are not pulled towards the average | 7.73 | 4.63 | -0.43 (-5%) | -0.90 (-16%) |
| Route strengths: every kept route gets the same strength | 7.67 | 5.33 | -0.50 (-6%) | -0.20 (-4%) |
| Pruning: all routes kept, not the 40 strongest into each place | 8.17 | 5.43 | +0.00 (+0%) | -0.10 (-2%) |
| Recent learning: routes learned from the decade before the registered one | 6.77 | 5.57 | -1.40 (-17%) | +0.03 (+1%) |
| For scale: neighbour rule | 3.93 | 2.83 | | |

## Plain reading

- **The routes are the result.** With no routes the model is the size rule, 3.47 and 2.07, against 8.17 and 5.53 for the full model.
- **Which place a route comes from matters.** Keep every strength but point it from a random place and the score falls to 3.96 and 2.67, the level of the simple rules. The graph's connections, not the number of routes or their strengths, carry the gain.
- **Several routes together beat one.** Scoring by the single strongest route gives 6.83 and 5.00. Combining evidence from many source places is what the graph adds over a single link. (The model has one hop: a route is a direct link from one place to another. There is no multi-hop version to compare with, so this is the nearest ablation.)
- **The smaller parts each help a little.** Species group, recency, smoothing by record counts and route strengths each cost between about 0.2 and 1.2 hits per 100 when removed, in one year or both; none is essential, and removing pruning changes little.
- **Fresh learning helps in 1990, not clearly in 2000.** Routes learned from the decade before the registered one do worse in 1990 and the same in 2000, so the evidence for learning from the latest decade is mixed. The registered model already uses only the latest decade, so there is no 'latest decade only' row: this row tests the other direction.

## Caveats

- Post-hoc: these ablations were chosen after seeing the registered result, and the small differences (a few tenths) are within the noise of 30 places. Read the order of the large effects, not the second decimal.
- Ablations are one at a time. Removing two ingredients together was not run.
- Same 30 places per year as the registered test, 17 of them in Europe; see [ROBUSTNESS.md](ROBUSTNESS.md) for where the graph is weak.
- The shuffled row is read from `results/robustness.json` (the average of 200 shuffles), not re-run, so it is only as fresh as that file.
- Several of these variants also appear in the 'what each part adds' table of ROBUSTNESS.md; the numbers agree, and this table adds the no-routes, strongest-route and older-decade rows.
