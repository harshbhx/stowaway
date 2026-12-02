---
number: 7
title: "Design system v2: Astryx components, STOWAWAY theme, brand guidelines"
labels: [feature,design,site]
branch: feat/007-astryx-design-system
finding: "C5, C9"
---

## Problem

Controls are hand-written: uneven focus states, a native select, no tooltips, and nothing shared with the docs.

## Done when

- [x] The site uses Astryx (Meta's open-source design system) for buttons, tabs, selectors, tables, banners, badges, tooltips and skeletons
- [x] One STOWAWAY theme maps brand tokens onto Astryx's token layer, dark and light
- [x] The logo gets a construction grid, clear-space and minimum-size rules, and a brand guidelines page
- [x] DESIGN.md documents every component with its Astryx counterpart

Red-team finding: C5, C9 in [docs/REDTEAM.md](../REDTEAM.md).

## Outcome

Astryx 0.7.17 with a STOWAWAY theme built from brand tokens. Six custom components remain, each listed in DESIGN.md with the reason. The mark was redrawn on an 8-unit grid.
