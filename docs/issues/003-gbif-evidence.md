---
number: 3
title: "Cross-check Today's watch lists against GBIF occurrence records"
labels: [feature,data,relate]
branch: feat/003-gbif-evidence
finding: "C1"
---

## Problem

Today's lists contain species that are native or already present: rock dove for Germany, creeping wood sorrel for Japan. FirstRecords only knows foreign arrivals, so it can't tell.

## Done when

- [ ] GBIF occurrence counts by country are fetched for every species in a top 150 of any Today list and cached in `data/gbif/`
- [ ] The store gains `(:Taxon)-[:SEEN_IN {records, source}]->(:Region)` for places with their own ISO code
- [ ] Today's watch list greys species GBIF already holds 10 or more records of in that place, with the count and a link
- [ ] The registered back-test never reads this data; a test checks that
- [ ] Docs state the source, date, threshold and limits

Red-team finding: C1 in [docs/REDTEAM.md](../REDTEAM.md).
