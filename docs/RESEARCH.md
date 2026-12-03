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
| E13 | 3 Dec | Which open motion components mean something for this product? | Surveyed React Bits (about 150 components: text, animations, components, backgrounds) and beUI (about 145). Four patterns say something about cargo or evidence: Split Flap Text, Count Up, Decrypted Text and Dynamic Island. Cursors, tilt and spotlight cards, marquees, shader backgrounds and bento grids do not | Rewritten by hand in `apps/web/src/fx/`; credited in DESIGN.md |
| E14 | 3 Dec | What made version 2 look generic? | Checked it against the usual tells of a templated page: a mono all-caps label over every heading, one accent word in the headline, strings joined with a middle dot, identical rounded cards, an arrow on every button. It had all five | Version 3 removes all five |
| E15 | 3 Dec | Can one animation source drive the SVG, the GIF and the site? | Yes: keyframe tracks with CSS cubic-bezier easings, evaluated in Python for frames and printed as `@keyframes` for the SVG | `brand/tools/build_brand.py` |
| E16 | 3 Dec | What did the redesign cost in bytes? | First-load JavaScript went from about 300 kB to 325 kB gzipped (Motion, loaded with only the features the pill needs). Fonts went from about 130 kB to about 265 kB across six files, all swapped in | Accepted; red-team finding D9 |
| E17 | 3 Dec | Does CI survive a flaky source? | Two of the first six runs on GitHub failed on HTTP 500 from Zenodo | Downloads retry with a growing wait; CI caches `data/raw` |
| E18 | 3 Dec | Which open typefaces have a reason to be here? | Looked for faces with a history in signage or legibility, not in landing pages. Overpass comes from Highway Gothic (US road signs); Atkinson Hyperlegible Next was drawn by the Braille Institute for low-vision reading and has no plain-zero alternate. Rendered the hero, numbers, species names and Cypher in both before choosing | Overpass for signage, Atkinson for reading and code |
| E19 | 3 Dec | How should a Relate subgraph be drawn so a judge reads it at once? | The watch-list query matches one fixed three-step pattern, so a three-column layout shows its rows exactly; line width carries route strength; focus shows one species' paths and its score | `ui/GraphView.tsx` |
| E20 | 3 Dec | Why did forecast workers hang? | A gdb stack of the stuck child points into Relate's load pool: after fork the child inherits the pool's channels but not its threads. Reproduced with a 15-line script; `RELATE_LOAD_THREADS=1` avoids it; a pid check fixes it (regression test fails without, passes with) | docs/upstream/relate-fork-hang.md |
| E21 | 3 Dec | Are stepping-stone places early warnings here? | Top-10 by species moved on: Germany, UK, France and other high-trade places, as Capinha et al. (2023) describe. Effect on later spread: 1.30x (2000), 0.72x (1990) | results/HUBS.md; shown as description |
| E23 | 3 Dec | Can the graph be served from a Cloudflare Worker for a hosted MCP endpoint? | Building it in Node takes 4.4 s and about 433 MB; a Worker allows 128 MB | No: the MCP server runs locally. D33 |
| E24 | 3 Dec | How fast can GBIF evidence load? | All 109,031 rows: 10.2 s as built, 6.8 s with an index; one country: a few hundred rows | Per-country loading. D36 |
| E25 | 3 Dec | Does the sealed forecast agree with the live query? | India's top 10: identical, in order; the landing page now checks it on every load | D34 |
| E26 | 3 Dec | Can the result be re-run from committed files alone? | `stowaway verify`: 8.17 and 5.53 recomputed exactly in Relate over the 30 registered places, 16 of 16 checks, 30 s | D35 |
| E22 | 3 Dec | Do thin routes matter? | 65 to 68% of kept routes have fewer than 3 species of evidence from their group. Requiring evidence: 7.90 to 8.13 (1990), 5.37 to 5.70 (2000) against 8.17 and 5.53 | results/EVIDENCE.md; table hides them |

Later experiments are logged in [results/ROBUSTNESS.md](../results/ROBUSTNESS.md).
