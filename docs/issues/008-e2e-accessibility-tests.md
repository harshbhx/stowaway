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

- [ ] Playwright opens the built site and walks landing, watch list with Reveal, species, routes, scorecard, engine and docs
- [ ] axe finds zero violations on each page, dark and light
- [ ] CI runs it on every push

Red-team finding: A3 in [docs/REDTEAM.md](../REDTEAM.md).
