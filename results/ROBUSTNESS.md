# Robustness

These checks were defined **after** the registered test ran, so they are exploratory, not pre-registered. They exist because three model settings were carried over from a prototype that had seen the test years ([PREREG.md](../docs/PREREG.md) says which). If the result only held at those settings, it would not be worth much.

All numbers are hits per 100 picks, averaged over places, for the 1990 and 2000 test years. Run `stowaway robustness` to reproduce (seed 20261203).

## 1. Does the pass depend on the carried-over settings?

No. We re-ran the test at every combination of smoothing (5, 10, 20, 40, 80), old-source weight (0.0, 0.15, 0.3, 0.6, 1.0) and recency window (10, 20, 30 years): 75 settings. **75 of 75 pass the registered rule.**

| Test year | Registered: graph ÷ size | Worst of the grid | Registered: graph ÷ neighbour | Worst of the grid |
| --- | --- | --- | --- | --- |
| 1990 | 2.36 | 1.79 (need 1.5) | 2.08 | 1.58 (need 1.25) |
| 2000 | 2.68 | 1.98 (need 1.5) | 1.95 | 1.45 (need 1.25) |

Routes kept per place (tuned on 1980 only):

| Routes kept | 1990 | 2000 | Passes |
| --- | --- | --- | --- |
| 10 | 6.87 | 4.73 | yes |
| 20 | 7.40 | 5.00 | yes |
| 40 (registered) | 8.17 | 5.53 | yes |
| 80 | 8.10 | 5.17 | yes |
| all | 8.17 | 5.43 | yes |

## 2. How uncertain are the headline ratios?

We resampled the 30 places with replacement 10,000 times. Intervals are the middle 95%.

| Test year | Graph | Size rule | Neighbour rule | Graph ÷ size | Graph ÷ neighbour |
| --- | --- | --- | --- | --- | --- |
| 1990 | 8.17 (6.30 to 10.13) | 3.47 (2.73 to 4.27) | 3.93 (2.83 to 5.17) | 2.36 (1.78 to 3.10) | 2.08 (1.56 to 2.90) |
| 2000 | 5.53 (3.73 to 7.53) | 2.07 (1.17 to 3.17) | 2.83 (1.93 to 3.90) | 2.68 (1.83 to 4.40) | 1.95 (1.33 to 2.92) |

Place by place:

| Test year | Graph beats size rule | Graph beats neighbour rule |
| --- | --- | --- |
| 1990 | 23 places, loses in 4, ties in 3 (sign test p = 0.0002) | 22 places, loses in 5, ties in 3 (sign test p = 0.0008) |
| 2000 | 20 places, loses in 4, ties in 6 (sign test p = 0.0008) | 19 places, loses in 8, ties in 3 (sign test p = 0.0261) |

The intervals are wide because 30 places is a small sample, and the lower end of the 2000 graph ÷ neighbour interval (1.33) sits close to the 1.25 bar. The direction is consistent; the exact size of the gain is not pinned down.

## 3. Would any set of routes do as well?

No. We kept every route's strength but pointed it from a random place, 200 times.

| Test year | Real routes | Shuffled routes, average | Best of the shuffles | Neighbour rule | Size rule |
| --- | --- | --- | --- | --- | --- |
| 1990 | **8.17** | 3.96 | 4.80 | 3.93 | 3.47 |
| 2000 | **5.53** | 2.67 | 3.53 | 2.83 | 2.07 |

Shuffled routes fall to the level of the simple rules. The gain comes from which place is connected to which.

## 4. Which parts of the model earn their place?

| Variant | 1990 | 2000 |
| --- | --- | --- |
| Full model (registered) | 8.17 | 5.53 |
| No recency: old and new sources count the same | 7.40 | 4.73 |
| One set of routes for all species groups | 7.00 | 5.17 |
| No pruning: every route kept | 8.17 | 5.43 |
| No smoothing of small samples | 7.73 | 4.63 |
| Same strength on every kept route | 7.67 | 5.33 |
| Neighbour rule | 3.93 | 2.83 |
| Size rule | 3.47 | 2.07 |

Each part helps a little and none is essential. The honest reading of the second-last model row: giving every kept route the same strength costs little, so most of the signal is in *which* routes exist, not in their exact strengths.

## 5. Is it only the 30 best-recorded places?

The registered test scores the 30 places with the most records. Scoring more places lowers every method's hit rate (less data, fewer arrivals) and leaves the ratios above the registered bars.

