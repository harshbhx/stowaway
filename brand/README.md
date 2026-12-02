# brand

Everything visual about STOWAWAY lives here: logos, favicons, the social card, animated GIFs, fonts and design tokens. The rules for using them are in [`../DESIGN.md`](../DESIGN.md).

![STOWAWAY lockup](logo/lockup-dark-1200.png)

## Rebuild

Every file in this folder except `fonts/` and `tools/` is generated:

```sh
python brand/tools/build_brand.py
```

It needs `fonttools`, `rsvg-convert` and `ffmpeg`. Colours, spacing, radius and motion are defined once in that script and written to `tokens.json` (for the film and scripts) and `tokens.css` (for the web app and docs).

## Contents

| Folder | What |
| --- | --- |
| `logo/` | Mark, horizontal lockup, stacked lockup and wordmark, each in dark, light, mono-dark and mono-light; PNG exports; app icon |
| `favicon/` | `favicon.svg` (thick-stroke small-size mark), `favicon.ico`, PNGs from 16 to 512 px, `apple-touch-icon.png` |
| `social/` | `social-preview.png` (1280 × 640) for GitHub and Open Graph |
| `gif/` | `mark-peek.gif` and `.mp4` (the bug peeks out, blinks and hides; 3 s loop); `stamp-arrived.gif` (the Reveal stamp) |
| `fonts/` | Space Grotesk and IBM Plex Mono with their SIL Open Font License texts |
| `tokens.json`, `tokens.css` | Design tokens |

## Licence

The STOWAWAY name and logo are not covered by the repository's MIT licence; please don't use them for other projects. The fonts are under the SIL Open Font License 1.1 (see `fonts/`).

![peek](gif/mark-peek.gif)
