---
number: 1
title: "Learn routes inside Relate, not in numpy"
labels: [feature,relate,model]
branch: feat/001-learn-routes-in-relate
finding: "A1"
---

## Problem

Route strengths are counted in numpy and only stored in Relate. A judge who builds Relate will say the graph is storage, not the model.

## Done when

- [ ] Route learning is written as Cypher in `queries/learn/` and runs on any store that holds first records
- [ ] Stores and sealed capsules are built with it; each capsule learns from its own records only
- [ ] A test shows capsule routes equal the full store's routes for the same year
- [ ] The numpy twin learns the same routes (same pairs and counts, strengths within 0.000001)
- [ ] The registered back-test numbers do not change

Red-team finding: A1 in [docs/REDTEAM.md](../REDTEAM.md).
