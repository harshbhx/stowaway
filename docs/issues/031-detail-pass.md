---
number: 31
title: "A detail pass on every screen"
labels: [design,accessibility]
branch: design/038-detail-pass
finding: "Round 5 of the newcomer loop, 4 Dec: every page captured tall (1440 x 2200) and full-page, with a revealed list, an agent answer, a filled shortlist and its print view"
---

## Found

- Engine room: the schema's node circles were black under dark labels, so the labels couldn't be read. `SchemaView` still asked for `mustard`, `cobalt` and `kelp`, colour names that no longer exist in version 4.
- "First sightings" in the footer, the loading steps, the page description and the README, where the glossary word is "first record".
- The start page's Spain example and the shortlist led with scientific names, and the example showed raw scores.
- The printed briefing still printed the "Why?" buttons and the "Open India's list" link.
- The overview's what-to-do steps had lost their numbers (a global list reset), and long scientific names in the top 10 were cut off.
- The questions on the start page were centred under a left-aligned heading, and glossary words started in lower case.
- The Ask page's shortlist panel had an accent rule that meant nothing.
- The judges page's story step headings ended with full stops.

## Done when

- [x] Each of the above fixed
- [x] Browser suite with axe passes (55)
