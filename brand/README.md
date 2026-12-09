# brand

Everything visual about STOWAWAY lives here: logos, the animated mark, favicons, the social card, GIFs, fonts and design tokens. The rules for using them are in [`../DESIGN.md`](../DESIGN.md).

![STOWAWAY lockup](logo/lockup-animated-dark.svg)

## Rebuild

Every file in this folder except `fonts/` and `tools/` is generated:

```sh
python brand/tools/build_brand.py
```

It needs `fonttools` with `brotli` (to read WOFF2), `rsvg-convert` and `ffmpeg`. Colours, spacing, radius and motion are defined once in that script and written to `tokens.json` (read by the Astryx theme, the film and scripts) and `tokens.css` (for the docs site).

## Contents

| Folder | What |
| --- | --- |
| `logo/` | Mark, horizontal lockup, stacked lockup and wordmark, each in dark, light, mono-dark and mono-light; the animated mark and lockup (`*-animated-dark.svg`, `*-animated-light.svg`: CSS keyframes inside the file, so they play in a README or an `<img>`); PNG exports; app icon; the construction sheet |
| `favicon/` | `favicon.svg` (thick-stroke small-size mark), `favicon.ico`, PNGs from 16 to 512 px, `apple-touch-icon.png` |
| `social/` | `social-preview.png` (1280 × 640) for GitHub and Open Graph |
| `gif/` | `mark.gif` and `mark.mp4` (the six-second loop: look, duck, scan, peek), for places where an SVG can't animate; `stamp-arrived.gif` (a row of the list and its green Arrived mark) |
| `fonts/` | Inter (roman and italic, with the optical-size axis; Latin and Latin Extended) and Geist Mono, as variable WOFF2, with their SIL Open Font License texts. The site and the docs serve these files; the build script reads them |
| `tokens.json`, `tokens.css` | Design tokens |

## Devpost gallery

The four Devpost images (`docs/media/devpost/`, 1920 × 1280) and the README chart (`docs/media/graph-vs-no-graph.png`) are made from HTML with Playwright: `node brand/tools/devpost_cards.mjs` (or `node brand/tools/devpost_cards.mjs 2 chart` for some). Numbers come from `results/facts.json` and the `stowaway verify` block from `JUDGE.md`; the screenshots come from `docs/media/`. It resolves `@playwright/test` from the main checkout's `apps/web` (set `PLAYWRIGHT_FROM` to another `package.json` to change that).

## GIFs

The three demo GIFs (`docs/media/gif/`: `story.gif`, `reveal.gif`, `agent.gif`, for the README and the Devpost gallery) are recorded from the live site: `node brand/tools/record_gifs.mjs` (or `... reveal` for one). It drives Chromium with Playwright, records a screencast, and `brand/tools/frames_to_gif.py` (Pillow) turns the frames into a GIF with one shared palette at a steady 12 fps; slow waits are cut. The visits send Global Privacy Control so the site's anonymous list counter skips them. Needs network access; the first visit builds the graph in the tab, which takes up to a minute.

## The mark, in short

![Construction](logo/construction-1024.png)

Drawn on an 8-unit grid: a container 19 units wide and 11 tall with a 1-unit stroke and three ribs, and a stowaway whose dome has a radius of 3 units. Keep 3 units of clear space around it. Use `favicon/favicon.svg` from 16 to 32 px. In the lockup the wordmark is as tall as the container and shares its baseline. The full rules, including what not to do, are in [`../DESIGN.md`](../DESIGN.md), section 2.

## Licence

The STOWAWAY name and logo are not covered by the repository's MIT licence; please don't use them for other projects. The fonts are under the SIL Open Font License 1.1 (see `fonts/`).

## The mark, moving

![The mark's loop](gif/mark.gif)

The stowaway looks around, sees the scanner coming and ducks into the container; the beam sweeps across and shows its outline anyway; then it peeks back out. The loop is defined once, as keyframe tracks in `tools/build_brand.py`, and written out as CSS keyframes (the animated SVGs, the site) and as frames (the GIF and MP4), so they can't drift apart. `DESIGN.md`, section 2, says where it may loop.
