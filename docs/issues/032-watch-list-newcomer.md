---
number: 32
title: "The watch list and the agent's answers, read by a newcomer"
labels: [design,accessibility]
branch: design/040-watch-list-newcomer
finding: "Round 6 of the newcomer loop, 4 Dec: the watch list, its panel and the agent's answers read on a 390 px phone and a 1440 px desktop, with a check for anything wider than the screen"
---

## Found

- On a phone, the watch list's column was wider than the screen: its note, its two info boxes and the list itself were cut off on the right. The page didn't scroll sideways, but the app frame inside it did, so the phone test (which only measured the page) passed. Its cause: the column was a grid with no column size, so it took the width of its widest child, the "Show 35 already recorded in United States of America, per GBIF" button, whose label can't wrap.
- Two info boxes ("Today's list can't be revealed yet", "Checked against GBIF") sat between the page's note and the list, so on a phone the first species was two screens down. One of them repeated what the list's own heading already says.
- Each row ended with "score 0.174", a number with no meaning to a newcomer, under a column called "Odds" (it is not a chance).
- The panel beside the list led with the scientific name, gave each route's strength as "0.023", and wrote the species' journey as one long sentence ("Norway 1986, then Balearic Islands 2006, then…").
- The agent's built-in answers led with scientific names, ended each line with "score 0.174" and called the score "the chance that at least one route carries it".
- Numbered and bulleted lists in the agent's answers had lost their numbers and bullets (a global list reset), so a ranked top 10 showed no ranks.
- "Then 1 more places" in the journey.

## Done when

- [x] The list's column fits the screen; the phone test now also fails when the app frame slides sideways or anything outside a table or code block is cut off, and it waits for each page's content before checking
- [x] The two info boxes are two quiet lines inside the list, under its heading; the set-aside button says "Show the 35 set aside"
- [x] Rows show the bar only, under "Compared with No. 1", with a line saying what the bar compares; the score moves to the panel, beside a new glossary word, "score", that says it is not a chance
- [x] The panel leads with the everyday name, gives route strengths "in every 100", and lists the journey a line per year
- [x] The agent's answers lead with everyday names, drop the bare scores, give route strength in every 100; Claude is told a score only ranks and must never be shown as a chance
- [x] Answers show their numbers and bullets again
- [x] Unit tests and the browser suite with axe pass
