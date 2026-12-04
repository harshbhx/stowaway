---
number: 28
title: "A second unslop pass, and an Ask page a newcomer can trust"
labels: [design,agent,accessibility]
branch: design/028-unslop-ask
finding: "Harsh, 4 Dec, afternoon: keep running unslop (heydamir/unslop), keep improving"
---

## Problem

The first pass (issue 27) fixed the start page, the overview and the map. The rest of the site still showed
some of unslop's signs:

- negative letter spacing on small text;
- headings ending in periods;
- three colours in one chart on the scorecard;
- tinted pills for counts on the judges page.

The Ask page also didn't yet follow the research on trustworthy agents:

- show the real lookups under a name;
- put the limits next to the input;
- fail plainly;
- make correction one click away.

## Done when

- [x] No negative tracking under 20 px; no periods on headings (judges page)
- [x] Scorecard: the route graph is the one accent; the neighbour and size rules share one neutral
- [x] Judges page: weights as quiet mono text; test counts and Pip mentioned in the criteria
- [x] Ask:
  - "What it looked up in the records" above the steps;
  - a scope line under the question box;
  - a plain reply for a question it can't read;
  - "Answer looks wrong? Tell us" on every answer (a prefilled GitHub issue, question and answerer only)
- [x] Browser tests for the plain failure, the wrong-answer link and Pip under reduced motion
