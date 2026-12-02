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

- [ ] A grid over the carried-over settings (smoothing, old-source weight, recency window) and routes per place reports the pass rule for every cell
- [ ] Bootstrap intervals over places for hits per 100 and for both ratios, 1990 and 2000
- [ ] A placebo that shuffles route targets, and ablations without recency weights and without group-specific routes
- [ ] `results/ROBUSTNESS.md` and `results/robustness.json`, a section on the Scorecard page and a docs page
- [ ] Everything labelled exploratory: it was defined after the registered test

Red-team finding: B1, B2, B3, B4 in [docs/REDTEAM.md](../REDTEAM.md).
