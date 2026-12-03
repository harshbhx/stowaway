# STOWAWAY design system

Version 3, "the port of entry" (3 December 2026). Controls come from [Astryx](https://github.com/facebook/astryx), Meta's open-source design system. The place they stand in is ours.

STOWAWAY is a container terminal seen from the quay. Species ride in with cargo, so the site is built from the things cargo is made of: painted steel boxes with numbers stencilled on them, an arrivals board, a scanner, and a red stamp that means "this one got through". Night shift in dark mode, morning shift in light.

Version 2 was a competent dark dashboard that could have belonged to any product: one card style, a mono label above every heading, a single accent. Version 3 keeps the same components underneath and gives every screen the subject's own vocabulary. [docs/REDTEAM.md](docs/REDTEAM.md), round 3, lists what was wrong and what changed.

This file is the reference for the landing page, the app, the docs site, the film and the brand folder.

| Layer | Where | Source of truth |
| --- | --- | --- |
| Brand tokens: colour, paints, type, radius, motion | [`brand/tokens.json`](brand/tokens.json) | [`brand/tools/build_brand.py`](brand/tools/build_brand.py) |
| Astryx theme: brand tokens mapped to Astryx's semantic tokens, light and dark | [`apps/web/src/themes/stowaway/stowawayTheme.ts`](apps/web/src/themes/stowaway/stowawayTheme.ts) | `pnpm --filter @stowaway/web theme` rebuilds it |
| The place: scene, containers, board, stamps, charts | [`apps/web/src/styles/app.css`](apps/web/src/styles/app.css), [`apps/web/src/ui/`](apps/web/src/ui) | this file, sections 5 and 6 |
| Motion patterns | [`apps/web/src/fx/`](apps/web/src/fx) | this file, section 7 |

Change a brand value, run the brand script and `pnpm theme`, and every surface picks it up: logos, GIFs, the social card, the site and the docs.

## 1. Principles

1. **Build from the subject.** Containers, boards, stamps and a scanner. If a device could sit on any other product's page unchanged, it doesn't belong here.
2. **Show the path, not just the answer.** Every ranked species carries the places it would ride in from. A score without its routes is never shown.
3. **Misses stay on screen.** Reveal stamps hits in red and leaves misses visible and counted. Hit rates sit next to the simple rules and chance, never alone.
4. **Say what the data cannot.** A first sighting is when a species was noticed, not when it arrived. A caveat goes where the number is, in an amber banner, not in a footnote.
5. **Relate is visible.** Every answer has a query strip under it, and the pill in the top bar names each query as it finishes.
6. **One colour, one meaning.** Section 3 gives every colour a single job. Stamp red is never decoration.
7. **One moment per page.** Each page has a single piece of motion that explains something. Everything else is still.
8. **Use the system for controls.** If Astryx has a control for it, use that control, themed.

## 2. Brand

### The mark

A shipping container with a small red bug peeking over its top edge: the thing nobody declared.

![Construction of the mark](brand/logo/construction-1024.png)

The mark is drawn on an 8-unit grid inside a 200 by 200 box (one unit, *u*, is 8):

| Part | Measure |
| --- | --- |
| Container | 19*u* wide, 11*u* tall, stroke 1*u*, corner radius 1.5*u* |
| Ribs | three, 1*u* wide, 4.5*u* between centres, the middle one on the centre line |
| Stowaway | dome of radius 3*u* resting on the container's top edge; eyes 0.5*u*; antennae stroke 1*u* |
| Balance | the drawing is 140 tall and sits with 30 above and 30 below |
| Clear space | 3*u* (one dome radius) on every side: the dashed box above |

### The mark, moving

![The animated mark](brand/gif/mark.gif)

One six-second loop tells the whole product: the stowaway looks left and right, sees the scanner coming and ducks into the container; the beam sweeps across and shows its outline anyway; when the light has gone it peeks back out.

| Time | What happens |
| --- | --- |
| 0.0 to 1.8 s | Looks left, looks right, blinks |
| 1.95 s | The scanner's beam enters. Eyes widen, a small hop, then it drops inside in a quarter of a second |
| 1.95 to 3.65 s | The beam crosses the container at a steady speed. Each rib lights as the beam passes it. At the centre, the hidden stowaway shows as a dashed red outline |
| 3.8 to 4.9 s | Antennae first, a pause, then all the way up with a little overshoot and a tilt |
| 5.4 s | Blinks, and rests |

The loop is defined once, as keyframe tracks in [`brand/tools/build_brand.py`](brand/tools/build_brand.py). The same tracks are written out as CSS keyframes inside the animated SVGs and sampled frame by frame for the GIF and MP4, so the three can't drift apart. The site inlines the same layers and keyframes (`apps/web/src/ui/Mark.tsx`), coloured by the theme.

| Where | How it plays |
| --- | --- |
| Top bar | Once when a page opens, and again when the pointer returns to it |
| Loading the graph | Loops: the scanner is the progress |
| Closing band, not-found page | Loops, standing on the quay |
| README, docs | `brand/logo/lockup-animated-*.svg`, looping |
| Reduced motion | Still, in its resting pose |

### Lockups

![Lockup](brand/logo/lockup-light-1200.png)

The wordmark is Overpass Black, all caps, converted to outlines: road-sign lettering for a product about routes. In the horizontal lockup its cap height equals the container's height and they share a baseline, so only the stowaway rises above the cap line. The gap between mark and wordmark is 4*u*. In the stacked lockup the wordmark is exactly as wide as the container.

| Asset | File | Use |
| --- | --- | --- |
| Mark | `brand/logo/mark-{dark,light,mono-dark,mono-light}.svg` | Avatars, small spaces |
| Animated mark | `brand/logo/mark-animated-{dark,light}.svg` | Anywhere an image can move |
| Lockup | `brand/logo/lockup-*.svg`, `lockup-animated-{dark,light}.svg` | Footer, README, slides |
| Stacked lockup | `brand/logo/stacked-*.svg` | Square spaces, Devpost thumbnail |
| Wordmark | `brand/logo/wordmark-*.svg` | Where the mark already appears nearby |
| Construction sheet | `brand/logo/construction.svg` | This document |
| App icon | `brand/logo/app-icon.svg`, `app-icon-1024.png` | Social avatars |
| Favicon | `brand/favicon/` | Browser tabs |
| Social card | `brand/social/social-preview.png` (1280 by 640) | GitHub social preview, Open Graph |
| Mark loop | `brand/gif/mark.gif`, `mark.mp4` | Where SVG animation isn't allowed; the film's sting |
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
- Loop the animated mark next to text someone is reading. It loops only where waiting or arriving is the point.

## 3. Colour

Dark is the default: the terminal on the night shift. Light is the morning shift, harbour haze and white boards, for print, daylight and anyone who asks for it.

### Every colour has one job

| Job | Colour | Never used for |
| --- | --- | --- |
| It arrived; the stowaway; the one main action | `stamp` `#FF6B5E` (dark), `stampInk` `#C2372B` (light) | Decoration, charts, links to nowhere important |
| A test passed; nothing found | `tide` `#5FD0A0`, `tideInk` `#1E7A55` | Our method's bars: a chart colour must not look like a verdict |
| Read this before you trust the number | `amber` `#E8B45A`, `amberInk` `#8A5A00` | Selection or highlight |
| What the scanner picked out: the score bar, the selected row, step numbers | `lamp` `#FFB54A`, `lampInk` `#B56A00` | Status of any kind |
| Categories and scenery | the eight container paints below | Status of any kind |

### Surfaces and text

| Brand token | Hex | Role |
| --- | --- | --- |
| `ink` | `#0F1B2D` | Page (dark), text (light) |
| `night` | `#0A1421` | The top of the sky in a scene (dark) |
| `board` | `#0B1524` | An arrivals board (dark): a shade under the page |
| `deck` | `#16263D` | Raised panels (dark) |
| `hold` | `#1D3150` | Popovers and menus (dark) |
| `rule` | `#2A4363` | Tracks and skeletons (dark); never text |
| `fog` | `#9DB0C9` | Secondary text (dark) |
| `paper` | `#F4F1EA` | Text (dark); chalk markings on dark paints |
| `mist` | `#E7EDF1` | Page (light) |
| `card` | `#FFFFFF` | Boards and panels (light) |
| `slate` | `#4A5D78` | Secondary text (light) |

### Container paints

Real containers come in a handful of loud, flat colours. They are STOWAWAY's categorical palette.

| Paint | Hex | Markings on it | Stands for |
| --- | --- | --- | --- |
| `signal` | `#F2762E` | ink | The route graph in every chart |
| `cobalt` | `#3E7BFA` | chalk | The neighbour rule in every chart |
| `reefer` | `#DDE6EA` | ink | The size rule in every chart |
| `kelp` | `#27A376` | ink | Plants |
| `mustard` | `#EBC043` | ink | Insects |
| `sky` | `#62C3E8` | ink | Other animals and more |
| `magenta` | `#D9418C` | chalk | Scenery only |
| `oxide` | `#B44A33` | chalk | Scenery only |

A group's paint is always a small square next to the group's name; the name carries the meaning. Numbers stencilled on a container are large text and meet 3:1 on every paint. The small label on a container sits on a dark plate, like a container's data plate, so it meets 4.5:1 whatever the paint. Both rules are unit tests.

### How brand colours map to Astryx tokens

| Astryx token | Light | Dark |
| --- | --- | --- |
| `--color-background-body` | mist | ink |
| `--color-background-card`, `-surface` | card | deck |
| `--color-background-popover` | card | hold |
| `--color-text-primary` / `-secondary` | ink / slate | paper / fog |
| `--color-accent`, focus ring | stampInk | stamp |
| `--color-text-accent` (links, stamps) | `#B02E22`, a shade darker so links pass on muted panels | stamp |
| `--color-on-accent` | white | ink |
| `--color-success`, green family | tideInk | tide |
| `--color-warning`, yellow family | amber, amberInk | amber |
| `--color-info`, blue family | slate blue `#335C8E` | `#3F6CA6`, `#8DB4E6` |

Info banners use the brand's own blue-greys rather than a second bright hue. Errors keep Astryx's default red; they are rare and must not look like an arrival stamp.

### Measured contrast

Every pair the interface relies on, measured with the WCAG 2.2 formula from the built theme. Translucent tints are flattened onto their background first. The same list runs as a test (`apps/web/src/themes/stowaway/contrast.test.ts`) together with the paint and scanner-amber rules, so an edit that breaks a pair fails CI.

| Pair | Needs | Dark | Light |
| --- | --- | --- | --- |
| Text on the page | 4.5:1 | 15.3:1 | 14.6:1 |
| Text on a card | 4.5:1 | 13.5:1 | 17.3:1 |
| Secondary text on the page | 4.5:1 | 7.8:1 | 5.7:1 |
| Secondary text on a card | 4.5:1 | 6.9:1 | 6.7:1 |
| Secondary text on a muted card | 4.5:1 | 6.7:1 | 5.1:1 |
| Accent text and stamps on the page | 4.5:1 | 6.2:1 | 5.5:1 |
| Accent text and stamps on a card | 4.5:1 | 5.5:1 | 6.4:1 |
| Accent text on a muted card | 4.5:1 | 5.3:1 | 4.9:1 |
| Text on a muted card | 4.5:1 | 13.2:1 | 13.1:1 |
| Label on the primary button | 4.5:1 | 6.2:1 | 5.4:1 |
| Primary button against the page | 3:1 | 6.2:1 | 4.6:1 |
| Focus ring against the page | 3:1 | 6.2:1 | 4.6:1 |
| Focus ring against a card | 3:1 | 5.5:1 | 5.4:1 |
| Emphasised border on a card | 3:1 | 3.9:1 | 3.7:1 |
| Pass mark (tide) on the page | 3:1 | 9.1:1 | 4.5:1 |
| Caution mark (amber) on a card | 3:1 | 8.1:1 | 5.9:1 |
| Success text on its tint | 4.5:1 | 5.4:1 | 8.8:1 |
| Warning text on its tint | 4.5:1 | 6.3:1 | 9.4:1 |
| Info text on its tint | 4.5:1 | 6.5:1 | 9.5:1 |
| Label on a success badge | 4.5:1 | 5.3:1 | 5.3:1 |
| Label on a warning badge | 4.5:1 | 9.1:1 | 9.1:1 |

Hits and misses also differ in shape (a boxed stamp against plain words; a filled dot against a ring on the map), never by colour alone. In light mode a painted chart unit keeps a dark edge, so its shape reads on white whatever its paint.

## 4. Type

Two families, each chosen for what this product is, not for how it looks in a mood board. Both are under the SIL Open Font License and served from this site as WOFF2 ([`brand/fonts/`](brand/fonts)). No font CDN is called.

| Voice | Family | Why this one | Used for |
| --- | --- | --- | --- |
| Signage | Overpass, 800 to 900 | It descends from Highway Gothic, the lettering on road signs. STOWAWAY is about routes, and its titles should read like the signs along one | The wordmark, page titles, the hero, board titles, ranks, numbers on containers, stamps |
| Reading | Atkinson Hyperlegible Next, 400 to 700, roman and italic | Drawn by the Braille Institute so that letters that look alike (I, l and 1; 0 and O) never do. The people this is for read species lists in the field, sometimes on a phone in the sun | Everything read; every Astryx control; scientific names in its italic |
| Code | Atkinson Hyperlegible Mono | The same legibility, for Cypher | Query files, hashes, the graph pattern |

Atkinson's zero carries a slash. That is the point of the face, so it stays: in a table of years and scores, 0 is never mistaken for O. Large numbers are set in Overpass, which has a plain zero.

Titles are in sentence case at weight 800, tracked −1.2%. Capitals are kept for the things that are capitals in the world: board titles, stamps and the wordmark.

What earlier versions used, and why they went: Space Grotesk (v1 and v2) is the default "technical" face of a thousand landing pages. Big Shoulders with IBM Plex Sans and Newsreader italic (v3) looked designed rather than meant: three voices where two do the job, and a condensed poster face that had nothing to do with roads.

## 5. The place

- **Scene.** A strip of sky over the quay, with ship-to-shore cranes as a far silhouette. The landing page opens with the full scene; every other page is headed by a short one (`PageHead`) that carries its title as signage, one sentence and the page's controls. Dusk in dark mode, morning haze in light. The sky is plain CSS gradients.
- **The quay.** A 4 px line with fenders under it and lamp reflections on the water. It is the ground everything stands on: scenes end on it, the footer starts with it, and section rules repeat it.
- **Containers.** The unit of the whole design (`Crate`). A container is one number and what it counts: corrugated wall, rails, corner castings, a stencilled figure and a label plate. On the landing page they stand in three stacks (`Yard`) and carry the headline numbers; the stowaway sits on the tallest stack and ducks when the scanner passes.
- **The arrivals board.** Every ranked list is a board (`.board`): split-flap tiles for the place code and the year, a signage title, then one line per species with its rank, names, the places it would ride in from, its odds and, after Reveal, what happened. A board responds to its own width with container queries, so the same component works full-width under the hero and beside a dossier.
- **The dossier.** The panel beside a board for the selected line, with a lamp-coloured top edge: the scanner has picked this one out.
- **The story.** The landing page explains the model on one pinned map in five steps (`ui/Story.tsx`): 267 places; the Asian tiger mosquito's journey to 2000; the insect routes into Spain learned from 1991 to 2000; the five routes the mosquito already sits on; ARRIVED 2004. Every number on it comes from Relate in the tab. The pattern is the newsroom scrollytelling map (a sticky graphic, passages that scroll past it), done with `position: sticky` and one IntersectionObserver.
- **The top bar.** Sticky and blurred over the scene, with a hairline under it. The open page is marked by a lamp-coloured bar on the bar's bottom edge, as a quay marker, not a filled pill.
- **The footer: the harbour office.** The mark and one sentence; three short columns (Use it, Read it, Check it) that link to every page, the pre-registration, the sealed forecasts, the red-team log and this file; the data credits; and the word STOWAWAY set very large and very faint, cut off by the bottom of the page like a name painted on a hull.
- **The customs desk.** The Ask page (`pages/Ask.tsx`, `styles/ask.css`) files a question like a manifest line in signage type, keeps the agent's work as a logbook on the board surface (numbered entries, because each step really is the next call in order; an action's number fills with lamp amber, since it did something), and gives the answer as a dossier with the lamp edge, the same object the watch list uses for what the scanner picked out. Every step opens to the `QueryStrip` of each query it ran. Answers are light markdown rendered to React elements, never HTML.
- **The first answer.** The landing page opens on the visitor's own country (from the browser's language setting, nothing looked up) as an arrivals board stamped NOW (`ui/QuickBoard.tsx`): the sealed forecast's top 10 at once, then Relate's live answer with its routes, and a line saying whether the two match. Each row ends in **Ask why**.
- **The graph.** The Relate graph itself is drawn wherever it explains something (`ui/GraphView.tsx`): species on the left, the places they are already recorded in, and the routes from those places into the target, laid out as the exact Cypher pattern the watch list matches, `(:Taxon)-[:RECORDED_IN]->(:Region)-[:ROUTE]->(:Region)`. Line thickness is route strength. Point at or tab to a species or a place to follow its paths and see its score. It is on the landing page, behind a Board/Graph switch on every watch list, and on the engine page for any country, year and group, next to a schema diagram whose counts Relate computes in the tab (`ui/SchemaView.tsx`).
- **The docs.** The same port: the sidebar is a quiet board and the open page carries the lamp edge; every page title is signage over a quay line; cards are containers with a painted top rail; tables read like a manifest; the introduction opens on a yard of containers (`<Yard>` in MDX); the top bar carries the animated lockup.
- **Layout.** Content is at most 1280 px wide and left-aligned. App pages are a board and a 420 px dossier; everything stacks into one column under 1180 px.
- **Radius.** 3 to 4 px on our own surfaces: steel, not pills. Astryx controls use a 4 px base.
- **Navigation.** Astryx `AppShell` and `TopNav`. Under the small breakpoint the links move into Astryx's own drawer, which traps focus and returns it on close.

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
| Tables | `Table` | routes, scorecard, query results |
| Code | `CodeBlock` with a Cypher language | `Cypher` |
| Hidden detail | `Collapsible` | `QueryStrip` |
| Loading | `Skeleton`, `ProgressBar`, button `isLoading` | every live view |
| Feedback | `Toast` | "Link copied" |
| Layout and text inside controls | `HStack`, `Text`, `Link`, `Icon` | where a control needs them |

