---
number: 23
title: "Stepping-stone places, a Relate bug, the research behind it, and repository care"
labels: [feature,relate,evaluation,docs]
branch: feat/023-research-hubs-relate-bug
finding: "A13, B13, B14, B15, C14, C15"
---

## Problem

STOWAWAY doesn't say how it relates to published research, doesn't use the hub structure the literature describes, hit a Relate hang it never explained, and the repository lacks the usual files for contributors.

## Done when

- [x] A query and a view for stepping-stone places, with a check of whether they work as early warning
- [x] The Routes table no longer leads with routes whose strength is mostly borrowed, after checking the model
- [x] A Research page in the docs and the emerging-species limit in Limits
- [x] The Relate fork hang reproduced, its cause found, a workaround and a tested fix drafted as an upstream issue
- [x] CONTRIBUTING, SECURITY, CITATION.cff, issue and pull request templates, a deploy workflow

Red-team finding: A13, B13, B14, B15, C14, C15 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

Hubs match the literature's picture but don't predict spread consistently (1.30x in 2000, 0.72x in 1990), so they are shown as a description. Thin routes don't change the result (under 0.3 hits per 100). The Relate fix is ready for Harsh to file.
