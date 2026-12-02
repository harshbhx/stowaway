# Sealed forecasts, 2024 to 2033

Sealed on 2026-12-03. File: [`forecasts-2023.json`](forecasts-2023.json). SHA-256:

```
33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5
```

1,068 lists (267 places, all species plus three groups), 18,319 picks, 1,676 distinct species.
Each list is the top 20 the site shows for "Today": `queries/watchlist.cypher` on `data/stowaway.rl`
(SHA-256 `1e552f53967e12a0819149eeaafc342d977e761e6d4347b2d5d669097827482d`), after setting aside species flagged as possibly native and species
GBIF already holds 10 or more occurrence records of in that country.

## How to grade it

Take a later release of [FirstRecords](https://doi.org/10.5281/zenodo.18759840). A pick is a hit if that species has a
first record in that place dated 2024 to 2033. Score the size rule and the neighbour rule on the same
places for comparison (`queries/size_rule.cypher`, `queries/neighbour_rule.cypher`).

## What to expect

In the back-test, 5 to 8 of every 100 top picks were recorded within ten years. Records take years to be
published, so an honest grading of this file is not possible before the mid-2030s. Most picks will miss.

## Check that the file is what the store says

```sh
sha256sum results/forecasts-2023.json       # must print the hash above
pytest pipeline/tests/test_forecasts.py     # re-derives a sample of lists from the store
stowaway forecasts                          # re-derives all of them (about 10 minutes)
```
