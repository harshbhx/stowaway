# Run it yourself

Everything the README's setup section points to: what to install, `stowaway verify` and what it prints, a Codespace, the Relate CLI, the site, a rebuild from the source data and the tests. [Back to the README](../README.md).

| You need | For |
| --- | --- |
| Python 3.10+ | `stowaway verify` and the pipeline |
| Node 22.6+ (22.18+ recommended) and pnpm (`corepack enable` installs the version in [`package.json`](../package.json)) | The site, the docs, the tests and the MCP server |
| The Relate CLI 1.5.0 or later, always with `--read-only` | Querying the store from a shell, Relate's MCP server, and compacting stores in a rebuild |

Or skip all of it: [![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/harshbhx/stowaway?quickstart=1)

## Verify in about a minute

No download, no rebuild: `stowaway verify` re-runs the registered test in Relate from the committed files and checks every published hash. It needs only the Python bindings, so it runs natively on macOS, Linux and Windows.

macOS and Linux:

<!-- runnable timeout=900 -->
```sh
git clone https://github.com/harshbhx/stowaway && cd stowaway
python3 -m venv .venv && . .venv/bin/activate
pip install -e pipeline
stowaway verify
```

Windows (PowerShell):

<!-- runnable skip-ci="PowerShell; the Windows job of A judge's first run runs these same commands" -->
```powershell
git clone https://github.com/harshbhx/stowaway; cd stowaway
python -m venv .venv; .venv\Scripts\Activate.ps1
pip install -e pipeline
stowaway verify
```

The virtual environment matters on recent macOS (Homebrew Python) and Debian or Ubuntu, which refuse a system-wide `pip install`. It prints a short header, then the 16 checks grouped by what they prove, each with the numbers it compared and its time, then a summary. Colour and tick marks appear only in a terminal that shows them; piped output stays plain ASCII, as here (`stowaway verify --json` prints the same results as JSON). It looks like this:

```text
STOWAWAY verify --- re-running the published result from the committed files
No download and no rebuild. Nothing is written.

  Relate            1.5.0 (relate-db)
  Stores            data/stowaway.rl and 4 sealed capsules (1980, 1990, 2000, 2010)
  Registered test   1990 and 2000: 30 places each, the top 100 of each watch list
  Pass bars         1.5x the size rule and 1.25x the neighbour rule, in both years

Published hashes  the files are the ones whose SHA-256 were published
  ok    docs/PREREG.md                0.0 s  sha256 51413d7602249e6d... matches results/scorecard.json
  ok    data/capsules/1980.rl         0.0 s  sha256 2cefc58d50cf88df... matches data/BUILD.json
  ok    data/capsules/1990.rl         0.0 s  sha256 0b6afcba8b3c5c3e... matches data/BUILD.json
  ok    data/capsules/2000.rl         0.0 s  sha256 ebaace17ac54bddc... matches data/BUILD.json
  ok    data/capsules/2010.rl         0.0 s  sha256 9c355602f110eae3... matches data/BUILD.json
  ok    data/stowaway.rl              0.0 s  sha256 1e552f53967e12a0... matches data/BUILD.json
  ok    results/forecasts-2023.json   0.0 s  sha256 33a574379721a069... the sealed 2023 forecast

Sealed capsules  each holds nothing recorded after its year
  ok    1980 capsule                  1.6 s  latest record 1980, nothing after 1980
  ok    1990 capsule                  2.0 s  latest record 1990, nothing after 1990
  ok    2000 capsule                  2.5 s  latest record 2000, nothing after 2000
  ok    2010 capsule                  2.5 s  latest record 2010, nothing after 2010

The registered test, re-run in Relate  watchlist.cypher on each capsule, graded on the full store
  ok    1990 graph hits              73.0 s  8.17 hits per 100 recomputed, 8.17 published, over 30 places
  ok    1990 against the rules               2.36x the size rule (needs 1.5x), 2.08x the neighbour rule (needs 1.25x)
  ok    2000 graph hits              67.4 s  5.53 hits per 100 recomputed, 5.53 published, over 30 places
  ok    2000 against the rules               2.68x the size rule (needs 1.5x), 1.95x the neighbour rule (needs 1.25x)

Verdict  the registered pass rule applied to those numbers
  ok    Verdict                       0.0 s  PASS, as published in results/scorecard.json

+----------------------------------------------------------------------------+
| 16 of 16 checks hold.                                                      |
| Total time  153.2 s                                                        |
| Verdict     PASS, reproduced.                                              |
| Read more   JUDGE.md: each headline number and how to reproduce it         |
+----------------------------------------------------------------------------+
```

The checks: the SHA-256 of the pre-registration, of the five stores and of the sealed forecast; each capsule's latest record; and, for 1990 and 2000, `watchlist.cypher` on the sealed capsule for each of the 30 registered places, graded with `reveal.cypher` on the full store, then the verdict under the rule in PREREG.md ([`verify.py`](../pipeline/stowaway/verify.py)). It exits 0 when every check holds and 1 otherwise; a failed check prints what it expected, what it found and a hint.

## Open it in a Codespace

[Open STOWAWAY in a Codespace](https://codespaces.new/harshbhx/stowaway?quickstart=1). The container installs what CI installs: the pipeline with Relate 1.5.0 (`relate-db`), the newest Relate CLI, pnpm and the site's packages. When its terminal says *STOWAWAY is ready*, everything on this page works in it, and `pnpm dev` opens the site on a forwarded port. CI builds the same container and runs `stowaway verify` and the unit tests inside it ([`.devcontainer/`](../.devcontainer), [`devcontainer.yml`](../.github/workflows/devcontainer.yml)).

## Query the committed graph with the Relate CLI

Every command reads the committed file with the same `.cypher` files the site uses; more in [CLI recipes](https://stowaway.byharsh.cv/docs/cli).

The installer is a shell script, so on Windows use WSL or the Codespace for this part. The commands read query files with `$(cat …)`, which needs bash or zsh.

<!-- runnable timeout=300 -->
```sh
curl -sSfL https://relatedb.ai/install.sh | bash
relate --version   # Relate 1.5.0 or later: the installer fetches the newest release

# Spain's insect watch list as of 2000 (top: Aedes albopictus, the Asian tiger mosquito; first recorded in Spain in 2004)
relate -d data/stowaway.rl --read-only --param place=80 --param asOf=2000 --param limit=10 --param group=insects --param fine=null \
  "$(cat queries/watchlist.cypher)"

# find a species by common name, then ask where it goes next
relate -d data/stowaway.rl --read-only --param text='tiger AND mosquito' --param limit=3 "$(cat queries/search_species.cypher)"
relate -d data/stowaway.rl --read-only --param taxon=6178 --param asOf=2000 --param limit=10 "$(cat queries/where_next.cypher)"

# a sealed capsule knows nothing after its year
relate -d data/capsules/2000.rl --read-only "MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS latest"
```

Every query opens the committed files with `--read-only`: a newer Relate that opens a store for writing upgrades its file format, which the pinned `relate-db` 1.5.0 can no longer read. Relate requires every parameter a query names, so pass `null` rather than leaving one out. Place ids: Spain 80, France 86, United Kingdom 91, India 118, Japan 132, New Zealand 188, United States 256. More in [CLI recipes](https://stowaway.byharsh.cv/docs/cli), including the HTTP and Bolt servers. No clone needed: [query it without cloning](https://stowaway.byharsh.cv/docs/quickstart#query-it-without-cloning) downloads the one 7.6 MB file and asks it the same questions.

## Run the site and docs

<!-- runnable timeout=900 omit-lines="^pnpm dev" -->
```sh
pnpm install
pnpm dev          # site on http://localhost:5173
pnpm dev:docs     # docs on http://localhost:3001/docs
pnpm build        # site + docs in apps/web/dist
```

`pnpm dev` also serves `/api/claude` from the same code as the live site, using `ANTHROPIC_API_KEY` from your environment if it is set (`export ANTHROPIC_API_KEY=…` on macOS and Linux, `$env:ANTHROPIC_API_KEY = "…"` in PowerShell). `STOWAWAY_SITE_KEY=0` turns it off. Without a key, Ask still works with the built-in planner, or with your own key in the page.

## Rebuild everything from the source data

About 15 minutes with Python 3.10+ and the Relate CLI: `stowaway all`. A rebuild writes new store files, so their hashes change; the numbers should not.

Python 3.10+, with the Relate CLI on your PATH (it compacts the stores). About 15 minutes, most of it downloading and building.

<!-- runnable skip-ci="rebuilds the data from raw downloads (about 15 minutes, network); the manual rebuild job runs stowaway all" -->
```sh
pip install -e "pipeline[dev]"
stowaway all            # download (checksums checked), build stores, run the back-test, export for the browser
stowaway robustness     # the stress tests, about 3 minutes
stowaway forecasts      # re-derive every sealed list, about 10 minutes
```

A rebuild writes new store files, so their SHA-256 change; the numbers should not. CI's manual rebuild job runs `stowaway all` and checks the verdict is still PASS ([`ci.yml`](../.github/workflows/ci.yml)). `git checkout -- data results` puts the committed files back.

## Run the tests

`pytest pipeline/tests`, `pnpm test` and `pnpm --filter @stowaway/web e2e`, the same as CI on every pull request.

<!-- runnable timeout=1500 omit-lines="playwright install|@stowaway/web e2e" -->
```sh
pip install -e "pipeline[dev]" && pytest pipeline/tests        # the pipeline, the stores and stowaway verify
pnpm test                                                       # unit tests: parity, the agent, the MCP server, contrast
pnpm --filter @stowaway/web build
pnpm --filter @stowaway/web exec playwright install chromium    # on Linux add --with-deps
pnpm --filter @stowaway/web e2e                                 # every page in a real browser, checked with axe
```

The browser tests run against `vite preview`, which only uses a real Anthropic key with `STOWAWAY_SITE_KEY=1`, so they never spend one.
