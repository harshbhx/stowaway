# STOWAWAY design system

Version 2 (3 December 2026). Built on [Astryx](https://github.com/facebook/astryx), Meta's open-source design system, with a STOWAWAY theme.

STOWAWAY looks like a customs desk at night: ink-blue paperwork, cargo labels, and one red stamp that means "this one got through". Every screen answers a question with a ranked list, the path behind it and the honest score, in that order.

This file is the reference for the landing page, the app, the docs site, the film and the brand folder.

| Layer | Where | Source of truth |
| --- | --- | --- |
| Brand tokens: colour, type, radius, motion | [`brand/tokens.json`](brand/tokens.json) | [`brand/tools/build_brand.py`](brand/tools/build_brand.py) |
| Astryx theme: brand tokens mapped to Astryx's semantic tokens, light and dark | [`apps/web/src/themes/stowaway/stowawayTheme.ts`](apps/web/src/themes/stowaway/stowawayTheme.ts) | `pnpm --filter @stowaway/web theme` rebuilds it |
| Components | Astryx, plus the few in [`apps/web/src/ui/`](apps/web/src/ui) | this file, section 6 |

Change a brand value, run the brand script and `pnpm theme`, and every surface picks it up. No colour, size or radius is typed by hand in a component: the app stylesheet reads Astryx tokens only.

## 1. Principles

1. **Show the path, not just the answer.** Every ranked species carries the route that put it there: which countries it is already in, and which route leads from them to yours. A score without its path is never shown.
2. **Misses stay on screen.** Reveal stamps hits in red and leaves misses visible and counted. Hit rates sit next to the simple rules and chance, never alone.
3. **Say what the data cannot.** A first sighting is when a species was noticed, not when it arrived. A caveat goes where the number is, in an amber banner, not in a footnote.
4. **Relate is visible.** Every answer has a query strip under it: the Cypher file that produced it, its parameters, the row count and the time.
5. **One accent.** Stamp red marks the stowaway: the logo's bug, an arrival, the primary action. Using red for anything else dilutes the one thing it means.
6. **Use the system.** If Astryx has a component for it, use that component, themed. Custom components exist only where Astryx has none.

## 2. Brand

### The mark

A shipping container with a small red bug peeking over its top edge: the thing nobody declared.

![Construction of the mark](brand/logo/construction-1024.png)

Version 2 is drawn on an 8-unit grid inside a 200 by 200 box (one unit, *u*, is 8):

| Part | Measure |
| --- | --- |
| Container | 19*u* wide, 11*u* tall, stroke 1*u*, corner radius 1.5*u* |
| Ribs | three, 1*u* wide, 4.5*u* between centres, the middle one on the centre line |
| Stowaway | dome of radius 3*u* resting on the container's top edge; eyes 0.5*u*; antennae stroke 1*u* |
| Balance | the drawing is 140 tall and sits with 30 above and 30 below |
| Clear space | 3*u* (one dome radius) on every side: the dashed box above |

The container is drawn after the stowaway, so the peek animation lowers the bug into the box without masks.

### Lockups

![Lockup](brand/logo/lockup-light-1200.png)

The wordmark is Space Grotesk Bold, all caps, tracked +3.5%, converted to outlines. In the horizontal lockup its cap height equals the container's height and they share a baseline, so only the stowaway rises above the cap line. The gap between mark and wordmark is 4*u*. In the stacked lockup the wordmark is exactly as wide as the container.

| Asset | File | Use |
| --- | --- | --- |
| Mark | `brand/logo/mark-{dark,light,mono-dark,mono-light}.svg` | Navigation bar, avatars, loading state, the film's end card |
| Lockup | `brand/logo/lockup-*.svg` | Footer, README, slides |
| Stacked lockup | `brand/logo/stacked-*.svg` | Square spaces, Devpost thumbnail |
| Wordmark | `brand/logo/wordmark-*.svg` | Where the mark already appears nearby |
| Construction sheet | `brand/logo/construction.svg` | This document |
| App icon | `brand/logo/app-icon.svg`, `app-icon-1024.png` | Social avatars |
| Favicon | `brand/favicon/` | Browser tabs |
| Social card | `brand/social/social-preview.png` (1280 by 640) | GitHub social preview, Open Graph |
| Peek loop | `brand/gif/mark-peek.gif`, `.mp4` | Loading screen, README, film sting |
| Stamp loop | `brand/gif/stamp-arrived.gif` | README "how Reveal works" |

### Sizes

| Size | Use |
| --- | --- |
| 48 px and up | The full mark |
| 16 to 32 px | `brand/favicon/favicon.svg`: thicker strokes, two ribs, no eyes |
| Below 16 px | Don't use the mark |

The lockup needs at least 120 px of width; below that, use the mark alone.

### Don't

- Recolour the bug anything but stamp red (ink or paper in the mono versions).
- Put the mark on a photo or a busy background. Use the app icon, which carries its own tile.
- Stretch, rotate, outline or add a shadow.
- Move the bug, add a second one, or give it a mouth.
- Set a tagline inside the lockup.

## 3. Colour

Dark is the default: a ship's hold at night. Light is paper and ink, for print, daylight and anyone who asks for it. The same fourteen brand colours serve both.

| Brand token | Hex | Role |
| --- | --- | --- |
| `ink` | `#0F1B2D` | Page (dark), text (light) |
| `deck` | `#16263D` | Cards (dark) |
| `hold` | `#1D3150` | Popovers and menus (dark) |
| `rule` | `#2A4363` | Tracks and skeletons (dark); never text |
| `fog` | `#9DB0C9` | Secondary text (dark) |
| `paper` | `#F4F1EA` | Text (dark), page (light) |
| `card` | `#FFFFFF` | Cards (light) |
| `slate` | `#4A5D78` | Secondary text (light) |
| `stamp` / `stampInk` | `#FF6B5E` / `#C2372B` | The accent, dark / light |
| `tide` / `tideInk` | `#5FD0A0` / `#1E7A55` | The graph's result, PASS, "none found" |
| `amber` / `amberInk` | `#E8B45A` / `#8A5A00` | Caution, partial data, the neighbour rule |

### How brand colours map to Astryx tokens

| Astryx token | Light | Dark |
| --- | --- | --- |
| `--color-background-body` | paper | ink |
| `--color-background-card`, `-surface` | card | deck |
| `--color-background-popover` | card | hold |
| `--color-text-primary` / `-secondary` | ink / slate | paper / fog |
| `--color-accent`, focus ring | stampInk | stamp |
| `--color-text-accent` (links, stamps) | `#B02E22`, a shade darker so links pass on muted cards | stamp |
| `--color-on-accent` | white | ink |
| `--color-success`, green family | tideInk | tide |
| `--color-warning`, yellow family | amber, amberInk | amber |
| `--color-info`, blue family | slate blue `#335C8E` | `#3F6CA6`, `#8DB4E6` |

Info banners use the brand's own blue-greys rather than a second bright hue. Errors keep Astryx's default red; they are rare and must not look like an arrival stamp.

### Measured contrast

Every pair the interface relies on, measured with the WCAG 2.2 formula from the built theme. Translucent tints are flattened onto their background first. The same list runs as a test (`apps/web/src/themes/stowaway/contrast.test.ts`), so a theme edit that breaks a pair fails CI.

| Pair | Needs | Dark | Light |
| --- | --- | --- | --- |
| Text on the page | 4.5:1 | 15.3:1 | 15.3:1 |
| Text on a card | 4.5:1 | 13.5:1 | 17.3:1 |
| Secondary text on the page | 4.5:1 | 7.8:1 | 6.0:1 |
| Secondary text on a card | 4.5:1 | 6.9:1 | 6.7:1 |
| Secondary text on a muted card | 4.5:1 | 6.7:1 | 5.3:1 |
| Accent text and stamps on the page | 4.5:1 | 6.2:1 | 5.7:1 |
| Accent text and stamps on a card | 4.5:1 | 5.5:1 | 6.4:1 |
| Accent text on a muted card | 4.5:1 | 5.3:1 | 5.1:1 |
| Text on a muted card | 4.5:1 | 13.2:1 | 13.7:1 |
| Label on the primary button | 4.5:1 | 6.2:1 | 5.4:1 |
| Primary button against the page | 3:1 | 6.2:1 | 4.8:1 |
| Focus ring against the page | 3:1 | 6.2:1 | 4.8:1 |
| Focus ring against a card | 3:1 | 5.5:1 | 5.4:1 |
| Emphasised border on a card | 3:1 | 3.9:1 | 3.7:1 |
| Graph bar (tide) on a card | 3:1 | 8.0:1 | 5.3:1 |
| Neighbour bar (amber) on a card | 3:1 | 8.1:1 | 5.9:1 |
| Size-rule bar on a card | 3:1 | 6.9:1 | 6.7:1 |
| Success text on its tint | 4.5:1 | 5.4:1 | 8.8:1 |
| Warning text on its tint | 4.5:1 | 6.3:1 | 9.4:1 |
| Info text on its tint | 4.5:1 | 6.5:1 | 9.5:1 |
| Label on a success badge | 4.5:1 | 5.3:1 | 5.3:1 |
| Label on a warning badge | 4.5:1 | 9.1:1 | 9.1:1 |

**Data colours.** The graph is tide, the neighbour rule is amber, the size rule is the secondary text colour, and a partial year is dashed. Arrivals are always stamp red. Hits and misses also differ in shape (a filled stamp against a dashed outline; a filled dot against a ring on the map), never by colour alone.

## 4. Type

Two families, both under the SIL Open Font License, served from this site as WOFF2 ([`brand/fonts/`](brand/fonts)). No font CDN is called.

| Role | Family | Astryx | Notes |
| --- | --- | --- | --- |
| Hero | Space Grotesk 700 | custom, landing page only | clamp(38px, 5.6vw, 68px), line height 1.02, tracking −3% |
| Headings | Space Grotesk 700 | `Heading` levels 1 to 4 | Astryx type scale: base 16, ratio 1.2; tracking −1.5% |
| Body | Space Grotesk 400 | `Text` | `type="large"` for lead paragraphs, `type="supporting"` for captions |
| Eyebrow | IBM Plex Mono 400 | `Eyebrow` | 12 px, uppercase, tracking +8% |
| Numbers, ranks, years | IBM Plex Mono | `.num`, `hasTabularNumbers` | always tabular |
| Code | IBM Plex Mono | `CodeBlock`, `Text type="code"` | Cypher is highlighted by `ui/cypher.ts` |

Species are scientific names in italics, with the common name after it in secondary text when GBIF has one: *Harmonia axyridis* · Harlequin ladybird.

## 5. Space, radius, layout

- **Spacing:** Astryx's scale (`gap={4}` is 16 px). Components use steps 2 to 5 inside; page sections sit 10 apart.
- **Radius:** base 6 px, expanded by Astryx into inner, element, container and page radii.
- **Layout:** content is at most 1240 px wide. App pages are a 348 px settings rail and a fluid results column; the results column splits again into a list and a detail panel above 1180 px. Everything stacks into one column under 860 px.
- **Navigation:** Astryx `AppShell` and `TopNav`. Under the small breakpoint the links move into Astryx's own drawer, which traps focus and returns it on close.
- **Touch targets:** Astryx controls at `md` and above are at least 40 px tall; watch cards are far larger.

## 6. Components

### From Astryx, themed

| Need | Astryx component | Where |
| --- | --- | --- |
| Page chrome, mobile menu, skip link | `AppShell`, `TopNav`, `TopNavItem` | `ui/Shell.tsx` |
| Actions | `Button`, `IconButton` | everywhere; one `variant="primary"` per view |
| Choosing a place | `Selector` with search | `ui/controls.tsx` `PlacePicker` |
| Choosing a year or a group | `SegmentedControl` | `YearControl`, `GroupControl` |
| Finding a species | `Typeahead` with a Relate full-text search source | Species page |
| Caveats and explanations | `Banner` (`info`, `warning`) | `Note` |
| Labels on a card | `Badge` | group, spread, GBIF evidence |
| Tables | `Table` | routes, scorecard, query results |
| Code | `CodeBlock` with a Cypher language | `Cypher` |
| Hidden detail | `Collapsible` | `QueryStrip` |
| Loading | `Skeleton`, `ProgressBar`, button `isLoading` | every live view |
| Empty and not found | `EmptyState` | 404 |
| Feedback | `Toast` | "Link copied" |
| Layout and text | `VStack`, `HStack`, `Card`, `Heading`, `Text`, `Link`, `Icon` | everywhere |

### STOWAWAY's own

Each exists because Astryx has no equivalent. All live in `apps/web/src/ui/` and read Astryx tokens.

| Component | What it is | Rules |
| --- | --- | --- |
| `WatchCard` | One ranked species: rank, names, badges, its three strongest routes, and a score bar or a stamp | Never show a score without its routes. A real `<button>` with `aria-pressed`. |
| `Stamp` | Rotated outlined label, "ARRIVED 2004"; thumps in over 420 ms with overshoot | Only for an arrival inside the window. A miss gets a dashed "not recorded by 2010". |
| `Verdict` | The PASS or FAIL seal of the registered test | Never soften a FAIL. |
| `RouteMap` | Equirectangular world, places as dots, dotted arcs from sources to the target, optional marks | Every arc is also in a text list or table nearby. Arcs draw in 40 ms apart. |
| `Tally` | Horizontal bars for the graph and both rules, numbers inline | Never show the graph's bar alone. |
| `Intervals` | A dot and a 95% range per method | Used wherever a mean of 30 places is shown. |
| `QueryStrip` | "Relate ran this": query file, parameters, rows, milliseconds; opens to the Cypher | Under every live result. Never for a query that didn't run. |
| `Eyebrow`, `PageHeader`, `SectionHeader`, `Stat` | Page furniture | One `Heading level={1}` per page. |
| Settings grid | A heat table of the 75 robustness settings | The registered cell is outlined. |

**States.** Every live view has four designed states: loading (skeletons), empty (a banner that says what is empty and why), error (Relate's message, verbatim, in a warning banner) and ready.

## 7. Motion

| What | Timing |
| --- | --- |
| Hover, press | Astryx `fast`: 120 ms |
| Panels, menus | Astryx `medium`: 220 ms |
| Bars growing, arcs drawing | Astryx `slow`: 420 ms; arcs 40 ms apart |
| The ARRIVED stamp | 420 ms, `cubic-bezier(0.3, 1.6, 0.5, 1)`, one card at a time, 90 ms apart |
| Loading | the peek loop, until the graph is ready |

With `prefers-reduced-motion`, nothing scales, draws or peeks: everything appears in its end state.

## 8. Data display rules

- **Hit rate** is written "5.5 hits per 100 picks", never a bare percentage, so nobody reads it as accuracy.
- Always show the window: "Reveal 2001 to 2010", "not recorded by 2010".
- **Scores** are relative within one place and year. Show them as a bar and a rank, not as a probability.
- A mean over places comes with its interval or its place-by-place count.
- **Set aside, never hidden.** Species flagged as possibly native, and species GBIF already holds records of in the country, move to a collapsed group with the reason on each card.
- A place with no GBIF check says so, in amber.

## 9. Voice and copy

- Plain words, short sentences. "Arrived 2004", not "First record event observed in 2004".
- Name things by what people know: "species", "country", "first sighting".
- Numbers carry units and a comparison: "4 of 20 arrived within ten years (size rule: 3)".
- Never "AI predicts". It is a graph of past sightings, and the copy says so.
- Buttons are verbs: "Reveal 2001 to 2010", "Run it", "Copy link".
- A banner has a short title that can stand alone and one or two sentences under it.

## 10. Accessibility

- Astryx supplies the hard parts: focus management in menus and the mobile drawer, the skip link, ARIA for the selector, typeahead, segmented controls and tables.
- Our own interactive pieces are real buttons with `aria-pressed`; the map has an `aria-label` and a text equivalent.
- The focus ring is the accent colour at 4.8:1 or better on every surface (section 3).
- axe found two things our own contrast table had missed, both fixed: a heading level skipped on the landing page, and accent links on a muted card in light mode (4.4:1, now 5.1:1).
- Results that change announce themselves through polite live regions.
- **Tested:** `apps/web/e2e/` opens every page in both colour modes and runs axe-core on each; the contrast pairs run as unit tests. CI fails on any violation.

## 11. Surfaces

| Surface | Where | Built with |
| --- | --- | --- |
| Landing page | `/` | `apps/web`: Vite, React, Astryx |
| App: Watch list, Species, Routes, Scorecard, Engine | `/watch`, `/species`, `/routes`, `/scorecard`, `/engine` | `apps/web`, Relate WebAssembly in a worker |
| Docs | `/docs` | `apps/docs`: Fumadocs, coloured from the same brand tokens |
| README and repo | GitHub | `brand/` assets |
| Film | YouTube | Remotion, using `brand/tokens.json` |

## 12. References

- Astryx: [github.com/facebook/astryx](https://github.com/facebook/astryx), [astryx.atmeta.com](https://astryx.atmeta.com) (version 0.7.17; beta)
- Relate docs (version 1.5.0): [relatedb.ai/docs](https://relatedb.ai/docs/get-started/install); browser build: [`@relate/relate-wasm`](https://www.npmjs.com/package/@relate/relate-wasm)
- Data: FirstRecords v4.0, Seebens and Renard Truong, [Zenodo record 18759840](https://zenodo.org/records/18759840), CC BY 4.0; [GBIF](https://www.gbif.org) for present-day evidence and common names
- Fonts: [Space Grotesk](https://github.com/google/fonts/tree/main/ofl/spacegrotesk) and [IBM Plex Mono](https://github.com/google/fonts/tree/main/ofl/ibmplexmono), SIL Open Font License
- Contrast: [WCAG 2.2, success criteria 1.4.3 and 1.4.11](https://www.w3.org/TR/WCAG22/#contrast-minimum)
- Docs framework: [Fumadocs](https://fumadocs.dev)
- Rigour we hold ourselves to: [Prometheus](https://github.com/Rishikoli/prometheus) (sealed capsules, a published failure) and [Groundwork](https://github.com/Farouk1901/groundwork) (sealed forecasts, a live in-browser demo)
