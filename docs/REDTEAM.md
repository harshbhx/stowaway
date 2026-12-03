# Red team log

We attack our own entry the way three hostile readers would, write down every finding, and close each one with a fix, a test or an honest limit. A finding is closed only when its check passes.

- **A, the engine judge:** builds Relate; asks whether the graph does real work and whether the claims run.
- **B, the sceptical scientist:** asks whether the result is real or an artefact.
- **C, the officer:** asks whether they could use it on Monday.

Status: `fixed` (with the check that proves it), `accepted` (a stated limit), `open`, or `needs Harsh`.

## Round 1 (3 December 2026, against v1)

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| A1 | High | Route strengths are computed in numpy; Relate only stores them | [Issue 1](issues/001-learn-routes-in-relate.md): learning is Cypher in `queries/learn/`. Check: `pytest pipeline/tests/test_learn_parity.py` | fixed |
| A2 | Med | The size-rule query takes 4.5 s in the browser | Sort before the existence check: about 45% faster on the file, same rows. Check: parity test | fixed |
| A3 | Med | DESIGN.md claims axe runs in CI; it doesn't, and no test opens the real site | [Issue 8](issues/008-e2e-accessibility-tests.md) | open |
| A4 | Low | Social image URL is relative, so link previews break | Absolute URLs for the image, page and canonical link | fixed |
| A5 | High | The blinded agent run has not happened | Needs a fresh agent session that has never seen the answers | needs Harsh |
| A6 | Low | The spread vector is hand-made and only used in the Today view | Documented in the Queries page | accepted |
| B1 | High | Three settings came from a prototype that had seen the test years | [Issue 2](issues/002-robustness-report.md): 75 of 75 other settings pass; worst margin 1.79× size, 1.45× neighbour. Check: `stowaway robustness` | fixed |
| B2 | High | The headline ratios have no uncertainty | Issue 2: 95% intervals from 10,000 resamples, plus place-by-place sign tests | fixed |
| B3 | Med | No placebo: would random routes do as well? | Issue 2: shuffled routes score 3.96 and 2.67 against 8.17 and 5.53 | fixed |
| B4 | Med | No ablation: what do recency and group-specific routes add? | Issue 2: five ablations; each part adds a little | fixed |
| B5 | Med | Within one species group the gain is smaller | Stated in Results and Limits | accepted |
| B6 | Med | First records measure detection as well as arrival | Stated in Limits | accepted |
| B7 | Low | No forward forecast is on record | [Issue 6](issues/006-sealed-forecasts.md) | open |
| C1 | High | Today's lists include species that are native or already present | [Issue 3](issues/003-gbif-evidence.md) | open |
| C2 | Med | Can't ask where one species is heading | [Issue 4](issues/004-species-page.md) | open |
| C3 | Med | A list can't leave the page | [Issue 5](issues/005-export-share-links.md) | open |
| C4 | Low | Species names lead nowhere | Issue 5 | open |
| C5 | Med | Hand-written controls: uneven focus, native select, no tooltips | [Issue 7](issues/007-astryx-design-system.md) | open |
| C6 | Low | Only three coarse species groups | Issue 5 | open |
| C7 | High | Not live and not public | Laptop agent: push and deploy | needs Harsh |
| C8 | Low | "Not by window end" on a missed pick is unclear | Now reads "not recorded by 2010" | fixed |
| C9 | Low | The header takes a third of a phone screen | Issue 7 | open |

| B8 | Med | Found by issue 2: 17 of the 30 scored places are European; the graph loses in the two African places | Stated on the Scorecard, the Robustness page and Limits | accepted |

Ideas tested and rejected in this round are in [RESEARCH.md](RESEARCH.md) (E4, E5).
