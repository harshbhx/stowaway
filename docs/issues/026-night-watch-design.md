---
number: 26
title: "Design system version 4, Night watch: Linear's discipline, the dotted globe, every page and the docs rebuilt"
labels: [design,docs,accessibility]
branch: design/026-night-watch
finding: "Harsh's review, 4 Dec"
---

## Problem

Harsh didn't like version 3: the container-terminal theme (painted boxes, cranes, split-flap boards, red stamps) competed with the list, which is the product, and the colours and type read as a theme rather than a tool. He asked for colours and design taken from the best brands, through getdesign.md.

## Done when

- [x] Design references read from getdesign.md: Linear (the base), Vercel, Raycast, Stripe and Apple
- [x] New tokens in `brand/tools/build_brand.py`: canvas and surface ladder, hairlines, four text tiers, one lavender accent, green for outcomes, yellow for caution, Linear's label colours
- [x] New type: Inter with its optical-size axis, Geist Mono for code only, self-hosted
- [x] Brand kit regenerated: mark, lockups, favicons, app icon, social card (with the globe), the mark loop and the outcome GIF
- [x] Astryx theme rebuilt; every contrast pair measured in both modes
- [x] A dotted globe (`ui/Globe.tsx`) that turns to the visitor's country and draws the routes from its live list
- [x] Landing rebuilt: question and globe in the first screen, the live list in a product frame, proof, the story, Ask, the graph, tiles, the Relate ledger
- [x] Every page restyled: watch list, species, routes, scorecard, engine, Ask, not found; the docs site themed to match
- [x] Unit tests, the browser suite with axe in both modes, and screenshots on desktop and phone
