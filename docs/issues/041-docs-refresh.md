---
number: 41
title: "README, docs and screenshots up to date"
labels: [docs]
branch: docs/058-readme-refresh
finding: "After the Astryx rebuild and the product audit, the README's screenshots, pages table, counts (tests, decisions, red-team rounds) and design version were out of date, and the user guide, design page, AGENTS.md and CONTRIBUTING.md described older screens"
---

## Done when

- [x] Every image in `docs/media/` is retaken from the current build by `pnpm --filter @stowaway/web screenshots` (now also the graph, the story, Ask and the docs)
- [x] README: pages table, screenshot descriptions, Ask text, a "Design and accessibility" section, and current counts (31 / 111 / 58 tests, 45 decisions, 9 red-team rounds with 90 findings)
- [x] Docs site: user guide (phone menu, panel as a sheet, search order, the agent's lookups, leaving mid-build, printing), design page (version 4.2, built from Astryx), browser build (reuse and reset of the stored graph)
- [x] DESIGN.md: sources of truth, parts table (detail panel, Ask, graph drawing, Hash, SiteHead), voice (dates, everyday names), accessibility (phone, print)
- [x] DECISIONS.md D42 to D45; REDTEAM.md round 9 (P1 to P12) and an updated summary
- [x] AGENTS.md and CONTRIBUTING.md: build with Astryx; retake screenshots when a screen changes
- [x] The judges' page quotes the current test counts
- [x] The graph drawing names species by their everyday name first
