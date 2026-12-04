---
number: 27
title: "Pip and plain words: a guide for people who have never seen a watch list, and an unslop pass"
labels: [design,docs,accessibility]
branch: design/027-pip-plain-words
finding: "Harsh's review, 4 Dec, morning"
---

## Problem

Harsh: the site is for people who don't know what this is, so explain it to them, page by page; design the dashboard and the maps deeply; take the avatar idea from Probate's family faces; make it user-centred, not slop, and use the unslop skill.

Research for this round (lay readers and forecasts, invasive-species tools, choropleth legibility, guide characters, onboarding, trustworthy agent chat) found the failure modes to design against: shaded maps read as "where it is" and pale as "safe"; frequencies beat ratios and percentages; tutorials get skipped, so help should be pulled when needed; a guide character works when it narrates and steps aside, and fails when it interrupts or speaks for the data; an agent's shown steps should be real lookups.

## Done when

- [x] Pip, an original drawn beetle in six moods and a crate pose, one SVG shared by the site, the docs and `brand/pip/` (a test keeps the files in step); blinks and follows the pointer, still under reduced motion
- [x] A note from Pip at the top of every app page (overview, map, watch list, species, Ask): what the page shows and one thing to try; closes and stays closed per page; "Explain this page" brings it back; a sidebar switch turns Pip off and keeps the words
- [x] One word list (`lib/words.ts`, 14 words) behind (i) tips on the pages, the start page's "Words we use" and the docs glossary (a test keeps the docs page in step)
- [x] Overview: the answer in a sentence, three facts, last time's record as squares, every species with where it would come from, everyday names first, "Think you've seen one?"
- [x] Map: a question as the title, five named shading classes, ten lines by default, a line under the map on what shading is not, a picked route in sentences with the model's numbers one click away
- [x] Start page: a split hero with Pip on the globe, four plain steps with Pip, the track record counted in 100s against a simple rule and chance, the words we use, new questions
- [x] Unslop pass: no grid backdrop, colour washes, globe glow or pill badge; icon boxes in the text colour; no raw scores on the start page
- [x] Loading card, agent answers, empty pages and the not-found page with Pip in the right mood
- [x] Docs: the user guide updated for the new screens and Pip; a glossary page; Pip on the design page
- [x] Unit tests (Pip's moods, the files, the word list, the glossary) and browser tests (notes close and come back, Pip can be turned off, a word explains itself), axe in both modes, screenshots on desktop and phone
