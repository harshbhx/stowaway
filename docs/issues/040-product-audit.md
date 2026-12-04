---
number: 40
title: "End-to-end product audit"
labels: [design, fix]
branch: design/056-product-audit
finding: "A sweep of every screen in dark, light and phone, plus the main flows (reveal, follow a species, pick a route, ask, shortlist and print), found the issues below"
---

## Done when

- [x] On a phone, a list row's trailing action sits under its text; names no longer run under the bar; long names wrap
- [x] The printed shortlist is black on white
- [x] Repeat visits say "Opening the graph" (sidebar, loader, overview banner); build steps show only on a first visit; no "opens at once" claims in the app or docs
- [x] The sidebar shows the records count; the engine room's node and relationship counts say "when the graph opened"
- [x] Sealed dates are written out ("3 December 2026") via `longDate` in `lib/data.ts`
- [x] The revealed summary names each rule once
- [x] Species search ranks by relevance weighed by spread and labels everyday name first
- [x] Ask's lookup rows show `tool` and a plain title in full; arguments move to the detail
- [x] Scorecard tables and the graph drawings scroll sideways on phones at a readable size
- [x] The map's route panel uses `the()`; its bottom cards align to the top
- [x] Browser tests with axe pass in both colour modes and on phones
