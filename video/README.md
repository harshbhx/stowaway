# The STOWAWAY film

The demo film, under two minutes, 1920 x 1080 at 30 fps, built in React with [Remotion](https://www.remotion.dev).

It has two kinds of picture, and each is labelled on screen for what it is:

- **The real site.** Every browser window is a recording of the built site (`apps/web/dist`), filmed frame by frame on a virtual clock by `scripts/footage.mjs`: the overview on a first visit, Reveal on Spain's 2000 list, the graph view, Ask with the built-in planner, the Ask page's key panel and the start page. The first visit's loading is sped up, and its window says so.
- **Drawings.** The map is the site's own land dots and the 267 places; the graph scene draws the real path for the Asian tiger mosquito, with its first-record years and route strengths read from `data/capsules/2000.rl`. The terminal in the "built" scene is the real output of `stowaway verify` (`src/data/verify.json`), and says when it was recorded.

This folder is not part of the pnpm workspace: it has its own `npm install`, so the site's lockfile and CI don't carry Remotion.

## Make it

```bash
cd video
npm install
npm run assets          # fonts, logo and map data from brand/ and apps/web, and the film grain
(cd ../apps/web && pnpm build && pnpm exec vite preview --port 4173 --host 127.0.0.1) &
npm run footage         # films the real site into public/clips/*.mp4, and records each click's frame
npm run voice           # the narration: public/vo/<scene>.wav and src/voice.json
npm run build           # every scene, then the film: out/stowaway-film.mp4
npm run studio          # scrub any scene in the browser
```

What each step needs:

| Step | Needs |
| --- | --- |
| `assets` | `ffmpeg` |
| `footage` | the built site served on `127.0.0.1:4173` (or `FILM_SITE`), and the site's own Playwright (`pnpm install` at the repo root). `FILM_CHROME=/path/to/chrome` to use a Chromium already on the machine |
| `voice` | `pip install kokoro-onnx soundfile numpy`, and the Kokoro model files `kokoro.onnx` and `voices.bin` in `~/tts` (or `$KOKORO_DIR`) |
| `build` | `pip install numpy scipy soundfile` for the sound, and a Chromium. `FILM_CHROME`, `FILM_CONCURRENCY` (default 2) |

## Change one part

Every scene renders to its own file (`out/scenes/<scene>.mp4`) with the same encoder settings, and the build joins them without re-encoding. So a change costs one scene:

| You change | Run |
| --- | --- |
| A number (`src/research.json`: records, tests, the back-test, the cost) | `npm run numbers` (re-voices and re-renders only the scenes that say or show numbers) |
| A line of narration (`src/script.json`) | `npm run voice -- --only <scene>`, then `npm run scene -- <scene>` |
| A scene's pictures (`src/scenes/<Scene>.tsx`) | `npm run scene -- <scene>` |
| The site changed | rebuild the site, `npm run footage -- --only <clip>`, then the scenes that use the clip (`src/clips.json`) |
| Where a clip plays in its scene | `src/clips.json` (the pictures and the click sounds both read it), then `npm run scene -- <scene>` |
| The music or the sound effects (`scripts/score.py`) | `npm run build` (no scene renders: only the sound is rebuilt) |
| Something every scene uses (`src/ui.tsx`, `src/kit.tsx`) | `node scripts/build.mjs --all` |

Stills for checking: `npm run still -- hook:200 reveal:300` (scene:frame), and the YouTube thumbnail: `npm run still -- thumb` (`out/thumbnail.png`). Captions for YouTube: `python3 scripts/captions.py > out/captions.srt`.

## Claude mode

The rules ask for keyed features to be shown working. The `claude` scene shows where the key goes and which model answers, and says on screen that no key is typed in it. To show a real run, record the Ask page in Claude mode with your own key (never in this repo), save it as `public/clips/claude.mp4`, set its placement in `src/clips.json`, and run `npm run scene -- claude`.
