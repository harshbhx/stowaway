---
number: 30
title: "A slow phone connection and a screen reader"
labels: [accessibility,performance]
branch: design/036-slow-and-screen-reader
finding: "Round 3 of the newcomer loop, 4 Dec: Chrome's network and CPU throttling (1.6 Mbps down, 150 ms latency, CPU 4x slower) and Playwright's accessibility snapshot of the start page, the overview and the map"
---

## Found

- On the slow connection, the first paint came at 3.8 s and the headline at 6.0 s. Until the 378 KB script
  arrived, the page was blank.
- Headings that carried an (i) tip read with the tip's label inside them, for example "Last time, here
  What "track record" means".
- The overview map's description named the strongest thin routes (Gibraltar, Andorra …). The summary beside
  it names the places most of the list comes from (Taiwan, Vietnam …), so the two disagreed.

The heading order was right on all three pages: one h1, then h2 and h3 in order.

## Done when

- [x] `index.html` paints the question (or "Opening STOWAWAY" inside the app) in the visitor's colour mode
      before the script; React replaces it. First paint 3.8 s → 1.5 s on the same throttling
- [x] `Tip` (ui/Term.tsx) for an (i) beside a heading; used on the overview and the map
- [x] Map descriptions name the same places as the summary and the list
- [x] The docs open with "In one minute" (with Pip) and point to three layers: using it, how it fits together, the full method
- [x] Browser suite with axe still passes
