---
number: 26
title: "Night watch: a real product for non-technical users, an app with a sidebar and a real map, a judges' page, and design system version 4"
labels: [design,docs,accessibility]
branch: design/026-night-watch
finding: "Harsh's review, 4 Dec"
---

## Problem

Harsh reviewed it twice. First the look: he didn't like version 3: the container-terminal theme (painted boxes, cranes, split-flap boards, red stamps) competed with the list, which is the product, and the colours and type read as a theme rather than a tool. He asked for colours and design taken from the best brands, through getdesign.md. Then the experience: STOWAWAY is for non-technical users, so it should keep them focused, with separate pages for judges, a proper app with a sidebar, everything shown on a real map, a clean centred header, a dashboard, good loading states everywhere, and docs with the architecture in detail.

## Done when

- [x] Design references read from getdesign.md: Linear (the base), Vercel, Raycast, Stripe and Apple
- [x] New tokens in `brand/tools/build_brand.py`: canvas and surface ladder, hairlines, four text tiers, one lavender accent, green for outcomes, yellow for caution, Linear's label colours
- [x] New type: Inter with its optical-size axis, Geist Mono for code only, self-hosted
- [x] Brand kit regenerated: mark, lockups, favicons, app icon, social card (with the globe), the mark loop and the outcome GIF
- [x] Astryx theme rebuilt; every contrast pair measured in both modes
- [x] A dotted globe (`ui/Globe.tsx`) that turns to the visitor's country and draws the routes from its live list
- [x] Landing rebuilt: question and globe in the first screen, the live list in a product frame, proof, the story, Ask, the graph, tiles, the Relate ledger
- [x] Every page restyled: watch list, species, routes, scorecard, engine, Ask, not found; the docs site themed to match
- [x] The site splits in two: a start page for anyone (centred top bar) and an app with a sidebar where the visitor's place is picked once and remembered
- [x] Overview: top species, strongest route in, species within 800 km, how the method did there last time, Ask, shortlist
- [x] A real map: Natural Earth country shapes on an Equal Earth projection, shaded by route strength, zoom, pan, click a country for its route
- [x] A shortlist page; the watch list opens on the visitor's place, today, all species
- [x] For judges: the criteria one by one, the one-command check, the LLM statement, the architecture, the test, the graph, the Relate ledger
- [x] First-visit loading shows each step; every screen shows the sealed forecast or skeletons until Relate answers
- [x] Docs: a user guide and an architecture page with diagrams
- [x] Unit tests, the browser suite with axe in both modes (new tests for the overview, the map, the sidebar's place and the shortlist), and screenshots on desktop and phone
