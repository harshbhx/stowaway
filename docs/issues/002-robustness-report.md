---
number: 2
title: "Robustness: sensitivity, uncertainty, placebo and ablations"
labels: [feature,evaluation]
branch: feat/002-robustness-report
finding: "B1, B2, B3, B4"
---

## Problem

Three model settings came from a prototype that had seen the test years, the headline ratios have no uncertainty, and nothing shows that the routes matter more than chance.

## Done when

- [x] A grid over the carried-over settings (smoothing, old-source weight, recency window) and routes per place reports the pass rule for every cell
- [x] Bootstrap intervals over places for hits per 100 and for both ratios, 1990 and 2000
- [x] A placebo that shuffles route targets, and ablations without recency weights and without group-specific routes
- [x] `results/ROBUSTNESS.md` and `results/robustness.json`, a section on the Scorecard page and a docs page
- [x] Everything labelled exploratory: it was defined after the registered test

Red-team finding: B1, B2, B3, B4 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

75 of 75 settings pass. Shuffled routes fall to the level of the simple rules. The work also surfaced a new limit (finding B8): the scored places are mostly European and the graph loses in the two African ones.
