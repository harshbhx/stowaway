---
number: 21
title: "Draw the Relate graph, and choose type with a reason"
labels: [feature,design,site,relate]
branch: feat/021-graph-and-type
finding: "D18 to D21"
---

## Problem

The site never shows the Relate graph itself, only lists and maps made from it. And the type reads as chosen from a trend list rather than for this product.

## Done when

- [x] A live view of the graph behind a watch list: species, the places they are recorded in, the routes into the target, drawn as the query's own pattern
- [x] It is on the landing page, behind a Board/Graph switch on every watch list, and on the engine page for any place, year and group
- [x] A schema diagram on the engine page with counts computed by Relate in the tab
- [x] A type system of two families, each with a reason tied to the subject, used everywhere: site, docs, logo, social card, GIFs
- [x] Every page passes axe in dark and light; a browser test covers the graph view

Red-team finding: D18 to D21 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

GraphView and SchemaView are about 250 lines of SVG with no new dependency. Fonts went from about 265 kB to 136 kB. 70 unit tests and 27 browser tests pass.
