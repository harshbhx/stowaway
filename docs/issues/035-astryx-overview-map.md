---
number: 35
title: "The overview and the map on Astryx"
labels: [design]
branch: design/046-astryx-overview-map
finding: "Continuing issue 34: the overview and the map still used hand-made cards, rows and lists"
---

## Done when

- [x] The overview uses the shared frame and Astryx's dashboard pattern:
  - the summary and last time's record as Cards, side by side;
  - three stat Cards;
  - the top 10 as `List` rows with their actions;
  - the map in a Card;
  - the question box as `TextInput` with suggestion `Token`s;
  - the shortlist as a `List`.
- [x] The map page puts the routes in the end panel as `List` rows with a `ProgressBar`. A picked country opens above them in a muted Card, its strength folded in a `Collapsible`. The panel sits under the map on phones (`inlineOnNarrow`).
- [x] "Already within 800 km" is a `MetadataList`, and the stepping-stone places are `List` rows.
- [x] The old styles for these parts are deleted.
- [x] Browser tests with axe pass in both colour modes.
