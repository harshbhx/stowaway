# STOWAWAY design system

Version 4, "Night watch" (4 December 2026). Controls come from [Astryx](https://github.com/facebook/astryx), Meta's open-source design system. The discipline comes from Linear.

Version 3 built every screen out of a container terminal: painted boxes, cranes, split-flap boards, red stamps. It was distinctive, and it read as a theme park: the decoration competed with the list, which is the product. Version 4 keeps the subject in one place, the globe, and makes everything else quiet. The reference is Linear's marketing system, read from its published analysis at [getdesign.md/linear.app/design-md](https://getdesign.md/linear.app/design-md): a near-black canvas with a four-step surface ladder, hairline borders instead of shadows, one chromatic accent used sparingly, and the product itself as the hero. Vercel's Geist (mono for code only), Raycast (one bright moment per page) and GitHub's dotted globe were read alongside it.

This file is the reference for the site, the docs, the brand folder and the film.

| Layer | Where | Source of truth |
| --- | --- | --- |
| Brand tokens: colour, label colours, type, radius, motion | [`brand/tokens.json`](brand/tokens.json) | [`brand/tools/build_brand.py`](brand/tools/build_brand.py) |
| Astryx theme: brand tokens mapped to Astryx's semantic tokens, light and dark | [`apps/web/src/themes/stowaway/stowawayTheme.ts`](apps/web/src/themes/stowaway/stowawayTheme.ts) | `pnpm --filter @stowaway/web theme` rebuilds it |
| Layout, the list, the globe, outcome marks, charts | [`apps/web/src/styles/app.css`](apps/web/src/styles/app.css), [`apps/web/src/ui/`](apps/web/src/ui) | this file, sections 5 and 6 |
| Land dots for the globe | [`apps/web/public/graph/land.json`](apps/web/public/graph/land.json) | [`apps/web/scripts/land-dots.py`](apps/web/scripts/land-dots.py), from Natural Earth |

Change a brand value, run the brand script and `pnpm theme`, and every surface picks it up: logos, GIFs, the social card, the site and the docs.

## 1. Principles

1. **The list is the product.** The first screen answers the question in the headline: the globe turns to your country and the live list sits right under it, framed as the product it is. Nothing decorative stands between a visitor and their list.
2. **One picture.** The dotted globe is the only illustration on the site. It always shows real routes from the graph, never a stock image.
3. **Show the path, not just the answer.** Every ranked species carries the places it would ride in from. A score without its routes is never shown.
4. **Misses stay on screen.** Reveal marks hits in green and leaves misses visible and counted. Hit rates sit next to the simple rules and chance, never alone.
5. **Say what the data cannot.** A caveat goes where the number is, in a yellow banner, not in a footnote.
6. **Relate is visible.** Every answer has a query strip under it, and the pill in the top bar names each query as it finishes.
7. **One colour, one meaning.** Lavender is the forecast and the action, green is an outcome, yellow is a caution. Section 3 has the full table.
8. **Quiet by default.** Hairlines, not shadows. Medium and semibold, never black weights. Motion only where something changed.
9. **Use the system for controls.** If Astryx has a control for it, use that control, themed.

## 2. Brand

### The mark

A shipping container with a small lavender bug peeking over its top edge: the thing nobody declared.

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
| 1.95 to 3.65 s | The beam crosses the container at a steady speed. Each rib lights as the beam passes it. At the centre, the hidden stowaway shows as a dashed outline |
| 3.8 to 4.9 s | Antennae first, a pause, then all the way up with a little overshoot and a tilt |
| 5.4 s | Blinks, and rests |

The loop is defined once, as keyframe tracks in [`brand/tools/build_brand.py`](brand/tools/build_brand.py). The same tracks are written out as CSS keyframes inside the animated SVGs and sampled frame by frame for the GIF and MP4, so the three can't drift apart. The site inlines the same layers and keyframes (`apps/web/src/ui/Mark.tsx`), coloured by the theme.

| Where | How it plays |
| --- | --- |
| Top bar | Once when a page opens, and again when the pointer returns to it |
| Loading the graph | Loops: the scanner is the progress |
| Not-found page | Loops |
| README, docs | `brand/logo/lockup-animated-*.svg`, looping |
| Reduced motion | Still, in its resting pose |

### Lockups

![Lockup](brand/logo/lockup-light-1200.png)

The wordmark is Inter Display at weight 640, all caps with 2% tracking, converted to outlines. In the horizontal lockup its cap height equals the container's height and they share a baseline, so only the stowaway rises above the cap line. The gap between mark and wordmark is 4*u*. In the stacked lockup the wordmark is exactly as wide as the container.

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
| Outcome loop | `brand/gif/stamp-arrived.gif` | README "how Reveal works": a row and its green Arrived mark |

### Sizes

| Size | Use |
| --- | --- |
| 48 px and up | The full mark |
| 16 to 32 px | `brand/favicon/favicon.svg`: thicker strokes, two ribs, no eyes |
| Below 16 px | Don't use the mark |

The lockup needs at least 120 px of width; below that, use the mark alone.

### Don't

- Recolour the bug anything but the accent (ink or paper in the mono versions).
- Put the mark on a photo or a busy background. Use the app icon, which carries its own tile.
- Stretch, rotate, outline or add a shadow.
- Move the bug, add a second one, or give it a mouth.
- Set a tagline inside the lockup.
- Loop the animated mark next to text someone is reading. It loops only where waiting or arriving is the point.

## 3. Colour

### Every colour has one job

| Colour | Hex (dark / light) | Job |
| --- | --- | --- |
| Canvas | `#010102` / `#FFFFFF` | The page |
| Surface 1 to 3 | `#0F1011`, `#141516`, `#18191A` / `#F7F8F8`, `#F0F1F3` | Cards and the product frame; hovered and featured cards; inputs and code wells |
| Hairline | `#23252A` / `#E3E5E8` | Every border. Depth comes from the surface ladder, not from shadow |
| Ink | `#F7F8F8`, `#D0D6E0`, `#8A8F98`, `#62666D` / `#0F1011`, `#3C4149`, `#5E636B`, `#A0A4AB` | Four text tiers: headlines and names; secondary; captions and meta; disabled only |
| Lavender (accent) | `#5E6AD2`, hover `#828FFF` / text `#4E57BF` | The primary action, focus, the selected row, score bars, the routes on the globe. Never decoration |
| Green (arrived) | `#4CC38A` / `#1C7A4A` | It happened: Arrived, Passed, a GBIF check that came back clear |
| Yellow (caution) | `#F2C94C` / `#8A6100` | Read this before you trust the number |
| Red | `#EB5757` | Errors only |

### Label colours

Linear's own label set marks categories: a species group, a method in a chart. They appear as a 7 px dot or a small square, always beside the name they colour, never alone.

| Label | Hex | Used for |
| --- | --- | --- |
| Orange | `#F2994A` | Insects |
| Teal | `#26B5CE` | Plants |
| Purple | `#BB87FC` | Other groups |
| Blue | `#4EA7FC` | The neighbour rule |
| Grey | `#95A2B3` | The size rule |

The route graph itself is drawn in the accent, because it is the forecast.

### How brand colours map to Astryx tokens

`stowawayTheme.ts` maps each token as a [light, dark] pair: body to canvas, card and surface to surface 1, popover to surface 2, accent to lavender (text accent `#828FFF` on dark so it reads at 4.5:1), success to the arrived green, warning to the caution yellow, info to the lavender family. Borders are the hairline; the emphasised border is `#62666D`.

### Measured contrast

`apps/web/src/themes/stowaway/contrast.test.ts` resolves every pair from the built theme and fails the build below WCAG 2.2: 4.5:1 for text, 3:1 for graphics and focus. Every label colour is checked at 3:1 against the canvas and surface 1; the accent and the arrived green are checked on cards in both modes.

## 4. Type

| Face | Role | Settings |
| --- | --- | --- |
| Inter, with its optical-size axis | Everything: headlines use the Display cut automatically (`font-optical-sizing: auto`), reading text the Text cut | Features `cv11` and `ss03`; tabular figures for every number |
| Geist Mono | Cypher, file names, hashes, IDs and scores only | Never for labels or eyebrows |

| Style | Size | Weight | Tracking |
| --- | --- | --- | --- |
| Hero | 40 to 64 px | 600 | -0.032em |
| Page title | 34 to 52 px | 600 | -0.03em |
| Section heading | 28 to 40 px | 600 | -0.028em |
| Card title | 16 to 21 px | 600 | -0.012 to -0.018em |
| Lede | 17 to 19 px | 400 | -0.006em |
| Body | 16 px, line height 1.6 | 400 | 0 |
| Caption | 12.5 to 14 px | 400 or 500 | 0 |

Scientific names are set in Inter italic at 500. Sentence case everywhere; no all-caps labels. Fonts are served from the site (`brand/fonts/`), Latin and Latin Extended, under the SIL Open Font License.

## 5. Layout

Two frames, for two audiences.

| Frame | Pages | Layout |
| --- | --- | --- |
| The site, for anyone arriving | Start page, For judges, Scorecard, Engine room, not found | A sticky top bar, translucent with a hairline: the mark on the left, four links in the centre, the mode switch, GitHub and **Open the app** on the right. A full menu under 860 px |
| The app, for someone using it | Overview, Map of routes, Watch list, Follow a species, Ask, Shortlist | Astryx's app shell with a sidebar: the mark, **Your place** (the one place picker), the views in two sections, the graph's status card, links to the judges' page and the user guide. A drawer on phones |

- **The visitor's place** is picked once (start page or sidebar), kept in the browser, and every app page starts there. An address with `?place=` still shows that place, with a button back to yours.
- **Start page**: the question, centred, with the place picker and one button; the globe rising under it with two floating cards (most likely next, strongest route in); the list in a product frame overlapping the globe; then how it works, the track record, the journey, who it is for, questions, and a closing band.
- **Overview**: a title and actions (copy link, CSV, open the full list); four stat cards; the map and the top ten side by side; then Ask, the track record and the shortlist.
- **Map of routes**: the map large on the left, a side column with the chosen route, the strongest routes and what is within 800 km; the stepping-stone places under it.
- Containers: 1200 px on the site, 1320 px in the app. Sections are 64 to 104 px apart on the site, cards 16 px apart in the app.

## 6. Components

### From Astryx, themed

Buttons (primary is the lavender fill; secondary a surface-2 fill), segmented controls, selectors with search, typeahead, text area, switch, tables, banners, toasts, skeletons, code blocks, the app shell and its top nav. The top bar is sticky, translucent with a 16 px blur, a hairline under it, and the open page as a surface-2 pill.

### STOWAWAY's own

| Part | File | What it is |
| --- | --- | --- |
| Country map | `ui/CountryMap.tsx` | Natural Earth country shapes (world-atlas, 110m) on an Equal Earth projection. Places with a route into the chosen place are shaded by strength; arcs for the strongest 30; dots for islands and regions without a shape. Zoom, pan, tooltips, click to pick. Used on the overview, the map, the watch list and species |
| Globe | `ui/Globe.tsx` | Canvas. 4,884 land dots on a near-equal-area grid, an orthographic view turned to the chosen place, arcs along great circles lifted towards the middle, one slow light per route. Drag to turn it. Colours from CSS variables |
| The list | `ui/WatchCard.tsx`, `.board` | Rank, species (italic), common name, group dot, the places it rides in from, a 4 px score bar in the accent, and the outcome |
| Outcome mark | `Stamp` in `ui/kit.tsx` | A green pill, "Arrived 2004", or quiet text, "Not recorded by 2010" |
| Verdict | `Verdict` in `ui/kit.tsx` | A green "Passed" pill with a check |
| Stats | `ui/Stats.tsx` | A number and what it counts, in hairline tiles |
| Tally | `Tally` in `ui/kit.tsx` | One 14 px square per hit, empty squares up to the list's length |
| Sidebar and status | `ui/Shell.tsx` | The app frame; the status card shows each step of the first build with a progress bar, then "Graph ready" |
| Loading card | `Loader` in `ui/kit.tsx` | The steps of the first build, ticked off as they finish |
| Architecture | `ui/Architecture.tsx` | The system diagram on the judges' page |
| Dossier | `.dossier` | The panel beside a list: the chosen species, its routes and its map |
| Status pill | `fx/Island.tsx` | Names each Relate query as it finishes, with rows and milliseconds |
| Ask | `pages/Ask.tsx`, `styles/ask.css` | The question as an accent bubble, the run log as numbered steps, the answer on a card with an accent rule |

## 7. Motion

| Moment | Where | How |
| --- | --- | --- |
| The globe turns to a place | Landing | 1.4 s ease-out, then routes draw in over 0.9 s, staggered |
| A light travels each route | Landing | One loop per route every 2.6 s; paused when the globe is off screen or the tab is hidden |
| Outcome marks appear | Reveal | 360 ms rise, staggered down the list |
| Numbers count up | Stats | Once, when first shown |
| The status pill stretches | Top bar | Spring, when a query finishes |
| The mark | Top bar, loading, not found | Section 2 |

With reduced motion everything is still: the globe jumps to the place and draws its routes at once, and nothing loops.

## 8. Data display rules

- A score is shown with its routes, and a hit rate with the simple rules and chance beside it.
- Misses keep their rows. Reveal counts hits and misses for the graph and both rules.
- Numbers are tabular. Scores and route strengths use Geist Mono with three decimals.
- Every number on the landing page comes from the graph in the tab or from `scorecard.json`, never typed into the page.

## 9. Voice and copy

Plain words, sentence case, no hype. Say what fails as clearly as what works: most picks miss, and the site says so. Buttons say what happens ("Open the watch list", "Reveal 2001 to 2010"). Name things by what a visitor understands: a list, a route, a place, not nodes and edges, except on the engine page.

## 10. Accessibility

Every page passes axe at WCAG 2.2 AA in both modes in the end-to-end suite. Focus is a 2 px accent outline. The globe is an image with a label naming the place and its routes; everything it shows is also in the list under it. Colour never carries meaning alone: every dot sits beside its name, every outcome is written out.

## 11. Surfaces

| Surface | Notes |
| --- | --- |
| Site | Dark by default, with a light mode that inverts the same system |
| Docs | Fumadocs, themed with the same canvas, surfaces, hairlines, accent and type |
| Social card | `brand/social/social-preview.png`: the question on the left, the globe with routes into Spain on the right |
| README | The lockup, the outcome loop and screenshots of the site |

## 12. References

- Linear, through [getdesign.md/linear.app/design-md](https://getdesign.md/linear.app/design-md): canvas and surface ladder, hairlines, the single accent, type scale and tracking, the product frame.
- Vercel Geist: mono only where the text is code.
- Raycast: one bright moment per page, white space between sections.
- GitHub's homepage globe: land as dots, routes as lifted arcs.
- Astryx: every control.
