# Changelog

## Unreleased (v2)

Tracked in [docs/REDTEAM.md](docs/REDTEAM.md) and [docs/issues/](docs/issues).

- Route learning runs inside Relate as Cypher (`queries/learn/`); each sealed capsule learns from its own records. Back-test unchanged. (Issue 1)
- Robustness report: 75 other settings, bootstrap intervals, shuffled-route placebo, ablations, more places, by continent. `stowaway robustness`. (Issue 2)
- Today's watch lists are checked against GBIF occurrence records; species already recorded in the country are set aside. Common names from GBIF, searchable. (Issue 3)
- Species page: where one species is likely to turn up next, with Reveal. Labelled as the weaker view. (Issue 4)
- CSV export, share links that can carry a reveal, GBIF and Species links, a filter for the dataset's 20 groups. (Issue 5)
- Sealed forecasts for 2024 to 2033 with a published hash. (Issue 6)
- Design system v2 on Astryx, Meta's open-source design system; the mark redrawn on a grid; fonts served from the site. (Issue 7)
- End-to-end and accessibility tests in a real browser; contrast pairs as unit tests. (Issue 8)
- `watchlist.cypher` and both baselines take an optional `$fine` group and the watch list returns names and the GBIF key. With `$fine` null the ranking is unchanged.
- Faster size-rule query, absolute social image URL, clearer wording on missed picks.

## v1 (3 December 2026)

- Brand kit and design system.
- Pipeline: FirstRecords v4.0 to a single-file Relate store and four sealed capsules.
- Pre-registered back-test: PASS in 1990 and 2000.
- Site: landing page, watch list with Reveal, routes, scorecard, engine. Relate runs as WebAssembly in the browser.
- Docs site, agent setup over MCP, tests and CI.
