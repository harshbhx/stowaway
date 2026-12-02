---
number: 8
title: "End-to-end and accessibility tests in CI"
labels: [test,ci,accessibility]
branch: test/008-e2e-accessibility-tests
finding: "A3"
---

## Problem

DESIGN.md says axe runs in CI. It doesn't, and no test opens the real site.

## Done when

- [x] Playwright opens the built site and walks landing, watch list with Reveal, species, routes, scorecard, engine and docs
- [x] axe finds zero violations on each page, dark and light
- [x] CI runs it on every push

Red-team finding: A3 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

26 browser tests: every page in dark and light with axe-core, seven flows, and a phone project; 22 contrast pairs in both modes as unit tests. axe caught two real problems on the first run: a skipped heading level and accent links at 4.4:1 on a muted card in light mode. Both fixed.