### STOWAWAY's own

All live in `apps/web/src/ui/` and read brand and Astryx tokens.

| Component | What it is | Rules |
| --- | --- | --- |
| `Mark`, `BrandMark` | The animated mark, inline | Section 2 says where it may loop |
| `Scene`, `PageHead` | Sky, cranes, quay; a page's title, sentence and controls | One per page, at the top. The landing page may close with a second |
| `Crate`, `Yard` | A container carrying a number; stacks of them | Only for a number worth stencilling: at most five in a yard, four in a row |
| Board, `WatchCard`, `BoardCols` | The arrivals board and one line on it | Never a score without its routes. A line is a real `<button>` with `aria-pressed` |
| `Chip` | A square of a group's paint with the group's name | The name is always there |
| `Stamp` | "ARRIVED 2004", boxed, rotated, slammed in | Only for an arrival inside the window. A miss is plain words that flip in |
| `Verdict` | The PASS or FAIL stamp of the registered test | Never soften a FAIL |
| `RouteMap` | Equirectangular world, places as dots, dotted lamp-coloured arcs into the target, optional marks | Every arc is also in a text list or table nearby |
| `Tally` | A chart that counts in containers: one box is one unit | Never show the graph's row alone |
| `Intervals` | A square and a 95% range per method | Used wherever a mean of 30 places is shown |
| `QueryStrip` | "Relate ran this": query file, parameters, rows, milliseconds; opens to the Cypher | Under every live result. Never for a query that didn't run |
| Settings grid | A heat table of the 75 robustness settings | The registered cell is outlined |

