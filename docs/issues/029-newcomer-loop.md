---
number: 29
title: "Using the site as a newcomer: first-visit notes, wrapped reasons, a printable shortlist"
labels: [design,accessibility]
branch: design/029-newcomer-loop
finding: "A scripted break-it pass, 4 Dec, afternoon: edge-case places (Greenland, 1 record; South Georgia and the South Sandwich Islands, the longest name), phone and desktop, keyboard order"
---

## Found

- On a phone, the watch list's first screen showed no species: Pip's note and the controls pushed the list
  below the fold on every visit.
- Each species' "already in …" line was cut off with an ellipsis, on phone and desktop. That line is the
  plain reason a species is on the list.
- For Greenland, "Biggest source" said "No routes learned yet" while the summary and map showed routes. No
  single place had sent species there in 2001 to 2010.
- Research suggested a shortlist that prints as a briefing (for a council, a school or a farm group). There
  was no way to print one cleanly.
- Species pages led with the scientific name.

Nothing overflowed sideways at 390 or 1440 px, and the keyboard order on the start page was right.

## Done when

- [x] A page's note opens by itself only the first time; after that it waits folded as "Explain this page"
- [x] Reasons wrap to two lines instead of being cut
- [x] "None yet" with a reason replaces "No routes learned yet"
- [x] Print a briefing on the shortlist, with print styles that keep only the page, plus the date, the
      source and who to tell
- [x] Species pages: everyday name first, and the "Think you've seen …?" card (one shared component)
- [x] Browser tests for first-visit notes and the species page
