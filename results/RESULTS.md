# Results: PASS

Pre-registered in [`docs/PREREG.md`](../docs/PREREG.md) (SHA-256 `51413d7602249e6d3aa418c7303dd6fcfb7b3fa35a52a8e370cd4d238509311c`). Rule: graph >= 1.5x size rule and >= 1.25x neighbour rule in hits per 100 picks, in both [1990, 2000].

Hits per 100 picks: of each place's top 100 candidates, how many were first recorded there in the next ten years, averaged over the 30 places with the most records up to that year.

| Capsule | Role | Arrivals | Graph, in Relate | Graph, numpy twin | Size rule | Neighbour rule | Chance | Graph AUC | Size AUC | Neighbour AUC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1980 | tune | 1,785 | **6.50** | 6.50 | 2.73 | 3.83 | 0.36 | 0.789 | 0.750 | 0.798 |
| 1990 | test | 2,413 | **8.17** | 8.17 | 3.47 | 3.93 | 0.44 | 0.800 | 0.757 | 0.797 |
| 2000 | test | 2,118 | **5.53** | 5.53 | 2.07 | 2.83 | 0.34 | 0.766 | 0.733 | 0.770 |
| 2010 | partial | 666 | **2.58** | 2.58 | 0.73 | 1.00 | 0.12 | 0.814 | 0.762 | 0.796 |

## The pass rule, year by year

| Year | Graph | Size rule | Graph ÷ size (need 1.5) | Neighbour rule | Graph ÷ neighbour (need 1.25) |
| --- | --- | --- | --- | --- | --- |
| 1990 | 8.17 | 3.47 | 2.36 ✓ | 3.93 | 2.08 ✓ |
| 2000 | 5.53 | 2.07 | 2.68 ✓ | 2.83 | 1.95 ✓ |

## By species group (numpy twin, hits per 100 picks)

| Capsule | Group | Graph | Size rule | Neighbour rule | Places |
| --- | --- | --- | --- | --- | --- |
| 1980 | plants | 3.92 | 2.96 | 3.54 | 26 |
| 1980 | insects | 4.00 | 2.95 | 3.32 | 22 |
| 1980 | other | 5.20 | 3.92 | 4.48 | 25 |
| 1990 | plants | 4.44 | 2.96 | 3.19 | 27 |
| 1990 | insects | 5.87 | 3.96 | 4.39 | 23 |
| 1990 | other | 5.48 | 4.52 | 5.11 | 27 |
| 2000 | plants | 2.55 | 1.66 | 2.28 | 29 |
| 2000 | insects | 4.29 | 3.24 | 3.48 | 21 |
| 2000 | other | 4.72 | 3.76 | 4.32 | 25 |
| 2010 | plants | 1.57 | 1.21 | 1.79 | 14 |
| 2010 | insects | 3.91 | 2.45 | 2.36 | 11 |
| 2010 | other | 3.92 | 0.85 | 2.31 | 13 |

## Relate

| Capsule | Median watch-list query (ms) | Top-100 overlap with numpy twin |
| --- | --- | --- |
| 1980 | 626 | 100.0% |
| 1990 | 660 | 100.0% |
| 2000 | 402 | 100.0% |
| 2010 | 1029 | 100.0% |

## Reading this honestly

- Within one species group the gain is smaller than overall: often 1.1 to 1.5 times the neighbour rule, and in 2010 plants the neighbour rule wins. Part of the overall gain comes from routes learning which kinds of species each place tends to receive.
- Most picks still miss: a first record needs a species to arrive, establish and be noticed and published.
- 2010 is partial: records after 2010 are thin, so its arrivals are undercounted for every method.
- The native flag is a rule of thumb; species native to a place but recorded as foreign elsewhere in its sub-region (the rock dove in Britain) can still appear as candidates, for every method alike.
- AUC ranks the whole candidate list; the pre-registered metric is the top of the list, which is what a watch list is for.
