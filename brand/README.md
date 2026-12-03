# brand

Everything visual about STOWAWAY lives here: logos, favicons, the social card, animated GIFs, fonts and design tokens. The rules for using them are in [`../DESIGN.md`](../DESIGN.md).

![STOWAWAY lockup](logo/lockup-dark-1200.png)

## Rebuild

Every file in this folder except `fonts/` and `tools/` is generated:

```sh
python brand/tools/build_brand.py
```

It needs `fonttools`, `rsvg-convert` and `ffmpeg`. Colours, spacing, radius and motion are defined once in that script and written to `tokens.json` (read by the Astryx theme, the film and scripts) and `tokens.css` (for the docs site).

## Contents

| Folder | What |
| --- | --- |
| `logo/` | Mark, horizontal lockup, stacked lockup and wordmark, each in dark, light, mono-dark and mono-light; PNG exports; app icon; the construction sheet |
| `favicon/` | `favicon.svg` (thick-stroke small-size mark), `favicon.ico`, PNGs from 16 to 512 px, `apple-touch-icon.png` |
| `social/` | `social-preview.png` (1280 × 640) for GitHub and Open Graph |
| `gif/` | `mark-peek.gif` and `.mp4` (the bug peeks out, blinks and hides; 3 s loop); `stamp-arrived.gif` (the Reveal stamp) |
| `fonts/` | Space Grotesk and IBM Plex Mono as TTF (for the build script) and WOFF2 (served by the site), with their SIL Open Font License texts |
| `tokens.json`, `tokens.css` | Design tokens |

## The mark, in short

![Construction](logo/construction-1024.png)

Drawn on an 8-unit grid: a container 19 units wide and 11 tall with a 1-unit stroke and three ribs, and a stowaway whose dome has a radius of 3 units. Keep 3 units of clear space around it. Use `favicon/favicon.svg` from 16 to 32 px. In the lockup the wordmark is as tall as the container and shares its baseline. The full rules, including what not to do, are in [`../DESIGN.md`](../DESIGN.md), section 2.

## Licence

The STOWAWAY name and logo are not covered by the repository's MIT licence; please don't use them for other projects. The fonts are under the SIL Open Font License 1.1 (see `fonts/`).

![peek](gif/mark-peek.gif)
