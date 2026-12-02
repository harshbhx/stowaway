# Research log

What we read, what we tried, and what we took from each. Newest experiments last.

## Sources

| Source | What we took from it |
| --- | --- |
| Seebens & Renard Truong (2026), FirstRecords v4.0, [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840) | The data: 90,023 public first records. CC BY 4.0. |
| IPBES (2023), Assessment Report on Invasive Alien Species and their Control | The size of the problem: costs above $423 billion a year in 2019; 37,000+ established alien species. |
| Seebens et al. (2017), Nature Communications | New records show no sign of saturation, so "what's next" stays a live question. |
| Seebens et al. (2018), PNAS | A quarter of first records in 2000 to 2005 were species never recorded as alien before: a ceiling on any method that needs a prior record, including ours. |
| Capinha, Essl, Porto & Seebens (2023), PNAS | Spread follows networks between countries; trade predicts timing. Supports learning routes from past spread. |
| [Prometheus](https://github.com/Rishikoli/prometheus) (hackathon entry) | Sealed year capsules, a pre-registered test, publishing a failure. |
| [Groundwork](https://github.com/Farouk1901/groundwork) (hackathon entry) | Sealed forecasts with hashes, ablations, a live in-browser Relate demo. |
| [Relate docs](https://relatedb.ai/docs/get-started/install), v1.5.0 | Store layouts, WebAssembly and OPFS, MCP server, vector, full-text and point indexes. |
| [Astryx](https://github.com/facebook/astryx), Meta's open-source design system | Component library for the v2 interface: accessible components, theming by tokens. |
| GBIF occurrence API (counts by country) and vernacular names | Outside evidence that a species already occurs in a country; English common names. |
| [Astryx CLI docs](https://github.com/facebook/astryx) (`astryx docs`, `astryx component`) | How to theme with `defineTheme`, which components exist, and their props. |
| [axe-core](https://github.com/dequelabs/axe-core), WCAG 2.2 | What an accessible page must pass; the contrast formula used in the theme test. |

## Experiments

| # | Date | Question | Result | Decision |
| --- | --- | --- | --- | --- |
| E1 | 2 Dec | Does a route score beat the size rule at all? (quick prototype, all years) | 2.2 to 2.9 times on hits per 100 | Build it; pre-register a clean test |
| E2 | 3 Dec | How many routes per place, and does a native flag help? (1980 only) | 40 routes; flag helps slightly | Frozen in PREREG.md |
| E3 | 3 Dec | Pre-registered test, 1990 and 2000 | PASS: 2.36/2.08 and 2.68/1.95 times | Published |
| E4 | 3 Dec | Can GBIF's distribution records flag natives? | No: too patchy (house sparrow not listed as native to Britain) | Rejected |
| E5 | 3 Dec | "Overdue" flag: drop species that have been in the same world region for 50+ years (1980 only) | Removes 221 to 728 of 1,785 real arrivals; no gain in the top 20 | Rejected: long-present neighbours still arrive |
| E6 | 3 Dec | Can route learning run inside Relate? | Yes: about 27 s per capsule; same counts as numpy, strengths within 0.000001 | Stores now built by the Cypher learner (issue 1) |
| E7 | 3 Dec | Does the registered result survive the switch to Relate-learned routes? | Identical for every method and capsule | Recorded in results |

| E8 | 3 Dec | Does the pass survive other settings, resampling and shuffled routes? | 75 of 75 settings pass; shuffled routes drop to baseline level; intervals are wide | Published as exploratory |
| E9 | 3 Dec | Where does it fail? | Africa (2 places): the graph loses to a simple rule. 17 of 30 scored places are European | Stated as a limit |
| E10 | 3 Dec | Is the Species view (one species, which places next) as good as the watch list? | No: 52% against 46% in 1990, level in 2000 | Shipped with the caveat on the page |
| E11 | 3 Dec | How fast can GBIF be asked? | About one request every five seconds once throttled; 6,784 name lookups went through at 20 per second | Fetch in rank order so a short run covers the top of every list |
| E12 | 3 Dec | Does the Astryx theme meet contrast in both modes? | 22 pairs pass, lowest text pair 5.1:1. axe then found one our table missed (accent links on a muted card in light mode, 4.4:1) | Darkened light-mode accent text; added the pair; pairs run as a unit test |

Later experiments are logged in [results/ROBUSTNESS.md](../results/ROBUSTNESS.md).
