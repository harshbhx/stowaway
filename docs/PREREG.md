# Pre-registration: does the route graph beat simple rules?

Committed on 3 December 2026, before the 1990 and 2000 test capsules were scored by this code. The README prints this file's SHA-256 so anyone can check it was not edited after the results.

## Question

Given everything recorded up to the end of year T, rank the foreign species not yet recorded in a place by how likely they are to be recorded there in the next ten years. Does the route graph put more real arrivals at the top of the list than two simple rules?

## Data

FirstRecords v4.0 (Seebens and Renard Truong 2026, [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840), CC BY 4.0), public file, md5 `cbba8f2c2c518519674fd4f0540809d4`.

Cleaning, fixed in `pipeline/stowaway/data.py`: drop records with no place or no species id (4,633 and 6), records marked `absent`, and records with `low confidence`; keep the earliest year per species and place. This leaves 79,621 first records of 26,303 species in 267 places.

## Units and outcome

- **Capsule T:** the graph cut at the end of year T. Test years: **1990 and 2000**. Tuning year: 1980. Partial year: 2010 (reported, not part of the pass rule, because records after 2010 are thin).
- **Candidates for place b:** species recorded somewhere by T, not in b by T, and not flagged "possibly native" in b (rule below). The same candidates are used for every method.
- **Outcome:** a first record in b in the years T+1 to T+10.
- **Places scored:** the 30 places with the most first records up to T, chosen without looking at the outcome. A place with fewer than 5 arrivals among its candidates is skipped and the skip is reported.

## Methods compared

1. **Graph (STOWAWAY).** Routes are learned from the ten years before T: for each taxon group (plants, insects, others) and each pair of places a → b, q is the share of species in a (and not in b) at T−10 that were first recorded in b during T−9 to T, shrunk towards the all-species route with a pseudo-count of 20, which is itself shrunk towards the global average. Only the 40 strongest incoming routes per place and group are kept. A species' score in b is 1 − ∏ (1 − q)^w over the places a where it is recorded by T, with w = 1 if it reached a in the last 20 years and 0.3 otherwise, plus 10⁻⁶ × the number of places it is in (a tie-break that falls back to spread where no kept route reaches b). Code: `pipeline/stowaway/model.py`; the same score as Cypher: `queries/watchlist.cypher`.
2. **Size rule.** Rank by the number of places the species is recorded in by T.
3. **Neighbour rule.** Rank by the number of places in b's world sub-region (one of 12, from the FirstRecords location table) that have the species by T, ties broken by size.
4. **Chance.** The share of candidates that arrived.

**Possibly native flag:** a species recorded in at least 5 places, first recorded anywhere at least 50 years before T, and never recorded in b's sub-region is treated as likely native there and dropped from b's candidates for every method.

## Metrics

- **Primary:** hits per 100 picks in each place's top 100 (precision at 100), averaged over the scored places.
- **Secondary:** hits in the top 20, area under the ROC curve (AUC), and results restricted to plants, insects and others.

## Pass rule

The graph **passes** if, in **both** 1990 and 2000, its hits per 100 picks are at least **1.5 times the size rule's** and at least **1.25 times the neighbour rule's**. Anything else is reported as **FAIL** at the top of the scorecard and the README.

## What was seen before this file

Honesty about what we knew:

- A quick prototype on 2 to 3 December 2026 (`relate/prototype/` in the planning notes) ran a similar score on all four capsules, including 1990 and 2000. It had two bugs this code fixes: it counted the 4,633 records with no place as one place, and it chose evaluation places by their future arrivals. Its settings for the pseudo-count (20), the old-source weight (0.3) and the 20-year recency window came from that prototype and are carried over unchanged.
- The routes-per-place cap (40), the native flag and the tie-break were tuned on **1980 only**, in `pipeline/tune_1980.py`. The full log is `results/tuning-1980.txt`. On 1980 the frozen setting scored 6.50 hits per 100 against 2.73 for the size rule and 3.83 for the neighbour rule; its AUC (0.789) was slightly below the neighbour rule's (0.798).

## Limits stated in advance

- A first record is when a species was noticed and published, which can be years after it arrived. Places that look harder record more.
- The native flag is a rule of thumb from the data, not a native-range database. GBIF's distribution records were checked and were too patchy (they do not list the house sparrow as native to Britain).
- Records after 2010 are thin in the cleaned data (6,527 first records in 2000 to 2009, 2,493 in 2010 to 2019, 65 after), so 2010 and "today" are shown as partial.
