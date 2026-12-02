---
number: 4
title: "Species page: where is this species likely to turn up next?"
labels: [feature,site,relate]
branch: feat/004-species-page
finding: "C2"
---

## Problem

The site answers 'what reaches my country' but not the reverse question an officer asks about a known pest: where is it heading?

## Done when

- [x] `queries/where_next.cypher` ranks places for one species and capsule, with the routes behind each
- [x] A Species page with full-text search, year rail, ranked places, a map and Reveal
- [x] Parity test covers the new query; docs and Engine page list it

Red-team finding: C2 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

The page works and is honest about being the weaker view: 52% against 46% for a neighbour count in 1990, level in 2000.
