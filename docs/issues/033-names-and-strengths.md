---
number: 33
title: "Place names read as English, and route strengths in every 100 everywhere"
labels: [design]
branch: design/042-names-and-strengths
finding: "Round 7 of the newcomer loop, 4 Dec: the map, the species page, Ask and the overview read on a phone and a desktop, with the United States of America as the place"
---

## Found

- Sentences named places without the article English needs: "Expected in United States of America", "Where could new species reach United Kingdom from?", "found in Netherlands". 39 of the graph's 267 places take "the".
- The species page and the map still gave route strengths as "0.099"; the watch list's panel already says "9.9 in every 100".
- The map's route list showed each number twice ("Australia 24 of 3131 … 24") and cut "United Kingdom 14 of …" short.
- On a phone, the Ask page opened scrolled down past its own title: it scrolled to the newest answer even when there was none.
- The overview's shortlist card led with scientific names.

## Done when

- [x] One helper, `lib/names.ts` `the()`, used wherever a place name sits inside a sentence on the pages and in the built-in agent's answers; titles, lists and menus keep the bare name. A test checks it against every place in the graph (39 take "the")
- [x] Route strengths read "in every 100" on the species page and the map, as on the watch list
- [x] Each route in the map's list says its numbers once, in words, on a second line ("24 of 3,131 moved"), with the word "moved" one tap away
- [x] Ask stays at the top until something is asked
- [x] The shortlist card leads with everyday names
- [x] Unit tests and the browser suite with axe pass
