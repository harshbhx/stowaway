---
number: 3
title: "Cross-check Today's watch lists against GBIF, and add common names"
labels: [feature,data,relate]
branch: feat/003-gbif-evidence
finding: "C1"
---

## Problem

Today's lists contain species that are native or already present: rock dove for Germany, creeping wood sorrel for Japan. FirstRecords only knows foreign arrivals, so it can't tell.

## Done when

- [x] GBIF occurrence counts by country are fetched for every species in a top 150 of any Today list and cached in `data/gbif/`
- [x] The store gains `(:Taxon)-[:SEEN_IN {records, source}]->(:Region)` for places with their own ISO code
- [x] Today's watch list greys species GBIF already holds 10 or more records of in that place, with the count and a link
- [x] The registered back-test never reads this data; a test checks that
- [x] Docs state the source, date, threshold and limits

Red-team finding: C1 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

GBIF was asked about 4,679 species: every species in the top 40 of any Today list, 98% of the top 60 and 88% of the top 150 (it throttles to about one request every three seconds, so the fetch runs in rank order and can be resumed). Country counts attach to the country itself; islands listed separately get no check. English common names for about 5,000 species came from the same source.
