# STOWAWAY design system

Version 5, "Night watch, lit", built on Astryx (8 December 2026). Every screen is made from [Astryx](https://github.com/facebook/astryx), Meta's open-source design system, from the smallest part (a status dot, a badge) to the frames (the app shell, the site's top nav). The discipline comes from Linear.

Version 5 keeps every rule of version 4 and gives the quiet some depth, because a visitor called it too plain: every card had the same weight and the overview's answer was a paragraph. Each page now has one soft light, in the accent at 8 to 14% and never behind text it would weaken: in an app page's header, behind the overview's answer, behind the globe and on the closing card. Cards catch the light on their top edge (a 3% sheen and a 4.5% hairline in dark mode, a soft shadow in light mode). Figures are set large, at 30 px in tabular numbers, and count up. An app page names its section above its title, and its content fades in when it opens; the overview's sections rise in a short stagger, and the start page's sections rise in as they scroll into view. The first visit is designed as a whole (section 7a). Still one accent, still hairlines between surfaces, and still no decoration that doesn't point at something; the light is where the answer is. Every motion stops with reduced motion.

Version 5.2 (9 December 2026) brings the other pages up to the start page, because they read as a set of different products. Every page now opens with the same four lines: the section's name above the title, the title, one sentence on what the page is for, and a quiet line of context in the third ink tier, with icons and tabular numbers, saying which place, which year and which group it shows (or, on the site's pages, what the page rests on). A page ends by saying where to go next: the site's pages with the start page's closing card, the app's pages with a quiet row above a hairline. Ranks are set one way on every ranked list (the `.rank` figure, the top three in the accent), caveats sit above the rows they are about, the engine room's twelve queries became one index with their Cypher folded, and every query strip opens its query in the engine room's console, so anyone can edit it and run it again.

Version 5.1 (9 December 2026) rebuilds the start page as one story, because it is the first page a judge or a newcomer sees and it read as a stack of equal sections. The fold puts the question over the globe, which now rises from the foot of the screen with the routes into the visitor's place; the proof comes next, told in human terms (the list the graph made in 2000 and the mosquito Spain recorded in 2004, as a short scroll-led sequence) and then counted (the graph against no graph); then the visitor's own list, how a species reaches it (drawn from that list), what other visitors are watching, and plain answers. Four sections were cut or folded into others: the journey cards, the word list and who it is for went into the questions and the closing card. Section 5 has the layout, section 7 the motion.

Version 4.2 replaces the hand-made parts with Astryx ones on every screen: the app pages, the start page, the judges' page, the scorecard, the engine room, the site's header and footer, and the sidebar. The brand's headline sizes moved into the Astryx theme, so a headline is always an Astryx `Heading`. Sections 5 and 6 say which part does what.

