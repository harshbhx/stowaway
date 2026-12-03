---
number: 19
title: "Design pass 4: the story map, header and footer, and the docs in the same port"
labels: [feature,design,site]
branch: feat/019-story-and-docs
finding: "D11 to D17"
---

## Problem

Version 3 still reads as average in places: the method is three paragraphs of text, the docs are a stock theme, the footer is small print and the Relate section is an icon grid.

## Done when

- [x] The landing page explains the model on one pinned map, step by step, with every number live from Relate
- [x] The Relate section shows each feature with what it does here and the file that does it
- [x] A sticky top bar that marks the open page, and a footer that leads to every page and every proof document
- [x] The docs site looks like the same product: sidebar, page titles, cards, tables, the animated lockup
- [x] Every page passes axe in dark and light

Red-team finding: D11 to D17 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

The story is about 200 lines with no new dependency. All 70 unit tests and 26 browser tests pass. axe caught two contrast problems on the first build (faded story text, the faint footer word); both fixed.