### Motion patterns, and where they come from

These live in `apps/web/src/fx/`. Each is a small rewrite of a pattern from an open component library, kept only because it means something here. Nothing was installed wholesale.

| Component | Pattern | Why it is here |
| --- | --- | --- |
| `SplitFlap` | [React Bits](https://reactbits.dev), Split Flap Text | A board's place code and year flip when you change them, as a real arrivals board does |
| `CountUp` | React Bits, Count Up | Numbers on containers count up once, as the containers land |
| `Decrypt` | React Bits, Decrypted Text | The sealed forecasts' hash resolves out of noise: a seal being read |
| `Island` | [beUI](https://beui.dev), Dynamic Island | The pill in the top bar stretches to name each Relate query as it finishes, with its rows and milliseconds |
| `Stamp` | Our own (first built for Probate) | An arrival is stamped |

What we looked at and left out: cursor effects, tilt cards, spotlight cards, marquees, shader backgrounds and bento grids. None of them says anything about cargo or species. [docs/RESEARCH.md](docs/RESEARCH.md), E13, has the survey.

**States.** Every live view has four designed states: loading (skeletons, or the scanning mark while the graph loads), empty (a banner that says what is empty and why), error (Relate's message, verbatim, in a warning banner) and ready.

## 7. Motion

One moment per page; everything else is still.

| Page | The moment |
| --- | --- |
| Landing | Containers are lowered onto the quay one after another and their numbers count up; the scanner passes; the board's outcomes are stamped in order; the story map changes with each passage scrolled |
| Watch list, Species | Reveal: stamps slam down the board 90 ms apart, misses flip in, the tally's containers land |
| Scorecard | The seal's hash resolves when it scrolls into view |
| Engine | The pill in the top bar names each query you run |
| Everywhere | The mark plays once in the top bar; flap tiles flip when the place or year changes |

| What | Timing |
| --- | --- |
| Hover, press | Astryx `fast`: 120 ms |
| Panels, menus | Astryx `medium`: 220 ms |
| A container landing | 620 ms, `cubic-bezier(0.2, 0.8, 0.2, 1)`, 110 ms apart |
| The ARRIVED stamp | 420 ms, `cubic-bezier(0.3, 1.6, 0.5, 1)`, 90 ms apart |
| A flap | 80 ms per half, two glyphs in between, 50 ms between tiles |
| The engine pill | a spring, 0.7 s, bounce 0.2; text in with a blur |
| The mark's loop | 6 s (section 2) |
| The yard's scanner | once every 9 s |

With `prefers-reduced-motion`, nothing lands, flips, counts or scans: everything appears in its end state.

## 8. Data display rules

- **Hit rate** is written "5.5 hits per 100 picks", never a bare percentage, so nobody reads it as accuracy. In a tally, one container is one hit per 100.
- Always show the window: "Reveal 2001 to 2010", "not recorded by 2010".
- **Scores** are relative within one place and year. Show them as a bar and a rank, not as a probability.
- A mean over places comes with its interval or its place-by-place count.
- **Set aside, never hidden.** Species flagged as possibly native, and species GBIF already holds records of in the country, move to a collapsed board with the reason on each line.
- A place with no GBIF check says so, in amber.

## 9. Voice and copy

- Plain words, short sentences. "Arrived 2004", not "First record event observed in 2004".
- Name things by what people know: "species", "country", "first sighting". The board's column is "Riding in from", not "Source regions".
- Numbers carry units and a comparison: "4 of 20 arrived within ten years (size rule: 3)".
- Never "AI predicts". It is a graph of past sightings, and the copy says so.
- Buttons say what happens and nothing else: "Reveal 2001 to 2010", "Run it", "Copy link". No arrows.
- A heading stands on its own. Nothing is printed above it.
- A banner has a short title that can stand alone and one or two sentences under it.

## 10. Accessibility

- Astryx supplies the hard parts: focus management in menus and the mobile drawer, the skip link, ARIA for the selector, typeahead, segmented controls and tables.
- Our own interactive pieces are real buttons with `aria-pressed`; the map has an `aria-label` and a text equivalent.
- Scenery (cranes, quay, scanner, the yard's stowaway) is hidden from assistive technology. A counting number and a flap tile always carry their final value as text.
- The focus ring is the accent colour at 4.6:1 or better on every surface (section 3).
- Results that change announce themselves through polite live regions. The engine pill does not: it changes too often.
- **Tested:** `apps/web/e2e/` opens every page in both colour modes and runs axe-core on each; the contrast pairs, paint rules and scanner-amber rules run as unit tests. CI fails on any violation. On its first run against version 3, axe found two things, both fixed: the footer was a second `contentinfo` inside `main`, and footer text on the light-mode water was 4.2:1.

## 11. Surfaces

| Surface | Where | Built with |
| --- | --- | --- |
| Landing page | `/` | `apps/web`: Vite, React, Astryx, Motion |
| App: Watch list, Species, Routes, Scorecard, Engine | `/watch`, `/species`, `/routes`, `/scorecard`, `/engine` | `apps/web`, Relate WebAssembly in a worker |
| Docs | `/docs` | `apps/docs`: Fumadocs, with the same fonts and colours |
| README and repo | GitHub | `brand/` assets |
| Film | YouTube | Remotion, using `brand/tokens.json` |

## 12. References

- Astryx: [github.com/facebook/astryx](https://github.com/facebook/astryx), [astryx.atmeta.com](https://astryx.atmeta.com) (version 0.7.17; beta)
- React Bits: [reactbits.dev](https://reactbits.dev), [github.com/DavidHDev/react-bits](https://github.com/DavidHDev/react-bits) (MIT with Commons Clause). Patterns: Split Flap Text, Count Up, Decrypted Text
- beUI: [beui.dev](https://beui.dev), [github.com/starc007/ui-components](https://github.com/starc007/ui-components) (MIT). Pattern: Dynamic Island
- Motion: [motion.dev](https://motion.dev) (MIT), for springs and presence
- Relate docs (version 1.5.0): [relatedb.ai/docs](https://relatedb.ai/docs/get-started/install); browser build: [`@relate/relate-wasm`](https://www.npmjs.com/package/@relate/relate-wasm)
- Data: FirstRecords v4.0, Seebens and Renard Truong, [Zenodo record 18759840](https://zenodo.org/records/18759840), CC BY 4.0; [GBIF](https://www.gbif.org) for present-day evidence and common names
- Fonts: [Overpass](https://github.com/RedHatOfficial/Overpass) and [Atkinson Hyperlegible Next and Mono](https://www.brailleinstitute.org/freefont/), SIL Open Font License
- Contrast: [WCAG 2.2, success criteria 1.4.3 and 1.4.11](https://www.w3.org/TR/WCAG22/#contrast-minimum)
- Docs framework: [Fumadocs](https://fumadocs.dev)
- Our own earlier work this borrows from: Probate (a stamp that slams in once; one accent with one meaning), Purna (a sky drawn in CSS so nothing blocks the main thread), Lost and Found Desk (a place, not a page)
- Rigour we hold ourselves to: [Prometheus](https://github.com/Rishikoli/prometheus) (sealed capsules, a published failure) and [Groundwork](https://github.com/Farouk1901/groundwork) (sealed forecasts, a live in-browser demo)