Version 4.1 is a pass for people who have never seen a watch list. It adds **Pip**, a drawn guide (section 6a), a plain-words layer (one word list, (i) tips, a note at the top of every app page), the track record counted in squares instead of ratios, a map shaded in five named classes with a note on what shading is not, and an [unslop](https://heydamir.design/unslop) pass (by Damir Sokolovsky, CC BY 4.0) that took out the grid backdrop, the colour washes, the globe's glow, the pill badge and tinted icon boxes. A second pass (issue 28) removed negative tracking from small text and periods from headings, drew the scorecard's simple rules in one neutral so the route graph is its only accent, and quieted the judges page's weight pills. Research behind it: lay readers misread uncertainty graphics by default and read frequencies ("6 in 100") better than ratios or percentages (Franconeri et al., 2021); a guide character helps when it is pulled, not pushed, and never speaks for the data (Mailchimp's Freddie and FiveThirtyEight's Fivey Fox, against Clippy); explained steps should be real lookups, not narrated reasoning.

Version 3 built every screen out of a container terminal: painted boxes, cranes, split-flap boards, red stamps. It was distinctive, and it read as a theme park: the decoration competed with the list, which is the product. Version 4 keeps the subject in one place, the globe, and makes everything else quiet. The reference is Linear's marketing system, read from its published analysis at [getdesign.md/linear.app/design-md](https://getdesign.md/linear.app/design-md): a near-black canvas with a four-step surface ladder, hairline borders instead of shadows, one chromatic accent used sparingly, and the product itself as the hero. Vercel's Geist (mono for code only), Raycast (one bright moment per page) and GitHub's dotted globe were read alongside it.

This file is the reference for the site, the docs, the brand folder and the film.

| Layer | Where | Source of truth |
| --- | --- | --- |
| Brand tokens: colour, label colours, type, radius, motion | [`brand/tokens.json`](brand/tokens.json) | [`brand/tools/build_brand.py`](brand/tools/build_brand.py) |
| Astryx theme: brand tokens mapped to Astryx's semantic tokens, light and dark | [`apps/web/src/themes/stowaway/stowawayTheme.ts`](apps/web/src/themes/stowaway/stowawayTheme.ts) | `pnpm --filter @stowaway/web theme` rebuilds it |
| Headline sizes (display-1 to display-3) | the same theme file, `DISPLAY` | this file, section 4 |
| Screens and their parts | [`apps/web/src/ui/`](apps/web/src/ui) (frames in `ui/app/`), built from Astryx components (`pnpm exec astryx component <Name>`) | this file, sections 5 and 6 |
| What Astryx has no part for: the globe, the map, the graph drawing, the squares, Pip | [`apps/web/src/styles/app.css`](apps/web/src/styles/app.css), [`layout.css`](apps/web/src/styles/layout.css), [`pip.css`](apps/web/src/styles/pip.css), and the start page's own [`landing.css`](apps/web/src/styles/landing.css) | this file, section 6 |
| Land dots for the globe | [`apps/web/public/graph/land.json`](apps/web/public/graph/land.json) | [`apps/web/scripts/land-dots.py`](apps/web/scripts/land-dots.py), from Natural Earth |

Change a brand value, run the brand script and `pnpm theme`, and every surface picks it up: logos, GIFs, the social card, the site and the docs.

## 1. Principles

1. **The list is the product.** The first screen asks the question with the visitor's place already picked, and the globe turns to it and draws the routes the graph learned into it: the list's own reasons, before the list. The page then earns trust once, with one story and one count, and hands over the live list, framed as the product it is. Nothing decorative stands between a visitor and their list.
2. **One picture, one guide.** The dotted globe is the only illustration on the site, and it always shows real routes from the graph. Pip, the guide, is the only character: it keeps the words company and never replaces them.
3. **Show the path, not just the answer.** Every ranked species carries the places it would ride in from. A score without its routes is never shown.
4. **Misses stay on screen.** Reveal marks hits in green and leaves misses visible and counted. Hit rates sit next to the simple rules and chance, never alone.
5. **Say what the data cannot.** A caveat goes where the number is, in a yellow banner, not in a footnote.
6. **Relate is visible.** Every answer has a query strip under it, and the pill in the top bar names each query as it finishes.
7. **One colour, one meaning.** Lavender is the forecast and the action, green is an outcome, yellow is a caution. Section 3 has the full table.
8. **Quiet by default, lit where it matters.** Hairlines, not shadows (light mode's cards excepted). Medium and semibold, never black weights. One soft light per page, where the answer is. Motion only where something changed or arrived.
9. **Use the system for controls.** If Astryx has a control for it, use that control, themed.
10. **Plain words first.** Every app page opens with what it shows, in two sentences. A word a newcomer may not know has its meaning one tap away, from one table (`lib/words.ts`). Everyday names come before scientific ones. Numbers a newcomer meets are counted ("1 of 20", "about 6 in 100"), never a ratio or a bare score.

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

Headlines are Astryx `Heading`s; the theme (`src/themes/stowaway/stowawayTheme.ts`) sets the display sizes, fluid, so phones need no second scale. Reading text is Astryx `Text`.

| Style | Astryx | Size | Weight |
| --- | --- | --- | --- |
| Hero, a site page's name | `Heading type="display-1"` | 36 to 56 px | 600 |
| Section of the site | `Heading type="display-2"` | 28 to 40 px | 600 |
| An app page's name, the scorecard's | `Heading type="display-3"` | 24 to 32 px | 600 |
| Card title | `Heading level={3}` or `4` | the theme's heading sizes | 600 |
| Lede | `Text type="large"`, secondary | 18 px | 400 |
| Body | `Text` | 15 px | 400 |
| Caption | `Text type="supporting"` | 13 px | 400 |

Scientific names are set in Inter italic at 500. Sentence case everywhere; no all-caps labels. Fonts are served from the site (`brand/fonts/`), Latin and Latin Extended, under the SIL Open Font License.

## 5. Layout

Two frames, for two audiences.

| Frame | Pages | Layout |
| --- | --- | --- |
| The site, for anyone arriving | Start page, For judges, Scorecard, Engine room, not found | An Astryx `TopNav` in a sticky, translucent bar with a hairline: the mark on the left (`TopNavHeading`), four `TopNavItem`s in the centre, the mode switch, GitHub and **Open the app** on the right. Under 860 px the links move into an Astryx `MobileNav` drawer |
| The app, for someone using it | Overview, Map of routes, Watch list, Follow a species, Ask, Shortlist | Astryx's app shell with a sidebar: the mark, **Your place** (the one place picker), the views in two sections, the graph's status card, links to the judges' page and the user guide. A drawer on phones |

- **The visitor's place** is picked once (start page or sidebar), kept in the browser, and every app page starts there. An address with `?place=` still shows that place, with a button back to yours.
- **Start page** (`pages/Landing.tsx`, its parts in `ui/landing/`, its CSS in `styles/landing.css`), one story from top to bottom:
  1. **The fold** (`Hero`): centred over the globe, a quiet "Checked against what really arrived" link, the question (`display-1`, two lines on a desktop), one sentence, the place picker and its button on one line of fixed width (so a longer name never moves the picker), under it the agent's question box of the same width (`AskBar`, built on `ui/agent/PromptBox.tsx`, the box Ask docks too): a calm box that opens one line tall and grows as you type, about the place chosen in the picker above it (its placeholder names it; the fold has one place picker), with a send button that wakes up when there is a question (Enter sends, Shift+Enter breaks a line, / jumps to it) and beside it, in the box's footer, one line saying who answers (Claude Sonnet on the site's key, or the built-in planner) and that answers come from graph lookups you can see; three questions for that place as chips, each one the built-in planner can answer and each drawn differently (a ranked list, a checked list, a map); then "See an example answer, from a real lookup", one quiet line that opens onto an example answer, a real `WatchList` drawn by `ui/agent/Visuals.tsx` from rows saved from the planner's own lookups (`ui/landing/exampleAnswer.json`, checked against the graph by its test), folded by default on every screen so the globe stays in the first screen. All of it draws with no graph and no network; who answers is asked of the site once the page is idle. A question opens Ask with the place and is answered there, and "Free. No account. The graph runs in this browser tab." Under the words, the globe in its `horizon` form: as wide as the stage (up to 1120 px), its top near the stage's top, cropped by the foot of the screen and fading out, turned to the visitor's place with the live routes into it. Pip sits in its crate on the globe's rim and says hello once. A line with this week's count of opened lists sits on the globe's right (on a phone, low on it) only when the count is above zero, with "Counted anonymously: no cookie, no id." under it; with no count, or no pulse at all, nothing is drawn and nothing moves.
  2. **The hook** (`CaseStory`, `#story`): "Could it have seen the tiger mosquito coming?" Spain's insect list from the sealed 2000 capsule, on a board that stays pinned while four passages scroll past it: the graph knows nothing after 2000; it puts the Asian tiger mosquito first (and why: the places it was already in); Spain recorded it in 2004 (the board's clock counts from 2000 to the year, in green, and the row's outcome appears); and how many of the five were recorded by 2010, the misses left on the board. On a phone the board is compact and pinned under the top bar, and each passage takes over when its words reach just under it. Every name, rank and year is a row Relate returned in the tab (`watchlist`, `reveal`); it waits for the visitor's own list to answer first, so the fold's routes come first.
  3. **The count** (`WithAndWithout`, `#proof`, on the lifted band): "With the graph, and without it". Records cut at the end of 1990 or 2000 (a segmented control); a large grid of 100 squares for the lists that follow the graph's routes, and, beside it under a hairline, the three ways without them in smaller grids: the routes shuffled (the average of 200 tries), the neighbour rule and the size rule. Then the pre-registered verdict, how many still miss, chance, the best of the shuffles, and a link to the scorecard. Numbers from `scorecard.json` and `robustness.json`.
  4. **Your list** (`QuickBoard`, `#list`) with its own place picker.
  5. **How it works** (`HowItWorks`, `#how`): three steps, one Pip each, over one drawing of the route behind number 1 on the visitor's list: the species, up to three places it is already in (with the year), and the routes from them into the visitor's place, thicker for a stronger route. On a phone the drawing turns top to bottom with two places. Under it, the same pattern in Cypher and a link to the engine room.
  6. **What other visitors are watching** (`Watching`): the places whose lists were opened most this week, as rows with a bar and a count, each opening that place's list; only when the pulse has places.
  7. **Questions** in a `CollapsibleGroup` (who it is for and the words we use are two of them), then the closing card: Pip, happy; the same button as the fold's, the day's list to download, and plain links to the map, Ask and the shortlist.

  Every section head is `SiteHead` in `ui/kit.tsx`, except the story's, which sits over its own grid. `index.html`'s boot frame draws the fold's words, picker row and globe outline in the same places (section 7a).
- **Overview**: a title and actions (copy link, CSV, open the full list); Pip's note; a wide "In short" card (the answer in a sentence, then three facts) beside a narrow "Last time, here" card (squares); the top ten beside a column with the map, Ask, the shortlist and what to do if you see one, so the column ends near where the list does instead of leaving a gap above a full-width card.
- **Map of routes**: a question as the title; Pip's note on how to read the map; the map large on the left with a sentence under it on what shading is not; a side column with the chosen route in sentences and the routes in a list; what is within 800 km (one row per species: its name in italics, where it is, and the distance as a right-aligned figure, because a label column wrapped every value) beside the stepping-stone places; then the query strip and a quiet row to the watch list the routes make.
- Containers: 1200 px on the site, 1320 px in the app. Sections are 64 to 104 px apart on the site, cards 16 px apart in the app.

## 6. Components

### App pages are Astryx pages

From version 4.2 the app's pages follow Astryx's own rules (`astryx docs principles`, `astryx docs layout`): components for everything they cover, a frame first, rows for data. `ui/app/AppPage.tsx` is the frame: Astryx `Layout` with a `LayoutHeader` (title, one line, actions, controls), a `LayoutContent` that scrolls, and a 420 px `LayoutPanel` for the selected item, which becomes a `BottomSheet` under 1100 px. Lists are `List` and `ListItem` (`ui/app/SpeciesList.tsx`), details are `MetadataList`, routes are a `Table` (`ui/app/RoutesTable.tsx`), sections fold with `Collapsible`, warnings are `Banner`, groups are `Token`, outcomes are `StatusDot` with words, and the bar against number 1 is `ProgressBar`. Pip's notes sit on a muted `Card`. Custom CSS is left for what Astryx has no part for: the map, the globe, Pip and the scorecard's squares.

### From Astryx, themed

Buttons (primary is the lavender fill; secondary a surface-2 fill), segmented controls, selectors with search, typeahead, text area, switch, tables, banners, toasts, skeletons, code blocks, cards, the app shell, its side nav and the site's top nav. The top bar is sticky, translucent with a 16 px blur, a hairline under it, and the open page as a surface-2 pill.

The site's pages follow the same rule as the app's: tiles are `Card` (or `ClickableCard` when the whole tile is a link) in a `Grid` that reflows, the judges' command is a `CodeBlock`, the Relate ledger a `Table`, numbers are `Stats` (cards), and the footer is `Text` and `Link`. Hand-made CSS is left for the frame's widths and spacing, the hero's globe, Pip and the squares.

### STOWAWAY's own

| Part | File | What it is |
| --- | --- | --- |
| Country map | `ui/CountryMap.tsx` | Natural Earth country shapes (world-atlas, 110m) on an Equal Earth projection. Places with a route into the chosen place are shaded in five classes by rank, named "very weak" to "very strong" in the legend and the tooltips; lines for the strongest routes (ten on the overview and the map page, all on request); dots for islands and regions without a shape. Zoom, pan, tooltips, click to pick. Used on the overview, the map, the watch list and species |
| Globe | `ui/Globe.tsx` | Canvas. 4,884 land dots on a near-equal-area grid, an orthographic view turned to the chosen place, arcs along great circles lifted towards the middle, one slow light per route. Drag to turn it (on the start page a finger moving up or down still scrolls). Colours from CSS variables. With `horizon` it is sized by the canvas's width and sits at its top, so a wide, short stage shows it rising, cropped |
| Start page parts | `ui/landing/` | The fold (`Hero`), the story of the 2000 list (`CaseStory`: the pinned board, its clock and the outcomes), the graph against no graph (`WithAndWithout`), the route drawing (`HowItWorks`), and this week's places (`Watching`) |
| A simple rule's list | `ui/app/RuleList.tsx` | The same rows for the size rule's or the neighbour rule's top 20: rank, species, group, what the rule counts ("in 27 places", "in 16 places of the same region"), a bar against number 1, then the outcome after Reveal. Shown on the watch list by the "Ranked by" switch |
| The list | `ui/app/SpeciesList.tsx` | Astryx `List` rows: rank, species (everyday name first, scientific name in italics under it), a group `Token`, the places it would come from, a `ProgressBar` against number 1, and the outcome. Used on the watch list, species page, start page and overview |
| Pip | `ui/pip/` | The guide and companion (section 6a): `Companion.tsx` in the corner of every app page, `voice.ts` for what it says, `ExplainDrawer.tsx` for Ask Pip |
| Page note | `Guide` in `ui/pip/Guide.tsx` | On a muted Astryx `Card`: Pip, a title, two sentences and at most two actions; closes with ×, remembered per page; "Explain this page" brings it back |
| A word's meaning | `Term` in `ui/Term.tsx` | The word with an Astryx info tip from `lib/words.ts`; used where a page first says the word |
| Squares | `ui/PerHundred.tsx` | The track record as a frequency: a 10 by 10 grid, hits in green ("about 6 in 100"), or one square per species on a place's list |
| Outcome | `Outcome` in `ui/app/SpeciesList.tsx` | An Astryx `StatusDot` and the words: "Arrived 2004" (green) or "Not recorded by 2010" (neutral) |
| Verdict and checks | `Verdict`, `Check` in `ui/kit.tsx` | An Astryx success `Badge`, "Passed"; each rule as a `StatusDot` and its sentence |
| Stats | `ui/Stats.tsx` | A number and what it counts, each on an Astryx `Card`, in a `Grid` |
| Tally | `Tally` in `ui/kit.tsx` | One 14 px square per hit, empty squares up to the list's length |
| Sidebar and status | `ui/Shell.tsx` | The app frame on Astryx `SideNav`: `SideNavHeading`, the place picker, `SideNavItem`s (the shortlist's count is a `Badge`), and a muted `Card` with the graph's status: a progress bar during the first build, then a green `StatusDot` and "Graph ready" |
| Loading card | `Loader` in `ui/kit.tsx` | Pip searching, an Astryx `ProgressBar`, the steps of the build ticked off as they finish (first visit only; a repeat visit says "Opening the graph"), and one plain line to read while you wait |
| Architecture | `ui/Architecture.tsx` | The system diagram on the judges' page |
| Graph drawing | `ui/GraphView.tsx`, `ui/SchemaView.tsx`, `ui/LiveGraph.tsx` | The Relate graph behind a list, drawn as the pattern the query matches (species, places, target), and the live schema; on a phone they keep a readable size and scroll in their own box |
| Hash | `Hash` in `ui/kit.tsx` | A published SHA-256 as an Astryx `CodeBlock`, wrapped, with a copy button |
| Page head | `PageHead`, `PageContext` in `ui/kit.tsx`; `context` on `AppPage` | One grammar on every page but the start page, Ask and Watch: the section's name above the title, the title, one sentence, then the context line (place, year, group, or what the page rests on) in `--t3` at 13 px with tabular numbers. The scorecard's verdict sits in its context line rather than floating at the far end of the title |
| Next step | `NextSteps` in `ui/kit.tsx` | How a page ends: on the site, the start page's closing card (one light in the top corner, a `display-3` heading, a sentence, buttons); in the app, `quiet`, a heading and buttons above a hairline. One primary action, at most three |
| Query strip | `QueryStrip` in `ui/query.tsx`, the address in `ui/runLink.ts` | Under every answer: the query's file, rows and time, opening onto its Cypher. Beside it, **Run it yourself**: the engine room with the query and its parameters written in (`/engine?cypher=...&from=watchlist&routes=2000#console`), which loads that year's routes and runs it in the console. Only numbers, ids and group names go in the address; a query with free text in it (a search) gets no link, so nothing a visitor typed ends up in a URL |
| Section head | `SiteHead` in `ui/kit.tsx` | A site section's display heading and its lede, side by side when there is room |
| Detail panel | `ui/WatchDetail.tsx` in `DetailPanel` (`ui/app/AppPage.tsx`) | The panel beside a list: the chosen species as a `MetadataList`, its routes as a `Table`, its journey and a what-if in `Collapsible`s, and its map; a `BottomSheet` on a phone |
| Status pill | `fx/Island.tsx` | Names each Relate query as it finishes, with rows and milliseconds |
| Ask | `pages/Ask.tsx`, `ui/agent/` | An AI app in one column, in the shape of shadcn's AI Elements (Conversation, Message, Chain of Thought, Tool, Suggestion, Prompt Input), built from Astryx's chat parts. Before anything is asked: three questions on `ClickableCard`s, each saying what it will draw and which tools it calls, a small drawing of that shape (a ranked list, a checked list, a map, a before and after), and shorter questions as chips. Each turn: the question as a `ChatMessage` bubble (with "Asked about Spain, your place" when the visitor's place was added); a summary line that opens onto one card per lookup, streamed as it runs (`ui/agent/Tool.tsx`, below); the answer's components (`ui/agent/Visuals.tsx`, below); an honest line about what the answer waits on, which says so when Claude takes long; the answer, with Copy, Ask again and "Answer looks wrong? Tell us"; follow-up questions built from the answer's own rows. The question box is docked, the start page's box (`PromptBox`) at a smaller size: **Who answers** (`Selector`, with a dot lit when Claude answers), the visitor's place as a removable `Token`, who pays for Claude in a `Popover` (the visitor's own key sits in the box's drawer when it is the one in use), dictation, send and stop. Under it, what the agent is doing, one line on who answers and on whose key with the agent's limits, and the keys. Enter asks, Shift+Enter breaks a line, / focuses the box, Escape stops; the send button spins a ring while it works and turns into stop. The conversation is kept for the session (`sessionStorage`) |
| Lookup cards | `ui/agent/Tool.tsx`, `Trace.tsx`, `toolModel.ts`, `scroll.ts` | In the shape of AI Elements' Tool and Chain of Thought, built from the site's tokens and Astryx's `CodeBlock` (no Tailwind, no new dependency). A card's header: the tool's kind (a magnifier for a read, a bolt for an action), its plain name, its name in mono, what it was asked, a small badge for its state (Queued, Running with a calm breathing dot, Done with a check, Error, Stopped; never a sheen), the rows and the time it took, and a chevron. It opens onto **Query** (the parameters as chips, then each Relate query with its file, rows and time, highlighted without the file's opening comments, with a copy button and **Run it in the engine room**) and **Result** (the rows as a compact table of the first five, then the exact JSON the answerer read behind one line). Which cards are open: the visitor's choice always wins; a lookup that runs past 250 ms opens by itself with a brief body (its parameters and "Running in Relate, in this tab"), stays open while the turn works, and closes quietly when the answer arrives; if the answerer is still reading 450 ms after it finished, its query and rows open out. A drawing's "Show the lookup" opens the card, brings its header to the top of the view and puts the keyboard's focus on it. Every card is a native `button` with `aria-expanded`, in the tab order only while it shows |
| Answer components | `ui/agent/Visuals.tsx`, `VisualParts.tsx`, `Figure.tsx`; the protocol in `agent/a2ui.ts` | The catalog an agent's message can draw from, in the shape of Google's A2UI: a watch list (ranked rows, a bar against number 1, the species asked about picked out, outcomes once checked, or the graph behind it with `GraphView`), the routes into a place as bars in the accent, where a species goes next on the map (opened zoomed on number 1), a what-if as the rank before and after on a short slope, counts as bars, figures (30 px, tabular), and a Cypher card. Each sits on a lifted card with a title, what it was cut from, one button to the full page with the same parameters, and "Drawn from the rows of `watch_list`", which opens that lookup's card. Every value is bound to this answer's tool results; a message that writes its own data is refused and the answer stays text, with one line saying so. While a tool that draws is running, a placeholder of the same shape holds its place |

## 6a. Pip, the guide

Pip is a small beetle that crossed the world hidden in cargo, the way many species on a watch list did. Drawn in-house as one SVG (`ui/pip/pipSvg.ts`), shared by the site, the docs and the brand kit (`brand/pip/`, written by `apps/web/scripts/pip-export.mts`; a test keeps the files in step). The idea comes from Probate's family faces: a drawn character with moods, blinking, and eyes that follow the pointer.

- **Look.** An orange shell (the insects label colour: Pip is an insect) with a darker seam and four spots, a slate head that reads on black and on white, big eyes, rosy cheeks, two antennae with orange tips. In the crate pose, Pip peeks out of a wooden cargo crate with this-way-up marks and no letters.
- **Moods** follow what the page is doing: *idle* by default; *thinking* (eyes up, three dots) while the agent works; *searching* (a magnifying glass) on loading screens; *happy* (closed smiling eyes) on the start page's closing card; *curious* (a bent antenna and a question mark) on empty and lost pages; *concerned* (worried brows, a flat mouth; calm, never alarmed) on errors.
- **Where:** the start page's fold (in the crate on the globe's rim, with a hello you can close), one per step of how it works (in the crate, searching, thinking), the closing card; every app page's note; the companion in the bottom-right corner of every app page, and the Ask Pip drawer it opens; the loading card; the agent's pending and failed answers; the empty shortlist and the empty list; the not-found page; the sidebar's switch; the docs' guide and glossary.
- **Rules.** Pip is pulled, not pushed: a page's note opens by itself only the first time that page is seen, then waits folded as "Explain this page"; every note closes and stays closed, and **Pip, the guide** in the sidebar turns Pip off everywhere while the notes keep their words. Pip never carries a number, a warning or an answer that isn't also in the page's own text: the page says those in plain text (Mailchimp's rule for Freddie). Pip's face is decorative (`aria-hidden`); nothing is said only by Pip. No red on Pip, no Pip on charts or maps.
- **The companion** (`ui/pip/Companion.tsx`, `voice.ts`). Pip in the corner narrates real work only: it echoes the visitor's question and names each lookup while it runs, never reasoning it didn't do. It greets once per page per visit, saying what the page is for, with one tip if the visitor lingers, and nothing more. Its speech bubble is `aria-hidden`, because everything it says is also in the page's text. Pressing Pip, or the **Ask Pip** button beside any selected words, opens the Ask Pip drawer. Turned off in the sidebar, Pip leaves a plain "Explain" button in its place.
- **Ask Pip** (`ui/pip/ExplainDrawer.tsx`). A side drawer that explains what something means: a word from `lib/words.ts` at once, with no model; anything else from Claude, with every lookup shown as on the Ask page. On a desktop it is non-modal, so the page stays usable and the visitor can keep selecting words; on a phone it is full-width.
- **Motion.** A blink every six seconds, eyes that follow the pointer where asked (the hero, page notes, not found, the companion), antennae that lean on hover; the companion breathes and looks around. All of it stops under reduced motion, where the companion keeps still.

## 7. Motion

| Moment | Where | How |
| --- | --- | --- |
| The globe turns to a place | Landing | 1.4 s ease-out, then routes draw in over 0.9 s, staggered |
| A light travels each route | Landing | One loop per route every 2.6 s; paused when the globe is off screen or the tab is hidden |
| Outcome marks appear | Reveal | 360 ms rise, staggered down the list |
| Numbers count up | Stats | Once, when first shown |
| The status pill stretches | Top bar | Spring, when a query finishes |
| The mark | Top bar | Section 2 |
| Pip blinks, and looks at the pointer | Hero, page notes, not found, the companion | Section 6a |
| Pip breathes and looks around | The companion, on every app page | Section 6a |

| A page arrives | App pages | The first time it opens in a visit: content fades in over 360 ms; the overview's sections rise 8 px in a 60 ms stagger. Opened again, it is simply there: no fade, no count-up, no bars growing |
| The agent works | Ask | Each lookup's card arrives as it starts with a Running badge whose dot breathes (no sheen), and its badge turns to Done; a card or the summary opens and closes by its grid rows (0fr to 1fr) in 200 ms eased out and 180 ms back, its chevron turning on the same timing, so its header never moves and nothing is measured; a change of height inside an open card glides over 240 ms; a component rises 8 px over 360 ms as its tool finishes, its bars grow from the left in a 45 ms stagger and a what-if's slope draws on; the answer arrives a block at a time. A placeholder of the component's shape holds its place first, so nothing above moves |
| A new answer is on its way | App pages | The last answer stays on screen; after 180 ms it dims to 62% and the section's name says what is coming ("Opening Germany"). The new answer replaces it in one step |
| Sections arrive | Start page | Each section below the fold rises 24 px over 400 ms as it scrolls into view |
| The 2000 list's story | Start page | A passage takes over as its words cross a band in the middle of the screen (on a phone, just under the board): the first row lights, the clock counts a year every 150 ms from 2000 to the year of Spain's first record and turns green, the time line fills and a green dot lands on each arrival, the outcomes replace the bars over 300 ms. Nothing is pinned or hidden with reduced motion: the board shows the whole story and the passages read as one column |
| A route is drawn | Start page, how it works | The drawing's lines draw in, staggered 90 ms, as the section arrives |
| Figures and bars | Overview, lists | Figures count up once; the group bar and each row's bar grow from the left, staggered 35 ms down the list |

With reduced motion everything is still: the globe jumps to the place and draws its routes at once, and nothing loops.

On Ask the page never fights the reader. Opening a card grows it downwards, so what is above stays where it is; what collapses is marked `overflow-anchor: none`, so the browser holds the reader's place below it, not inside it, when the answer folds the cards. The page moves itself only to bring a new question to the top and to show a lookup a drawing points at, and both glides stop the moment the reader scrolls, touches or presses a scrolling key (`ui/agent/scroll.ts`). The page header keeps the same buttons while an answer is written ("Start over" is there, disabled), so its line never re-wraps when the answer arrives. With reduced motion, cards open and close at once and the running dot holds still.

## 7a. The first visit

The first visit downloads Relate (7.3 MB) and the first records (2.7 MB) and builds the graph in the tab, which takes a few seconds on a fast connection and longer on a phone. It is designed as one sequence in which nothing jumps.

| Moment | What the visitor sees |
| --- | --- |
| Before the script arrives | `index.html` draws the page's own frame: the sidebar and a page outline in the app, the header and the question in its exact place and type on the start page, and the agent's box, its question chips and the example's line at their real heights (phone and light mode too). Placeholders share one slow light sweep |
| The first page is ready | The boot frame fades out over 360 ms (`lib/boot.ts`), revealing the same layout, now live |
| A page's code loads later | The page's outline, shown only after 160 ms so a quick load never flashes it |
| The graph opens | The sidebar card (stage, gliding bar, percentage, then "Graph ready" and how long it took), a 2 px line along the top of the page, and a ring round Pip. The bar counts the downloads' real bytes for its first 45%, then the build. A reopen from browser storage (a later visit, a reload; the browser remembers it has built the graph) shows none of it: the card says "Opening the graph your browser keeps", and only the top line shows, after 300 ms |
| A page that needs the graph | The first-visit card: Pip, the four steps ticking off with the megabytes or species so far, the bar, and a sentence to read while waiting. On a reopen, the page's outline instead |
| Data arrives | Placeholders keep the exact size of what replaces them; the answer fades in; the globe fades in once its land has loaded |
| After the first answer | Shimmering placeholders show only in a page's first frame; once a page has content, a part that isn't in yet keeps its space, still (`Pending` in `ui/kit.tsx`). Every answer is kept for the visit (`engine/cache.ts`, `lib/views.ts`), so a place, year, group or page seen before is drawn in its first frame; a new one keeps the last answer up, dimmed, until it arrives. Once the first page has its answer, the rest loads in idle moments (`lib/warm.ts`): the sidebar's pages' code, this place's other pages, the other years' routes, then the extras, always behind anything the visitor asks for. Going back puts a page where it was scrolled, with the item it had selected. One tab runs Relate for the whole browser (`engine/share.ts`): another tab asks it, and takes over when it closes, so a second tab never builds the graph again |
| Reveal | Answers at once, also while a first visit's graph is still opening: which species on a sealed year's list, and on each simple rule's list, were recorded in the ten years after is computed ahead of time for every place, year and group with the same queries (`public/precomputed/`), and the page says so until the tab has asked again and found the same. A narrower group isn't computed ahead of time and waits for the graph |
| Where the list comes from | The map's "Your list" and the overview's "Most of the list would come by routes from" answer at once too: each source place's part of the list's score (`list_sources.cypher`) is computed ahead of time for every place, year and group and checked live the same way. Until a place's shares are in, neither shows single routes in their place |
| On a phone | The graph card is in the closed menu, so the top line is the graph's status: under the top bar, at once on a first visit, a little heavier, and named for screen readers |

## 8. Data display rules

- A score is shown with its routes, and a hit rate with the simple rules and chance beside it.
- Where a newcomer meets a number, it is counted: "1 of its 20 species", "about 6 in every 100 species named", with squares beside it. Ratios stay on the scorecard. A list's rows show a bar against number 1, never a bare score; the score sits in the panel beside its routes, next to the word "score", which says it is not a chance. Route strengths read "in every 100".
- On Ask, the agent's real lookups sit under "What it looked up in the records", what it found is drawn only from their rows (never a number the model wrote), its limits sit beside the question box, a question it can't read gets a plain reply, and every answer can be reported as wrong in one click (a prefilled GitHub issue).
- Shading on a map says what it is not: under every route map, a line says it shows the past, not where species are now, and that a pale country is not a safe one.
- Misses keep their rows. Reveal counts hits and misses for the graph and both rules.
- On today's lists, a species GBIF holds 1 to 9 records of in the country stays on the list and its row says so in a quiet line ("GBIF holds 3 records here, fewer than the 10 that would set it aside."), never "none".
- On the watch list, "Ranked by: Route graph | Neighbour rule | Size rule" shows each rule's own top list for the same place, year and group, and after Reveal each marks its own hits, so what the routes add can be read side by side. Under the route graph, a species the neighbour rule's top 20 doesn't have carries a grey "Only the routes" tag, explained once in an (i) above the list.
- Numbers are tabular, in Geist Mono. Scores keep three decimals; route strengths in every 100 keep one.
- A species is named by its everyday name first, its scientific name after it in italics, on the pages and in the agent's answers.
- Every number on the landing page comes from the graph in the tab, from `scorecard.json` and `robustness.json`, or from the site's anonymous pulse (`lib/pulse.ts`), never typed into the page. A pulse count is shown only when it is above zero: a zero, a missing pulse or a failed request shows nothing, never a placeholder number.

## 9. Voice and copy

Plain words, sentence case, no hype, no exclamation marks. Dates are written out ("3 December 2026", `longDate` in `lib/data.ts`), and a species is named by its everyday name first wherever it appears: lists, search, the agent's answers and the graph drawing. Say what fails as clearly as what works: most picks miss, and the site says so. Buttons say what happens ("Open the watch list", "Reveal 2001 to 2010"). Name things by what a visitor understands: a list, a route, a place, not nodes and edges, except on the engine page. "Foreign" for a species living outside its native area; "invasive" only for one that spreads and causes harm, which STOWAWAY can't predict. Every word a newcomer may not know is in `lib/words.ts`, which the (i) tips, the start page and the docs glossary all read. A place name inside a sentence goes through `the()` in `lib/names.ts` ("species reach the United Kingdom"); titles, lists and menus show the bare name.

## 10. Accessibility

Every page passes axe at WCAG 2.2 AA in both modes in the end-to-end suite, on a desktop and at phone width, where a test also fails if anything is cut off or scrolls the page sideways (wide tables and drawings scroll inside their own box). Focus is a 2 px accent outline. The shortlist prints black on white. The globe is an image with a label naming the place and its routes; everything it shows is also in the list under it. Colour never carries meaning alone: every dot sits beside its name, every outcome is written out.

## 11. Surfaces

| Surface | Notes |
| --- | --- |
| Site | Dark by default, with a light mode that inverts the same system |
| Docs | Fumadocs, themed with the same canvas, surfaces, hairlines, accent and type |
| Social card | `brand/social/social-preview.png`: the question on the left, the globe with routes into Spain on the right |
| README | The lockup, the outcome loop and screenshots of the site |

## 12. References

- Linear, through [getdesign.md/linear.app/design-md](https://getdesign.md/linear.app/design-md): canvas and surface ladder, hairlines, the single accent, type scale and tracking, the product frame.
- [unslop](https://heydamir.design/unslop) by Damir Sokolovsky (CC BY 4.0): the audit list and the passes behind version 4.1 (no washes, glows or grid backdrops, quiet icon boxes, one bright element per screen, a split hero, sentence-case labels).
- Probate's family faces (the author's earlier project): the idea of a drawn guide with moods, blinking and eyes that follow the pointer.
- Franconeri, Padilla, Shah, Zacks and Hullman, "The Science of Visual Data Communication" (*Psychological Science in the Public Interest*, 2021): frequencies and icon arrays for lay readers.
- Nielsen Norman Group on onboarding tutorials and progressive disclosure; Microsoft's Guidelines for Human-AI Interaction (Amershi et al., CHI 2019); Mailchimp's style guide on Freddie.
- Vercel Geist: mono only where the text is code.
- Raycast: one bright moment per page, white space between sections.
- GitHub's homepage globe: land as dots, routes as lifted arcs.
- Astryx: every control.
