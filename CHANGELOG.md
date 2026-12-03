# Changelog

## Unreleased (v2)

Tracked in [docs/REDTEAM.md](docs/REDTEAM.md) and [docs/issues/](docs/issues).

- Route learning runs inside Relate as Cypher (`queries/learn/`); each sealed capsule learns from its own records. Back-test unchanged. (Issue 1)
- Robustness report: 75 other settings, bootstrap intervals, shuffled-route placebo, ablations, more places, by continent. `stowaway robustness`. (Issue 2)
- Faster size-rule query, absolute social image URL, clearer wording on missed picks.

## v1 (3 December 2026)

- Brand kit and design system.
- Pipeline: FirstRecords v4.0 to a single-file Relate store and four sealed capsules.
- Pre-registered back-test: PASS in 1990 and 2000.
- Site: landing page, watch list with Reveal, routes, scorecard, engine. Relate runs as WebAssembly in the browser.
- Docs site, agent setup over MCP, tests and CI.
