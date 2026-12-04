---
number: 34
title: "App pages built on Astryx: the watch list and the species page"
labels: [design]
branch: design/044-astryx-pages
finding: "Harsh, 4 Dec: the watch list and species page looked hand-made; build every screen from Astryx's own components, small ones up"
---

## Found

- The app pages used only a handful of Astryx parts (buttons, selectors, segmented controls) inside about 1,100 lines of hand-written CSS: custom rows, custom panels, custom chips and custom notes.
- That broke Astryx's own rules (`astryx docs principles`): components for everything they cover, a frame before content, data as rows with dividers, no Badge or chip as decoration, tokens instead of hard values.

## Done when

- [x] One frame for app pages, `ui/app/AppPage.tsx`: Astryx `Layout` with header, content and an end panel; a `BottomSheet` for the panel on phones
- [x] The watch list and the species page use it, with `List`/`ListItem`, `MetadataList`, `Table`, `Collapsible`, `Banner`, `Token`, `StatusDot`, `ProgressBar`, `Section`, `Toolbar`, `EmptyState`
- [x] Pip's note sits on an Astryx `Card`
- [x] Browser tests with axe pass in both colour modes, on a desktop and a phone
- [x] The overview and the map follow (issue 35)
- [x] Ask and the shortlist follow (issue 36)
