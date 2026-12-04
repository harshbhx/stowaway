---
number: 37
title: "The start page's lists and the site pages on Astryx"
labels: [design]
branch: design/050-astryx-site-pages
finding: "Continuing issue 34: the start page's two lists, the page heads, panels, verdict and checks on the site pages were still hand-made"
---

## Done when

- [x] The start page's quick board and Spain proof board use `SpeciesList` (Astryx `List` rows) in Astryx `Card`s; rows can carry an action ("Ask why") and plain, unselectable rows
- [x] The fake browser bar above the quick board is gone
- [x] `PageHead` and `SectionHead` are Astryx `Heading` and `Text`; every `.panel` on the scorecard and engine room is an Astryx `Card`
- [x] `Verdict` is an Astryx success `Badge`; the scorecard's checks are `StatusDot` with their sentence (`Check`)
- [x] `ui/WatchCard.tsx`, `Stamp` and `Chip` are deleted with their styles (row, stamp, verdict pill and frame CSS)
- [x] Browser tests with axe pass in both colour modes
