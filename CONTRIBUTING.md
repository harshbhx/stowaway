# Contributing to STOWAWAY

Thanks for looking. STOWAWAY is a hackathon entry that is meant to keep working afterwards, so issues and fixes are welcome.

## Report a problem

Open an [issue](https://github.com/harshbhx/stowaway/issues/new/choose). For a wrong or surprising watch list, include the link from **Copy link** on the page: it reopens the same place, year and group.

## Change something

1. Open an issue first for anything bigger than a typo, so we can agree on the approach.
2. Work on a branch named after the issue, for example `feat/023-hub-view`. A [Codespace](https://codespaces.new/harshbhx/stowaway?quickstart=1) comes with everything below installed.
3. Run the checks before you push:
   ```sh
   pip install -e "pipeline[dev]" && pytest -q pipeline/tests
   pnpm install && pnpm --filter @stowaway/web typecheck && pnpm --filter @stowaway/web test
   pnpm build && pnpm --filter @stowaway/web e2e
   ```
4. Open a pull request that says `Closes #N`. CI must pass; pull requests are squash-merged.

## Rules that keep the results honest

- **Never edit `docs/PREREG.md`.** Its SHA-256 is printed in the README and checked by tests.
- **Never rebuild the data** (`stowaway build`, `gbif`, `forecasts`) in a pull request. The sealed forecasts are tied to the committed store by hash. A change to the data is its own issue, with the re-seal written down.
- **Nothing present-day goes into a sealed capsule.** Tests check that capsules carry no GBIF evidence or common names.
- A new query is a `.cypher` file in `queries/` with a parity case in `pipeline/tests/make_fixtures.py`, so the browser and the store are checked to agree.
- Design changes follow [DESIGN.md](DESIGN.md): build with Astryx components and the STOWAWAY theme, not hand-written CSS, and every page must pass axe in dark and light, on a desktop and at phone width.
- If a change alters what a screen looks like, retake the screenshots with `pnpm --filter @stowaway/web screenshots`.

## Licence

Code is MIT. Data credits are in the README. The STOWAWAY name and logo are not covered by the MIT licence.
