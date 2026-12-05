---
number: 42
title: "A demo film under two minutes, made from the real site"
labels: [docs, film]
branch: film/063-demo-film
finding: "The entry had no video. The rules allow up to two minutes and ask that keyed features be shown, with the provider, the model and where the key goes; judges use the video to try the project, so every step on screen must match the live site"
---

## Done when

- [x] `video/` makes the film in code (Remotion) with its own install, outside the pnpm workspace
- [x] Every browser window is a recording of the built site, filmed frame by frame on a virtual clock (`video/scripts/footage.mjs`), and labelled "The real site"; the first visit's loading is sped up and says so
- [x] Every number comes from `video/src/research.json` (counts, the back-test, the cost of invasions with its source) and is the same in the voice, the captions and the pictures; the mosquito's years and route strengths come from `data/capsules/2000.rl`, and the terminal is real `stowaway verify` output with the date it was recorded
- [x] The Claude scene names the provider (Anthropic), the model (Claude Sonnet 5.5) and where the key goes, on the real Ask page, and says no key is typed in it
- [x] Narration from a local voice (Kokoro), a score made in numpy with a click on every click in the footage, burnt-in captions, about -15 LUFS
- [x] Each scene renders to its own file; a changed line, number or clip re-renders only its scenes (`video/README.md`)
- [x] Under two minutes (1:55), 1920 x 1080 at 30 fps, with `captions.srt` and a thumbnail
