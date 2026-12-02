---
number: 5
title: "Take a list away: CSV export, share link, GBIF links, finer groups"
labels: [feature,site]
branch: feat/005-export-share-links
finding: "C3, C4, C6"
---

## Problem

A watch list can't leave the page, a species name leads nowhere, and three coarse groups hide the groups officers work in.

## Done when

- [x] Download the current list as CSV with scores, routes and data credits
- [x] Copy a link that reopens the same place, year and group
- [x] Each species links to its GBIF page
- [x] Filter by the dataset's finer groups (birds, fishes, fungi, molluscs and so on) as well as the three route groups

Red-team finding: C3, C4, C6 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

CSV with credits, a share link that can carry the reveal, GBIF and Species links on every species, and a filter for the dataset's 20 groups.