| Test year | Places scored | Graph | Size rule | Neighbour rule | Graph ÷ size | Graph ÷ neighbour |
| --- | --- | --- | --- | --- | --- | --- |
| 1990 | 30 (registered) | 8.17 | 3.47 | 3.93 | 2.36 | 2.08 |
| 1990 | 57 | 6.93 | 3.28 | 3.81 | 2.11 | 1.82 |
| 1990 | 85 | 6.08 | 2.99 | 3.40 | 2.04 | 1.79 |
| 1990 | 114 | 5.50 | 2.61 | 3.32 | 2.10 | 1.65 |
| 2000 | 30 (registered) | 5.53 | 2.07 | 2.83 | 2.68 | 1.95 |
| 2000 | 55 | 4.60 | 1.58 | 2.15 | 2.91 | 2.14 |
| 2000 | 77 | 4.08 | 1.49 | 2.09 | 2.73 | 1.95 |
| 2000 | 105 | 3.87 | 1.52 | 2.35 | 2.54 | 1.64 |

## 6. Does it depend on how long the list is?

| Test year | List length | Graph | Size rule | Neighbour rule |
| --- | --- | --- | --- | --- |
| 1990 | top 10 | 12.00 | 8.67 | 5.00 |
| 1990 | top 20 | 13.50 | 6.17 | 5.17 |
| 1990 | top 50 | 10.33 | 3.93 | 4.20 |
| 1990 | top 100 (registered) | 8.17 | 3.47 | 3.93 |
| 1990 | top 200 | 6.07 | 3.12 | 3.67 |
| 2000 | top 10 | 6.67 | 1.67 | 4.33 |
| 2000 | top 20 | 6.00 | 2.33 | 3.50 |
| 2000 | top 50 | 6.27 | 2.07 | 2.87 |
| 2000 | top 100 (registered) | 5.53 | 2.07 | 2.83 |
| 2000 | top 200 | 4.53 | 2.00 | 2.60 |

## 7. Where does it work, and where not?

| Test year | Continent | Places | Graph | Size rule | Neighbour rule |
| --- | --- | --- | --- | --- | --- |
| 1990 | Africa | 2 | 2.00 | 4.50 | 1.50 |
| 1990 | Asia | 4 | 6.25 | 4.00 | 4.00 |
| 1990 | Europe | 17 | 10.53 | 3.18 | 4.24 |
| 1990 | North America | 3 | 5.00 | 2.33 | 1.67 |
| 1990 | Oceania | 3 | 6.33 | 5.00 | 6.33 |
| 1990 | South America | 1 | 3.00 | 3.00 | 3.00 |
| 2000 | Africa | 2 | 0.50 | 2.00 | 4.50 |
| 2000 | Asia | 4 | 5.50 | 4.00 | 4.75 |
| 2000 | Europe | 17 | 7.35 | 2.12 | 2.82 |
| 2000 | North America | 3 | 2.67 | 0.67 | 0.33 |
| 2000 | Oceania | 3 | 2.00 | 0.33 | 1.67 |
| 2000 | South America | 1 | 4.00 | 3.00 | 3.00 |

**This is the weakest point.** 17 of the 30 scored places are in Europe, where records are densest and the graph does best. In the two African places the graph loses to a simple rule in both years. Outside Europe the sample is too small to claim much either way. Treat a watch list for a thinly recorded place with more caution.

## 8. Does the native flag favour the graph?

| Test year | | Graph | Size rule | Neighbour rule |
| --- | --- | --- | --- | --- |
| 1990 | With the flag (registered) | 8.17 | 3.47 | 3.93 |
| 1990 | Without it | 8.10 | 2.93 | 3.93 |
| 2000 | With the flag (registered) | 5.53 | 2.07 | 2.83 |
| 2000 | Without it | 5.53 | 2.03 | 2.83 |

No. Removing flagged species barely moves the graph and helps the size rule slightly.

## 9. The model turned around: one species, which places next?

The Species page asks the reverse question, which was never part of the registered test. For every species with three or more arrivals in the window, we took the top 20 places and counted the share of the hits a top 20 could hold.

| Test year | Species | Route graph | Places whose neighbours have it | Busiest places |
| --- | --- | --- | --- | --- |
| 1990 | 309 | 52% | 46% | 45% |
| 2000 | 217 | 46% | 46% | 39% |

**Turned around, the graph is only a little better than a simple rule, and in 2000 it is no better.** Routes are pruned to the 40 strongest into each place, which suits a watch list for one place and loses detail for one species across all places. The Species page says so.
