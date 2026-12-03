---
number: 17
title: "Design system v3: the port of entry, and a mark that moves"
labels: [feature,design,site]
branch: feat/017-port-of-entry-design
finding: "D1 to D8"
---

## Problem

Version 2 is a competent dark dashboard that could belong to any product: one card style, a mono all-caps label over every heading, one accent. The logo doesn't move. Nothing on screen shows Relate working unless you open a query strip.

## Done when

- [x] The interface is a place, a container terminal: a scene with a sky, cranes and a quay; containers that carry the headline numbers; an arrivals board for every ranked list; charts that count in containers
- [x] The mark is animated as one loop that tells the product, defined once and exported as animated SVG, GIF, MP4 and the site's inline mark
- [x] Type has four voices (signage, reading, scientific names, code), all served from the site
- [x] Every colour has one job; species groups and chart series use container paints, with contrast tests for markings on each paint
- [x] One piece of motion per page, each tied to an event; nothing moves under reduced motion
- [x] The top bar shows every Relate query as it finishes
- [x] Every page passes axe in dark and light; no sideways scroll on a phone
- [x] DESIGN.md is rewritten for version 3 and credits every borrowed pattern

Red-team finding: D1 to D8 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

Six pages rebuilt on the same Astryx controls. Four motion patterns rewritten by hand from React Bits and beUI, about 200 lines in all. 70 unit tests (nine new, for paints and the scanner amber) and 26 browser tests pass. The cost: first-load JavaScript 325 kB gzipped, up from about 300, and about 135 kB more fonts.
