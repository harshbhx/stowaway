# STOWAWAY: product requirements

Status: living document. Version 2 (3 December 2026). Owner: Harsh Bhanushali.

## Problem

Plant-protection and biosecurity officers decide every season which few foreign species to survey for. The list of possible invaders is tens of thousands long, the cost of missing one is high (more than $423 billion a year worldwide in 2019, IPBES 2023), and today's shortlists come from expert panels that meet rarely. They need a ranked, explained, checkable shortlist.

## Users

| User | Job to be done | What they need from STOWAWAY |
| --- | --- | --- |
| Biosecurity officer (primary) | Pick next season's surveillance targets | Top 20 for my country by group, the reason for each, export |
| Farm adviser / extension worker | Warn growers about what is one step away | Plain-language list, where it would come from |
| Researcher or student | Study spread, test ideas | Open graph, open queries, honest back-test |
| AI agent | Answer "what's next for X?" without guessing | A sealed graph over MCP, path-backed answers |
| Hackathon judge | Decide if this is real | One click to try, one command to verify, results that hold up |

## Goals

1. Rank the foreign species most likely to be recorded in a place in the next ten years, with the routes behind each.
2. Prove the ranking beats simple rules on history, under rules fixed in advance.
3. Run the whole model in Relate, in a file anyone can open and in a browser tab with no server.
4. Say plainly what the tool can't do.

## Non-goals

- Predicting establishment from climate, hosts or trade volumes.
- Sub-national forecasts.
- Replacing a risk assessment or an expert panel.

## Requirements

Must (M), should (S). Status as of this version.

| ID | Requirement | Level | Status |
| --- | --- | --- | --- |
| P1 | Watch list by place, year and group, with routes per species | M | Shipped v1 |
| P2 | Reveal: what really arrived, next to both baselines | M | Shipped v1 |
| P3 | Pre-registered back-test, published pass or fail | M | Shipped v1 (PASS) |
| P4 | Single-file Relate store and sealed capsules in the repo | M | Shipped v1 |
| P5 | Same queries in browser (WebAssembly), CLI and pipeline, with a parity test | M | Shipped v1 |
| P6 | Agents forecast from a sealed capsule over MCP; forecasts graded | M | Setup shipped v1; blinded run still to do |
| P7 | Route learning runs inside Relate, not only scoring | M | Shipped v2 (issue 1) |
| P8 | Robustness: sensitivity to settings, uncertainty, placebo | M | Shipped v2 (issue 2) |
| P9 | Today's lists cross-checked against an outside source for species already present | M | Shipped v2 (issue 3) |
| P10 | Species page: where is this species likely to turn up next | S | Shipped v2 (issue 4) |
| P11 | Export a list, share a link, open a species in GBIF | S | Shipped v2 (issue 5) |
| P12 | Sealed forecasts for 2024 to 2033 | S | Shipped v2 (issue 6) |
| P13 | Design system on a component library with accessibility built in | S | Shipped v2 (issue 7) |
| P14 | End-to-end and accessibility tests in CI | M | Shipped v2 (issue 8) |

## Success measures

- Back-test: hits per 100 picks at least 1.5 times the size rule and 1.25 times the neighbour rule in 1990 and 2000 (met: 2.36/2.08 and 2.68/1.95).
- A judge reaches a revealed watch list in under 60 seconds from the landing page, with no install.
- `relate` CLI reproduces a watch list from the committed file with one command.
- Zero accessibility violations (axe) on every page (met: checked in CI in both colour modes).

## Risks

See [REDTEAM.md](REDTEAM.md) for the open findings and [the Limits page](https://stowaway.byharsh.cv/docs/limits).
